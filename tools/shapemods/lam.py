"""Fits the pillow of the Lam Curvy Square-5 to its one photo: outline, groove crossings and the hole on top.
python tools/shapemods/lam.py [name=value ...]  holds measurements fixed; -> fit-out/squares/lam.json, lam.png
The body: ((|x-ox|^p + |z-oz|^p)^(q/p)) + |(y-oy)/H|^q = 1."""
import sys, json; sys.path.insert(0, 'tools/shapemods')
import numpy as np, cv2
from scipy.optimize import least_squares
from trace import View, pose_from
D = np.pi / 180; N = 'p q H ox oy oz h'.split(); X0 = dict(p=4., q=3., H=1., ox=0., oy=0., oz=0., h=.3); hold = {k: float(v) for k, v in (a.split('=') for a in sys.argv[1:])}; X0.update(hold); free = [n for n in N if n not in hold]
im = cv2.imread('dev-assets/squares9/photos/lam-curvy-square-5-cube-ge-mod-0.png'); hh, ww = im.shape[:2]
mask = (im.min(2) < 225).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(mask); mask = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8); C = max(cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=len)[:, 0].astype(float)
ang = np.arange(0, 360, 5) * D; way = np.stack([np.cos(ang), np.sin(ang)], 1); photo = (C @ way.T).max(0)
F = (-31.5, -13.5, -4.5, 4.5, 13.5, 31.5); front = [np.array([np.sin(a * D), np.cos(a * D)]) for a in F]; left = [np.array([-np.cos(a * D), np.sin(a * D)]) for a in (31.5, 13.5, 4.5, -4.5)]
up = [(370, 243), (451, 240), (490, 237), (528, 234), (564.5, 232), (639, 225), (265, 232), (235, 218), (223, 210), (211, 202)]; dn = [(371, 402), (453.6, 398), (491, 394.5), (528, 390), (565.5, 387), (639, 377), (265, 386), (235, 366), (223, 357), (212, 348)]
marks = np.array(up + dn, float); v, u = np.meshgrid(np.linspace(-np.pi / 2, np.pi / 2, 41), np.linspace(0, 2 * np.pi, 96, endpoint=False)); sp = lambda x, e: np.sign(x) * abs(x) ** e
def surface(x):
    r = sp(np.cos(v), 2 / x['q']); rho = (abs(np.cos(u)) ** x['p'] + abs(np.sin(u)) ** x['p']) ** (-1 / x['p']); return np.stack([r * rho * np.cos(u) + x['ox'], x['H'] * sp(np.sin(v), 2 / x['q']) + x['oy'], r * rho * np.sin(u) + x['oz']], -1).reshape(-1, 3)
def out(x, d, y):
    lo, hi = np.zeros(len(d)), np.full(len(d), 3.); k = 1 - abs((y - x['oy']) / x['H']) ** x['q']
    for _ in range(40): m = (lo + hi) / 2; g = (abs(m * d[:, 0] - x['ox']) ** x['p'] + abs(m * d[:, 1] - x['oz']) ** x['p']) ** (x['q'] / x['p']) < k; lo, hi = np.where(g, m, lo), np.where(g, hi, m)
    return np.stack([lo * d[:, 0], y, lo * d[:, 1]], 1)
dirs = np.array(front + left); full = lambda w: dict(X0, **dict(zip(free, w)))
def points(x): return np.r_[out(x, dirs, np.full(10, x['h'])), out(x, dirs, np.full(10, -x['h']))]
def res(w):
    x = full(w); vw = View(w[len(free):], (ww, hh), 10 ** 6); s = (vw.project(surface(x)) @ way.T).max(0) - photo; m = vw.project(points(x)) - marks; t = vw.project([(0, x['H'] + x['oy'], 0)])[0] - (428, 61)
    return np.r_[s * .7, m.ravel(), t * .3, (w[-1] / 1500 - 1) * 5, [10 * x[n] for n in ('ox', 'oy', 'oz')]]
cam, e = pose_from(marks, points(X0), (ww, hh), 1500); w0 = np.r_[[X0[n] for n in free], cam]; r = least_squares(res, w0, x_scale=np.r_[[.3 if n in 'pq' else .03 for n in free], [.03] * 5, .3, 200], loss='soft_l1', f_scale=3, max_nfev=200)
x = full(r.x); cam = r.x[len(free):]; vw = View(cam, (ww, hh), 10 ** 6); q = vw.project(surface(x)); o = im.copy(); H = cv2.convexHull(q.astype(np.float32)).astype(int); cv2.polylines(o, [H], True, (0, 0, 255), 1)
for a in vw.project(points(x)): cv2.circle(o, tuple(int(k) for k in a), 3, (255, 0, 0), -1)
sil = np.zeros((hh, ww), np.uint8); cv2.fillPoly(sil, [H], 1); a = r.fun; k = len(ang); print({n: round(x[n], 4) for n in N}, 'cost %.1f' % r.cost, 'outline miss %.1f px, marks %.1f px' % (abs(a[:k]).mean() / .7, abs(a[k:k + 40]).mean()), 'outline dice %.4f' % (2 * (sil & mask).sum() / (sil.sum() + mask.sum())))
if not hold: cv2.imwrite('fit-out/squares/lam.png', o[40:590, 170:750]); json.dump(dict(x=x, cam=cam.tolist()), open('fit-out/squares/lam.json', 'w'))
