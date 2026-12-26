"""Finds how the GhostZ's mechanism lies in its cube, from lines read off the flattened faces of the white one (photo 0).

A line on a face and the centre fix a plane. Those on one side of the full cut g and those on the other are the seven
planes of the SuperZ (3 of the 2x2x2, 4 of the Skewb), the second set turned about g's normal by an unknown angle.
"""
import numpy as np, itertools
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as R
P3 = lambda face, a: {'z': lambda x, y: (x, y, 1), 'x': lambda x, y: (1, y, -x), 'y': lambda x, y: (x, 1, -y)}[face](a[0] / 280 - 1, 1 - a[1] / 280)
def normal(face, a, b): n = np.cross(P3(face, a), P3(face, b)); return n / np.linalg.norm(n)
G = np.mean([normal('z', (365, 545), (556, 270)) * -1, normal('x', (4, 270), (165, 5)) * -1], 0); G /= np.linalg.norm(G)
# (face, two points on the line): the half with the front's middle, then the half with the right side's middle
A = [('z', (8, 116), (530, 118)), ('z', (288, 8), (465, 372)), ('z', (398, 8), (75, 540)), ('z', (22, 15), (262, 540)), ('z', (8, 347), (460, 378))]
B = [('x', (10, 275), (548, 460)), ('x', (143, 72), (550, 178)), ('x', (143, 85), (283, 540)), ('x', (6, 497), (548, 105)), ('x', (490, 10), (490, 545))]
SET = np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1], *[np.array(v) / 3 ** .5 for v in ((1, 1, 1), (1, 1, -1), (1, -1, 1), (-1, 1, 1))]], float)
na, nb = [np.array([normal(*l) for l in L]) for L in (A, B)]
print('g', G.round(3)); 
for n, name in ((na, 'A'), (nb, 'B')): print(name, 'angles to g', np.degrees(np.arccos(np.clip(np.abs(n @ G), 0, 1))).round(1)); print(np.degrees(np.arccos(np.clip(np.abs(n @ n.T), 0, 1))).round(1))
best = []
for kind in (0, 3):
    g = SET[kind]
    def cost(v, full=False):
        M = R.from_rotvec(v[:3]); T = R.from_rotvec(v[3] * M.apply(g)); Pa = M.apply(SET); Pb = T.apply(Pa); r = [np.linalg.norm(np.cross(M.apply(g), G))]
        ia = [np.argmax(np.abs(Pa @ n)) for n in na]; ib = [np.argmax(np.abs(Pb @ n)) for n in nb]
        r += [np.linalg.norm(np.cross(Pa[i], n)) for i, n in zip(ia, na)] + [np.linalg.norm(np.cross(Pb[i], n)) for i, n in zip(ib, nb)]
        return (np.array(r), ia, ib) if full else np.array(r)
    base = R.align_vectors([G], [g])[0]
    for a, t in itertools.product(np.arange(0, 2 * np.pi, np.pi / 18), np.arange(0, 2 * np.pi, np.pi / 18)):
        v = np.r_[(R.from_rotvec(a * G) * base).as_rotvec(), t]
        if np.sum(cost(v) ** 2) < .35: r = least_squares(cost, v, loss='soft_l1', f_scale=.03); best.append((r.cost, kind, r.x))
best.sort(key=lambda b: b[0]); seen = []
for c, k, v in best:
    key = (k, round(np.degrees(v[3]) % (120 if k else 90), 0))
    if key in seen: continue
    seen.append(key); f = cost.__call__ if False else None; print(k, 'cost', round(c, 5), 'M', R.from_rotvec(v[:3]).as_matrix().round(3).tolist(), 'turn', np.degrees(v[3]).round(2), 'mod', key[1])
    if len(seen) > 4: break
print('--- with the centre free')
F2 = [('z', (365, 545), (556, 270)), ('x', (4, 270), (165, 5))]
pts = lambda L: np.array([[P3(f, a), P3(f, b)] for f, a, b in L], float)
GA, PA, PB = pts(F2), pts(A), pts(B)
def model(v): M = R.from_rotvec(v[:3]); S = M.apply(SET); return S, R.from_rotvec(v[3] * S[0]).apply(S), v[4:7]
v0 = best[0][2]; S, T, _ = model(np.r_[v0, 0, 0, 0]); ia = [np.argmax(np.abs(S @ n)) for n in na]; ib = [np.argmax(np.abs(T @ n)) for n in nb]; print('which', ia, ib)
def res(v):
    S, T, c = model(v); return np.r_[((GA - c) @ S[0]).ravel(), *[((p - c) @ S[i]) for p, i in zip(PA, ia)], *[((p - c) @ T[i]) for p, i in zip(PB, ib)], .02 * v[4:7]]
r = least_squares(res, np.r_[v0, 0, 0, 0], loss='soft_l1', f_scale=.03); print('rms', np.sqrt(np.mean(res(r.x) ** 2)).round(4), 'worst', np.abs(res(r.x)).max().round(3)); print('v', r.x.round(4).tolist(), 'turn', np.degrees(r.x[3]).round(2)); print('M', model(r.x)[0][:3].round(3).tolist())
r0 = least_squares(lambda u: res(np.r_[u, 0, 0, 0]), v0, loss='soft_l1', f_scale=.03); print('centre fixed: rms', np.sqrt(np.mean(r0.fun ** 2)).round(4), 'turn', np.degrees(r0.x[3]).round(2), r0.x.round(4).tolist())
