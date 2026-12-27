"""Proportions of Calvin's Full-Function Crazy Tetrahedron from the crossings of its grooves, read off three photos by hand: its wide black
borders mislead fit.py. Solves the faces' balls, the height of the flat cuts, how far the rounded edges are worn in, and the cameras."""
import sys, json; sys.path.insert(0, 'tools/crazytetra')
import numpy as np
from scipy.optimize import least_squares, brentq
from scipy.spatial.transform import Rotation as Rot
from lines import N, project
D, R, L, F = range(4)
P = {'photos/calvins-full-function-crazy-tetrahedron-center-locking-1.jpg': ((900, 600), {(F, R, L): (687.5, 225), (F, D, L): (571.5, 373.5), (F, D, R): (728.5, 410), (R, F, L): (797.5, 222.5), (R, F, D): (835, 395), (R, L, D): (850, 357), ('e', F, R, L): (760, 155), ('e', F, R, D): (817.5, 438.5), ('e', F, L, R): (678.5, 142.5), ('e', F, L, D): (512.5, 351), ('e', F, D, L): (526, 440), ('e', F, D, R): (752.5, 512.5)}),
     'hknow/460352.png': ((600, 450), {(F, R, L): (270.3, 169.6), (F, D, L): (220.7, 227.5), (F, D, R): (271.1, 307.3), (R, F, L): (358.9, 171.7), (R, F, D): (356.5, 305.3), (R, L, D): (408.5, 232.4), ('e', F, R, L): (315, 127), ('e', F, R, D): (315, 363), ('e', F, L, R): (276.4, 98), ('e', F, L, D): (205.3, 198), ('e', F, D, L): (208.5, 261.5), ('e', F, D, R): (277.6, 375), ('e', R, L, F): (355.7, 99), ('e', R, L, D): (425.6, 198), ('e', R, D, F): (357.7, 366), ('e', R, D, L): (425.6, 250)}),
     'hknow/460353.png': ((600, 450), {(F, R, L): (252.2, 184), (F, D, L): (202, 242.8), (F, D, R): (259, 318.8), (R, F, L): (337.8, 174), (R, F, D): (343.4, 314), (R, L, D): (390.8, 235.2), ('e', F, R, L): (290.4, 140), ('e', F, R, D): (306.4, 372), ('e', F, L, R): (251, 109), ('e', F, L, D): (184, 210.8), ('e', F, D, L): (186, 264), ('e', F, D, R): (262.2, 372), ('e', R, L, F): (325.7, 106.8), ('e', R, L, D): (402, 198.8), ('e', R, D, F): (346.6, 365), ('e', R, D, L): (402, 248.8)})}
def on_line(a, da, b, db, i, r):
    """Where the line of two planes comes out of the ball of face i."""
    d = np.cross(N[a], N[b]); q = np.linalg.solve(np.array([N[a], N[b], d]), [da, db, 0]); c = N[i] * (1 - r); u = q - c; A, B, C = d @ d, u @ d, u @ u - r * r; ts = (-B + np.array([-1, 1]) * np.sqrt(max(B * B - A * C, 0))) / A
    return max((q + t * d for t in ts), key=lambda p: p @ N[i])
def point(k, r, h, worn):
    if k[0] != 'e': return on_line(k[1], h, k[2], h, k[0], r)
    _, i, j, c = k; p = on_line(i - 0, 0, c, h, i, r); n = N[i] - N[j]; n = n / np.linalg.norm(n)  # the edge lies in the plane between its two faces
    d = np.cross(n, N[c]); q = np.linalg.solve(np.array([n, N[c], d]), [0, h, 0]); ce = N[i] * (1 - r); u = q - ce; A, B, C = d @ d, u @ d, u @ u - r * r; ts = (-B + np.array([-1, 1]) * np.sqrt(B * B - A * C)) / A; p = max((q + t * d for t in ts), key=lambda p: p @ (N[i] + N[j]))
    m = N[i] + N[j]; return p - worn * m / np.linalg.norm(m)
def unpack(x): return x[:3], [x[3 + 7 * i:10 + 7 * i] for i in range(len(P))]
def f(x, far=9., sure=6.):
    (r, h, worn), cs = unpack(x); out = [4 * (worn - .05)]
    for (file, (size, pts)), c in zip(P.items(), cs):
        X = np.array([point(k, r, h, worn) for k in pts]); out += list(((project(X, c, size)[0] - np.array(list(pts.values()))) * 700 / size[0]).ravel()); out.append(sure * (c[5] - np.log(far)))
    return np.array(out)
def tip(r, h):
    t = 1.
    for _ in range(40): t = (h + (1 - r + np.sqrt(r * r - t * t)) / 3) * 3 / np.sqrt(2)
    return t
best = None
F0 = Rot.from_rotvec([np.arcsin(1 / 3), 0, 0])
for r0 in (6., 14.):
    cams = []
    for az, spin in ((-35, -10), (-54, 0), (-54, 0)): cams.append(np.r_[(Rot.from_euler('zy', [spin, az], degrees=True) * F0).as_rotvec() if spin else (Rot.from_euler('y', az, degrees=True) * Rot.from_euler('x', 0)).as_rotvec(), 0, 0, np.log(9.), 1.])
    x = np.r_[r0, .12, .08, np.concatenate(cams)]
    for far in (9.,): s = least_squares(lambda x: f(x), x, x_scale=np.r_[2, .03, .03, np.tile([.05, .05, .05, .01, .01, .3, .3], 3)], bounds=(np.r_[2, -.3, -.02, np.full(21, -20.)], np.r_[60, .5, .5, np.full(21, 20.)]), max_nfev=300, loss='soft_l1', f_scale=3)
    print('start', r0, 'cost %.1f' % s.cost, 'ball %.2f cut %.4f worn %.3f' % tuple(s.x[:3]), 'eyes', np.round(np.exp(s.x[[8, 15, 22]]), 1)); best = s if best is None or s.cost < best.cost else best
print(np.round(f(best.x), 1))
json.dump({'geo': [float(best.x[0]), float(best.x[1]), 0, 0, [float(tip(*best.x[:2]))]], 'px': [], 'cams': {k: [float(v) for v in c] for k, c in zip(P, unpack(best.x)[1])}}, open('fit-out/crazytetra/points.json', 'w'), indent=1)
