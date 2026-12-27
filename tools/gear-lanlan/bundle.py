"""Cameras and curvature of the Tetra Pyramid together, from the hand-picked landmarks: python bundle.py <in.json> <out.json>"""
import json, os, sys
import numpy as np
from scipy.optimize import least_squares
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from model import *  # noqa
from photos import *  # noqa
from PIL import Image

S = json.load(open(os.path.join(OUT, sys.argv[1]))); names = ['tetr_3', 'tetr_2', 'tetr_0']; best = None
data = [(np.array([unit(v) for v in PHOTOS[n][2]]), np.array(list(PHOTOS[n][2].values()), float), Image.open(os.path.join(DIR, PHOTOS[n][1])).size) for n in names]
for cyl in (0, 1):
    make = lambda x: dict(S['SH']['tetr'], c=float(x[0]), kf=float(max(x[1], 0)), ks=float(max(x[2], 0)), cyl=cyl)
    def res(x):
        sh = Shell('tetr', make(x)); out = []
        for j, (V, q, size) in enumerate(data):
            X = V * sh.radius(V)[:, None]; c = np.r_[x[3 + 7 * j:10 + 7 * j], 0, 0]
            if ((X @ cv2.Rodrigues(c[:3])[0].T + c[3:6])[:, 2] < .3).any(): return np.full(63, 1e3)
            out += [((project(c, X, size) - q)).ravel(), [(c[6] - .6) * 5]]
        r = np.concatenate(out + [[(x[1] - .2) * 3, (x[2] - .2) * 3]]); return r
    for start in ((1.3, .24, .22), (1.2, .3, .35), (1.4, .15, .4), (1.25, .2, .1)):
        for f in (.4, 1.0):
            x0 = list(start)
            for n in names: c = S['cams'][n][:7]; x0 += c[:3] + [c[3], c[4], c[5] * np.exp(f - c[6]), f]
            r = least_squares(res, x0, loss='soft_l1', f_scale=6, max_nfev=200)
            if best is None or r.cost < best[0]: best = (r.cost, r.x, make(r.x), cyl)
            print(cyl, start, f, round(r.cost, 1), np.round(r.x[:3], 3))
_, x, sh, cyl = best; print(sh)
for j, n in enumerate(names):
    V, q, size = data[j]; X = V * Shell('tetr', sh).radius(V)[:, None]; c = np.r_[x[3 + 7 * j:10 + 7 * j], 0, 0]; print(n, np.round(c, 2), np.round(np.linalg.norm(project(c, X, size) - q, axis=1)).astype(int)); S['cams'][n] = c.tolist()
S['SH']['tetr'] = sh; json.dump(S, open(os.path.join(OUT, sys.argv[2]), 'w'), indent=1)
