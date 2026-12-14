"""Independent theta check on a second photo: python fit_theta2.py photo.png TLx,TLy TRx,TRy BRx,BRy BLx,BLy"""
import sys, numpy as np, cv2
from scipy.optimize import minimize
sys.path.insert(0, 'tools/skewby-extreme')
from fitlib import *
PH = sys.argv[1]
c0 = np.float64([[float(v) for v in a.split(',')] for a in sys.argv[2:6]])
PL = [np.array(a, float) for a in [(1, 0, 0), (0, 1, 0)]]
def make(th):
    c = np.cos(np.radians(th))
    return [curve_points(a, c) for a in EDGE_AXES], [curve_points(a, 0) for a in PL] + [curve_points(a, 0) for a in SKEWB]
def total(off, G, curves):
    Hup = homography(c0 + off.reshape(4, 2), 1050)
    e, p = curves
    return -(sum(score(G, Hup, q) for q in e) + sum(score(G, Hup, q) for q in p))
off = np.zeros(8); res = []
for blur in (8, 4, 2):
    G, _ = gap_map(PH, blur)
    r2 = []
    for th in range(30, 47, 2):
        r = minimize(total, off, args=(G, make(th)), method='Powell', bounds=[(-70, 70)] * 8, options={'xtol': 0.5, 'ftol': 1e-5, 'maxiter': 8})
        r2.append((th, -r.fun, r.x))
    t, s, x = max(r2, key=lambda q: q[1]); off = x
    print('blur', blur, [(a, round(b)) for a, b, _ in r2], flush=True)
G, _ = gap_map(PH, 2)
fine = []
for th in np.arange(t - 3, t + 3.1, 1.0):
    r = minimize(total, off, args=(G, make(th)), method='Powell', bounds=[(-70, 70)] * 8, options={'xtol': 0.3, 'ftol': 1e-6, 'maxiter': 6})
    fine.append((th, -r.fun, r.x)); print(round(th, 1), round(-r.fun), flush=True)
th, s, x = max(fine, key=lambda q: q[1])
print('BEST theta', th, 'score', round(s), 'corners', (c0 + x.reshape(4, 2)).round(0).tolist())
np.save('fit-out/skewby-extreme/fit_theta2.npy', np.r_[th, x])
# overlay
Hup = homography(c0 + x.reshape(4, 2), 1050); S = 800
img = cv2.imread(PH); Hpix = np.array([[S / 2, 0, S / 2], [0, -S / 2, S / 2], [0, 0, 1]])
rect = cv2.warpPerspective(img, Hpix @ np.linalg.inv(Hup), (S, S)); c = np.cos(np.radians(th))
for a in EDGE_AXES:
    for p in curve_points(a, c): cv2.circle(rect, (int(p[0] * S / 2 + S / 2), int(S / 2 - p[1] * S / 2)), 1, (0, 0, 255), -1)
for a in PL + SKEWB:
    for p in curve_points(a, 0): cv2.circle(rect, (int(p[0] * S / 2 + S / 2), int(S / 2 - p[1] * S / 2)), 1, (255, 0, 255), -1)
cv2.imwrite('fit-out/skewby-extreme/ov_photo2.png', rect)
