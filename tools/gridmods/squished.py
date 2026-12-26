"""The slanted body of the squished 4x4, from marks on the picture printed on its box: python tools/gridmods/squished.py

The print is itself seen askew, so the camera is a general projective one."""
import itertools
import numpy as np
from scipy.optimize import least_squares
from marks import JOBS

_, _, points = JOBS['squished0']
px = np.array([(x, y) for x, y, _ in points], float)
px = (px - px.mean(0)) / 500

def world(q):
    return np.array([f(q) for _, _, f in points])

def camera(w):
    rows = []
    for (x, y, z), (u, v) in zip(w, px):
        p = [x, y, z, 1]
        rows += [p + [0] * 4 + [-u * c for c in p], [0] * 4 + p + [-v * c for c in p]]
    return np.linalg.svd(np.array(rows))[2][-1].reshape(3, 4)

def off(P, w):
    h = np.c_[w, np.ones(len(w))] @ P.T
    return (h[:, :2] / h[:, 2:] - px).ravel()

def residual(v, tie=lambda q: q):
    w = world(tie(v))
    return off(camera(w), w)

if __name__ == '__main__':
    best = None
    rng = np.random.default_rng(1)
    for k in range(60):
        r = least_squares(residual, np.r_[rng.uniform(-.4, .4, 6), rng.uniform(1.6, 2.6, 3)], loss='soft_l1', f_scale=.02)
        if best is None or r.cost < best.cost: best = r
    print('nine free numbers', np.round(best.x, 3), 'rms px', np.sqrt((residual(best.x) ** 2).mean()) * 500)
    print(np.round(np.hypot(*residual(best.x).reshape(-1, 2).T) * 500, 1))
    for d in itertools.product((1, -1), repeat=2):
        d = np.array([1, *d]); best = None
        def tie(v):
            n = np.outer(d, d) * v[0]
            return np.array([n[0, 1], n[0, 2], n[1, 0], n[1, 2], n[2, 0], n[2, 1], v[1], v[1], v[1]])
        for s in (-.3, .3):
            r = least_squares(lambda v: residual(v, tie), [s, 2.], loss='soft_l1', f_scale=.02)
            if best is None or r.cost < best.cost: best = r
        print('pressed along', d, np.round(best.x, 3), 'rms px', np.sqrt((residual(best.x, tie) ** 2).mean()) * 500)
