"""Where the 5x5 dome (Gigamorphix) is cut, and its shape, from the groove crossings marked in marked.py: python tools/gridmods/giga.py"""
import os, sys, json
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rn
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.argv = ['x']
from marked import GIGA
from seed import turn
b = json.load(open(HERE + '/photos.json'))['mega5'][1]; w, h = b[2] - b[0], b[3] - b[1]; S = max(w, h)
q = np.array([p for p, _ in GIGA], float) / 320; q = np.c_[q[:, 0] - w / S, h / S - q[:, 1]]; V = [v for _, v in GIGA]
T = np.array([[1, 1, 1], [-1, -1, 1], [1, -1, -1], [-1, 1, -1]]) / np.sqrt(3)
def points(c1, c2, H, m, ball):
    s = {.6: c2, .2: c1, -.2: -c1, -.6: -c2}; k = np.array([v.index(None) for v in V]); X = np.array([[0 if c is None else s[c] for c in v] for v in V]); lo, hi = np.full(len(V), -1.), np.full(len(V), 4.); r = np.arange(len(V))
    for _ in range(40): z = (lo + hi) / 2; X[r, k] = z; f = (np.maximum(X @ T.T / H, 0) ** m).sum(1) + (np.linalg.norm(X, axis=1) / ball) ** m; lo, hi = np.where(f < 1, z, lo), np.where(f < 1, hi, z)
    return X
def res(x, fixed=None):
    c = x[:7]; g = x[7:] if fixed is None else np.r_[x[7:9], fixed]; p = Rn.from_rotvec(c[:3]).apply(points(*g)) + [c[3], c[4], -c[5]]; return np.r_[(p[:, :2] / -p[:, 2:] * np.exp(c[6]) - q).ravel(), .02 * (c[6] - 1.6)]
n = np.ones(3) / 3 ** .5; up = np.array([1, 1, -2]) / 6 ** .5; c0 = np.r_[turn(n * np.cos(.12) + up * np.sin(.12), up), 0, 0, 11, np.log(4.1)]
for name, fixed, x1 in (('as the others, cuts free', (1.69, 2.18, 2.8), []), ('all free', None, [1.69, 2.18, 2.8])):
    r = least_squares(res, np.r_[c0, .2, .6, x1], args=(fixed,), bounds=(np.r_[[-np.inf] * 5, 3, 0, .05, .3, [1., 1.2, 1.8][:len(x1)]], np.r_[[np.inf] * 5, 40, 4, .5, 1.2, [3, 5, 9][:len(x1)]]), x_scale='jac', max_nfev=400); e = r.fun[:-1].reshape(-1, 2)
    print(name, 'cuts, h, m, ball', np.round(r.x[7:], 4), 'off by', round(float(np.sqrt((e ** 2).sum(1).mean()) * 50), 2), '% worst', round(float(np.hypot(*e.T).max() * 50), 2), 'camera', np.round(r.x[:7], 5).tolist())
