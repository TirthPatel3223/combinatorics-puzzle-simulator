"""Fit the two cuts together with the camera, on each solved photo by itself and over all its visible faces,
as spheres,
as spheres with one shared centre, and as cones. Run from the repo root: python tools/curvydino4/fit.py """
import json, sys
from multiprocessing import Pool
import cv2, numpy as np
from scipy.optimize import least_squares
from model import *

# start values, and steps of about one percent
START = {'sphere': [([1.3, .475, 1.28, .678], [.015] * 4)],
         'concentric': [([1.29, .467, 1.29, .678], [.015] * 4)],
         'cone': [([.5, np.radians(35), -.2, np.radians(26.4)], [.03, .015, .03, .015])]}

def go(a):
    name, fam, k = a; cv2.setNumThreads(1)
    im = cv2.imread(P + PHOTOS[name][0]); H, W = im.shape[:2]; c0 = (W / 2, H / 2)
    p0, ps = START[fam][k]; cam, rms = start_camera(name, (H, W))
    q0 = np.r_[cam, p0, 1.3]; sc = np.r_[[.01] * 5, .02, .02, .01, .01, ps, .1]
    surf = 'cone' if fam == 'cone' else 'sphere'
    def full(u):
        q = q0 + sc * (u - 1)
        if fam == 'concentric': q[11] = q[9]
        return q
    t = sticker_mask(im); u = np.ones(len(q0))
    for st, w, sig in ((11, .02, 3), (9, .01, 1.5), (6, .006, 1)):
        tt = cv2.GaussianBlur(t, (0, 0), sig); yy, xx = np.mgrid[0:H:st, 0:W:st]; tv = tt[yy, xx]
        def res(u):
            q = full(u); mk, hit = model(q[:9], xx, yy, c0, q[9:13], surf, m=q[13] * MM, w=w)
            return np.r_[np.where(hit, mk - tv, 0).ravel(), .5 * q[7:9] / .02]
        s = least_squares(res, u, diff_step=3e-3, loss='soft_l1', max_nfev=30); u = s.x
    q = full(u); yy, xx = np.mgrid[0:H:2, 0:W:2]
    mk, hit = model(q[:9], xx, yy, c0, q[9:13], surf, m=q[13] * MM); a_ = (mk > .5) & hit; b = (t[yy, xx] > .5) & hit
    return name, fam, k, s.cost, q.tolist(), 2 * (a_ & b).sum() / (a_.sum() + b.sum()), rms

if __name__ == '__main__':
    fams = list(START)
    jobs = [(n, f, k) for n in PHOTOS for f in fams for k in range(len(START[f]))]; best = {}
    with Pool(3) as pool:
        for r in pool.imap_unordered(go, jobs):
            n, f, k, cost, q, dice, rms = r
            print(f'{n:12s} {f:6s} start {k} corners {rms:.1f}px cost {cost:.1f} dice {dice:.3f} cut', np.round(q[9:13], 4), 'margin %.2f' % q[13], 'off', np.round(np.array(q[7:9]) * 1000, 1), flush=True)
            if (n, f) not in best or cost < best[n, f][3]: best[n, f] = r
    json.dump([best[k] for k in best], open(OUT + 'fit.json', 'w'))
