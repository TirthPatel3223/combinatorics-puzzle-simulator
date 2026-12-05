#!/usr/bin/env python3
"""
Refine the perspective camera of the near face-on blog photo by within-face D4 symmetry: the eight symmetric images
(4 rotations x mirror) of the green face pattern must agree once the camera is right. Writes the params into
fit-out/gear-ball/blog1_camera.json (starting point for em_fit.py).
"""
import json
import os
import sys

import numpy as np
from scipy import optimize

sys.path.insert(0, os.path.dirname(__file__))
from em_fit import PHOTOS_DEF, Photo, make_cam  # noqa: E402
from consensus import photo_samples  # noqa: E402
from photo_geom import OUT, fold_d4  # noqa: E402

NB = 36
START = np.array([0.159, 0.096, 0.005, 2177.346, 970.743, 537.389, 5.867])  # from the first template EM run
BND = np.array([0.20, 0.20, 0.20, 400.0, 60.0, 60.0, 1.2])


def fold_var(p, ph, ret=False):
    cam = make_cam(ph, p)
    ys, xs, face, u, v, c, tl = photo_samples(ph.im, cam, 1.0, cmin=0.55, step=3)
    x0, y0, x1, y1 = ph.d['roi']
    m = (face == 4) & (v > -0.28) & (xs >= x0) & (xs < x1) & (ys >= y0) & (ys < y1) & (np.abs(u) < 1.0) & (v < 1.0)
    u, v, tl = u[m], v[m], tl[m].astype(float)
    if len(u) < 3000:
        return 1e3
    a, b = fold_d4(u, v)
    ia = np.minimum((a * NB).astype(int), NB - 1)
    ib = np.minimum((b * NB).astype(int), NB - 1)
    g = 4 * (u > 0).astype(int) + 2 * (v > 0).astype(int) + (np.abs(u) > np.abs(v)).astype(int)
    cell = ia * NB + ib
    cnt = np.zeros((NB * NB, 8))
    til = np.zeros((NB * NB, 8))
    np.add.at(cnt, (cell, g), 1.0)
    np.add.at(til, (cell, g), tl)
    ok = cnt >= 3
    fr = np.where(ok, til / np.maximum(cnt, 1), 0.0)
    n = ok.sum(1)
    mean = np.where(n > 0, (fr * ok).sum(1) / np.maximum(n, 1), 0)
    var = (((fr - mean[:, None]) ** 2) * ok).sum(1)
    use = n >= 3
    pen = 40.0 * float(np.sum(np.maximum(0.0, np.abs(p - START) - BND) ** 2 / BND ** 2)) * 1e-3
    return float(var[use].sum() / max(1, use.sum()) + pen)


if __name__ == '__main__':
    ph = Photo('blog_1', PHOTOS_DEF['blog_1'])
    sc = BND / 6.0
    f0 = fold_var(START, ph)
    print('start', f0)

    def g(y):
        return fold_var(START + y * sc, ph)

    y = np.zeros(7)
    best = (g(y), y)
    for r in range(3):
        res = optimize.minimize(g, best[1], method='Powell', options=dict(xtol=2e-3, ftol=1e-8, maxfev=1800))
        print('round', r, res.fun, np.round(START + res.x * sc, 3).tolist(), flush=True)
        if res.fun < best[0] - 1e-9:
            best = (res.fun, res.x)
        else:
            break
    p = START + best[1] * sc
    json.dump(dict(p=p.tolist(), loss=best[0]), open(os.path.join(OUT, 'blog1_camera.json'), 'w'), indent=1)
    print('final', best[0], p.tolist())
