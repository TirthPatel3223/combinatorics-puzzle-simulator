"""How far the pillowed 2x4x6 bulges, from the crossings of its grooves marked on three photos (marked.py): python tools/gridmods/pillowed.py
The layers are 0.5 thick; hx, hy, hz are the half sizes of the superellipsoid and m its exponent."""
import os, sys, json
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rn
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.argv = ['x']
from marked import PTS
P = json.load(open(HERE + '/photos.json')); U = json.load(open(HERE + '/layover.json')); K = ['pillowed-1', 'pillowed-1w', 'pillowed-2']
def lift(v, h, m, free):
    v = np.array(v, float); k = free; o = [i for i in range(3) if i != k]; s = sum(np.abs(v[:, i] / h[i]) ** m for i in o); v[:, k] = h[k] * np.maximum(1 - s, 1e-3) ** (1 / m); return v
D = []
for k in K:
    b = P[k][1]; w, h = b[2] - b[0], b[3] - b[1]; S = max(w, h); q = np.array([p for p, _ in PTS[k]], float) / 320; X = np.array([v for _, v in PTS[k]], float)
    free = np.where(X[:, 2] == 1, 2, np.where(X[:, 1] == 1.5, 1, 0)); free[(X[:, 0] == .5)] = 0
    D.append((np.c_[q[:, 0] - w / S, h / S - q[:, 1]], X, free))
def res(x, full=False):
    h, m = x[:3], x[3]; out = []
    for i, (q, X, free) in enumerate(D):
        c = x[4 + 7 * i:11 + 7 * i]; Y = X.copy()
        for f in range(3): k = free == f; Y[k] = lift(X[k], h, m, f)
        p = Rn.from_rotvec(c[:3]).apply(Y) + [c[3], c[4], -c[5]]; e = p[:, :2] / -p[:, 2:] * np.exp(c[6]) - q; out.append(e if full else np.r_[e.ravel(), .02 * (c[6] - 1.6)])
    return out if full else np.concatenate(out)
for m0 in (3, 5, 9):
    x0 = np.r_[.6, 1.6, 1.1, m0, np.concatenate([U[k]['cam'] for k in K])]; lo = np.full(len(x0), -np.inf); hi = -lo; lo[:4] = .51, 1.05, .55, 2; hi[:4] = 1.2, 2.5, 2, 30
    r = least_squares(res, x0, bounds=(lo, hi), loss='soft_l1', f_scale=.02, max_nfev=600); print(np.round(r.x[:4], 3), 'cost', round(r.cost, 5), [round(float(np.sqrt((e ** 2).sum(1).mean()) * 50), 2) for e in res(r.x, True)], '% off')
    if m0 == 3 or r.cost < best.cost: best = r
for i, k in enumerate(K): print(k, np.round(np.hypot(*res(best.x, True)[i].T) * 320).astype(int).tolist()); U[k]['cam'] = [round(float(v), 5) for v in best.x[4 + 7 * i:11 + 7 * i]]
if best.cost < .03: open(HERE + '/layover.json', 'w').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in U.items()) + '\n}\n')
