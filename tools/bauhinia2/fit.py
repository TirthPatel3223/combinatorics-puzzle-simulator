"""Fit the cut surface to near-face-on photos. Run from the repo root: python tools/bauhinia2/fit.py"""
import json, sys
import cv2, numpy as np
from scipy.optimize import least_squares
from model import *

STRIDE = 3
P = 'dev-assets/bauhinia2/photos/'
z1 = lambda x0, s, ox, oy: (lambda q: ((q[0] - x0) / s + ox, q[1] / s + oy))
A = z1(0, 700 / 460, 320, 340); B = z1(669.6, 700 / 630, 150, 170)
S = lambda q: (q[0] + 50, q[1] + 150)
# corners clockwise from the one that looks topmost; thr: how to tell sticker from the rest; prior: px trust in the ridges
PHOTOS = {
  'template': dict(f='lmr2.jpg', c=[A(q) for q in [(325, 62), (606, 255), (490, 560), (135, 565), (30, 285)]], prior=30, kind='white'),
  'grey': dict(f='cub_1692596610JyT.jpg', c=[B(q) for q in [(1285, 88), (1418, 445), (1097, 668), (785, 450), (890, 88)]], prior=5, kind='bright'),
  'white': dict(f='cub_16925966085Ma.jpg', c=[S(q) for q in [(652, 100), (735, 460), (442, 640), (183, 460), (283, 105)]], prior=5, kind='bright'),
}

def load(name):
    ph = PHOTOS[name]; im = cv2.imread(P + ph['f']).astype(np.float32)
    if ph['kind'] == 'white':
        t = np.clip((im[..., 2] - 158) / 14, 0, 1)
    else:
        g = im.min(axis=2); t = np.clip((g - 95) / 60, 0, 1)
    if name in ('white', 'template'):  # the printed logo is part of the centre sticker
        t = cv2.morphologyEx(t, cv2.MORPH_CLOSE, np.ones((3, 3))) 
    return im, cv2.GaussianBlur(t, (0, 0), 1.0)

def setup(name):
    im, t = load(name); c = np.array(PHOTOS[name]['c'], float)
    lo = np.floor(c.min(0) - 6).astype(int); hi = np.ceil(c.max(0) + 6).astype(int)
    yy, xx = np.mgrid[lo[1]:hi[1]:STRIDE, lo[0]:hi[0]:STRIDE]
    return im, t, c, xx, yy

def face_xy(corners, xx, yy):
    Hi = np.linalg.inv(homography(PENT, corners))
    q = Hi @ np.stack([xx.ravel(), yy.ravel(), np.ones(xx.size)])
    return (q[0] / q[2]).reshape(xx.shape), (q[1] / q[2]).reshape(xx.shape)

def fit(names, fam, p0, fixed=None):
    data = [setup(n) for n in names]
    # 4 of the 5 corners give the homography; the fifth is held by the prior.
    def unpack(q):
        p = fixed if fixed is not None else q[:2]; q = q if fixed is not None else q[2:]
        return p, [(q[10*i:10*i+8].reshape(4, 2), q[10*i+8], q[10*i+9]) for i in range(len(names))]
    def res(q):
        p, per = unpack(q); out = []
        for (im, t, c, xx, yy), (d, mc, me), n in zip(data, per, names):
            H = homography(PENT[:4], c[:4] + d)
            Hi = np.linalg.inv(H); s = Hi @ np.stack([xx.ravel(), yy.ravel(), np.ones(xx.size)])
            x, y = s[0] / s[2], s[1] / s[2]
            r = mask(x, y, fam, p, mc, me, 0.006) - t[yy.ravel(), xx.ravel()]
            r[(np.hypot(x, y) < .13)] = 0  # logo
            out.append(r / np.sqrt(r.size) * 30)
            h = H @ np.r_[PENT[4], 1]
            out.append(np.r_[d.ravel(), h[:2] / h[2] - c[4]] / PHOTOS[n]['prior'] * 0.4)
        return np.concatenate(out)
    per0 = [np.r_[np.zeros(8), .02, .04] for _ in names]; sc = [np.r_[np.full(8, 3.), .01, .01] for _ in names]
    if fixed is None: per0.insert(0, np.array(p0, float)); sc.insert(0, np.array([.03, .03]))
    q0 = np.concatenate(per0)
    sc = np.concatenate(sc)
    s = least_squares(lambda u: res(q0 + sc * (u - 1)), np.ones(len(q0)), jac='3-point', diff_step=1e-2, loss='soft_l1', max_nfev=40)
    p, per = unpack(q0 + sc * (s.x - 1)); dice = []
    for (im, t, c, xx, yy), (d, mc, me), n in zip(data, per, names):
        H = homography(PENT[:4], c[:4] + d); s2 = np.linalg.inv(H) @ np.stack([xx.ravel(), yy.ravel(), np.ones(xx.size)])
        x, y = s2[0] / s2[2], s2[1] / s2[2]
        a = mask(x, y, fam, p, mc, me, .003) > .5; b = t[yy.ravel(), xx.ravel()] > .5; b |= np.hypot(x, y) < .13
        dice.append(2 * (a & b).sum() / (a.sum() + b.sum()))
        v = im.copy(); mm = (a.reshape(xx.shape)).astype(np.uint8); full = np.zeros(im.shape[:2], np.uint8)
        full[yy, xx] = mm; full = cv2.dilate(full, np.ones((3, 3))); cs, _ = cv2.findContours(full, 0, 1)
        lo = (xx.min(), yy.min()); hi = (xx.max(), yy.max())
        cv2.drawContours(v, cs, -1, (0, 0, 255), 1); v = v[lo[1]:hi[1], lo[0]:hi[0]]
        cv2.imwrite(f'fit-out/bauhinia2/fit_{fam}_{n}.png', cv2.resize(v, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC))
    return s.cost, p, per, dice

def job(a):
    fam, p0, names, fixed = a
    return a, fit(names, fam, p0, fixed)

if __name__ == '__main__':
    from multiprocessing import Pool
    each = [['template'], ['grey'], ['white']]
    jobs = [('sphere', p, n, None) for n in each for p in ([1.42, 1.08], [1.2, 1.0])] + [('sphere', [1.42, 1.08], ['grey', 'white'], None), ('cone', [-.12, .73], ['grey', 'white'], None)]
    with Pool(6) as pool:
        for (fam, p0, names, _), (cost, p, per, dice) in pool.imap(job, jobs):
            print(fam, p0, names, 'cost %.2f' % cost, 'p', np.round(p, 4), 'dice', np.round(dice, 3), 'margins', [(round(float(a[1]), 4), round(float(a[2]), 4)) for a in per], flush=True)
