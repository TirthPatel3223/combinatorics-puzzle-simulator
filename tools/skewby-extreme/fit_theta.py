import sys, numpy as np
from scipy.optimize import minimize
sys.path.insert(0, 'tools/skewby-extreme')
from fitlib import *
PH = 'dev-assets/skewby-extreme/photos/mus02_big.png'
c0 = np.float64([(268, 22), (1003, 160), (890, 1018), (8, 738)])
PL = [np.array(a, float) for a in [(1, 0, 0), (0, 1, 0)]]
def make(th):
    c = np.cos(np.radians(th))
    return [curve_points(a, c) for a in EDGE_AXES], [curve_points(a, 0) for a in PL]
def total(off, G, curves):
    Hup = homography(c0 + off.reshape(4, 2), 1050)
    e, p = curves
    return -(sum(score(G, Hup, q) for q in e) + sum(score(G, Hup, q) for q in p))
off = np.zeros(8)
for blur in (6, 3, 1.5):
    G, _ = gap_map(PH, blur)
    res = []
    for th in range(32, 49, 2):
        cur = make(th)
        r = minimize(total, off, args=(G, cur), method='Powell', options={'xtol': 0.3, 'ftol': 1e-5, 'maxiter': 8})
        res.append((th, -r.fun, r.x))
    t, s, x = max(res, key=lambda q: q[1])
    off = x
    print('blur', blur, [(a, round(b)) for a, b, _ in res], flush=True)
# fine theta scan
G, _ = gap_map(PH, 1.5)
fine = []
for th in np.arange(t - 2.5, t + 2.6, 0.5):
    cur = make(th)
    r = minimize(total, off, args=(G, cur), method='Powell', options={'xtol': 0.2, 'ftol': 1e-6, 'maxiter': 6})
    fine.append((th, -r.fun, r.x)); print(round(th, 1), round(-r.fun, 1), flush=True)
th, s, x = max(fine, key=lambda q: q[1])
print('BEST theta', th, 'score', s, 'offsets', x.round(1))
np.save('fit-out/skewby-extreme/fit_theta.npy', np.r_[th, x])
