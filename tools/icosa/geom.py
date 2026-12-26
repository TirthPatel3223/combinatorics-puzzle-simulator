"""Directions and shells shared by the photo tools of the icosahedral puzzles.
Frame: two-fold axes along x, y, z; the vertex (0, 1, phi) is one of the twelve five-fold directions.
Units: the icosahedron's faces (or the hexagons of a truncated one) are at distance 1 unless a model says otherwise."""
import itertools, math
import numpy as np
PHI = (1 + 5 ** .5) / 2
def unit(v): v = np.asarray(v, float); return v / np.linalg.norm(v, axis=-1, keepdims=True)
def cyc(vs):
    out = []
    for v in vs:
        for s in itertools.product((1, -1), repeat=3):
            w = [a * b for a, b in zip(v, s)]
            for k in range(3): out.append(tuple(round(x, 12) + 0. for x in (w[k:] + w[:k])))
    return np.array(sorted(set(out), reverse=True))
V = unit(cyc([(0, 1, PHI)]))                                   # 12 five-fold
F = unit(cyc([(1, 1, 1), (0, PHI, 1 / PHI)]))                  # 20 three-fold
E = unit(cyc([(2, 0, 0), (PHI, 1, 1 / PHI), (PHI, 1 / PHI, 1)]))
E = np.array([e for e in E if min(np.linalg.norm(e - unit(a + b)) for a in V for b in V if .4 < a @ b < .5) < 1e-6])   # 30 two-fold
assert len(V) == 12 and len(F) == 20 and len(E) == 30, (len(V), len(F), len(E))
COS_FF = 5 ** .5 / 3                                           # neighbouring faces
R_V = 1 / max(V[0] @ f for f in F)                             # circumradius for inradius 1
def rot(axis, a):
    x, y, z = unit(axis); c, s = math.cos(a), math.sin(a); C = 1 - c
    return np.array([[c + x*x*C, x*y*C - z*s, x*z*C + y*s], [y*x*C + z*s, c + y*y*C, y*z*C - x*s], [z*x*C - y*s, z*y*C + x*s, c + z*z*C]])
def _group():
    gen = [rot(V[0], 2 * math.pi / 5), rot(F[0], 2 * math.pi / 3)]; out = [np.eye(3)]
    i = 0
    while i < len(out):
        for g in gen:
            m = g @ out[i]
            if not any(np.abs(m - n).max() < 1e-6 for n in out): out.append(m)
        i += 1
    return np.array(out)
G = _group(); assert len(G) == 60
