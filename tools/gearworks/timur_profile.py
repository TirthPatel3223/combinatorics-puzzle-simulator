"""Where the edge gears can stand while a Timur corner turns: overlap with what stays still, by the angle they lag."""
import numpy as np, sys
from motion import *
K = load('timur'); D = sphere(120000); v = np.float64((1, 1, 1)); D = D[(D @ v / 3 ** .5) > .3]
P = .012
def body(t, lag):
    out = []
    for k, pos, M, on in timur(K, t):
        if k.name == 'edge' and on: M = rot(np.float64((0,)*3) + rot(v, -120 * t) @ np.float64(pos), lag) @ M
        elif k.name == 'corner' and on: M = M @ rot((1, 1, 1), 0) if False else rot(v, -lag * 8 / 9) @ M
        if on or k.name != 'x': out.append((k, M, on))
    return out
L = np.arange(-22, 23, 2)
for t in np.linspace(0, .5, 9):
    row = []
    B0 = body(t, 0); S = [k.at(D, M) for k, M, on in B0 if not on]; S = np.max(S, 0) - P
    for lag in L:
        B = body(t, lag); E = np.max([k.at(D, M) for k, M, on in B if on and k.name == 'edge'], 0) - P; Q = np.max([k.at(D, M) for k, M, on in B if on and k.name != 'edge'], 0) - P
        a = np.minimum(E, S); b = np.minimum(E, Q); row.append((round(float(max(a.max(), 0)) * 1000), round(float(max(b.max(), 0)) * 1000)))
    print(round(t, 3), ' '.join(f'{l}:{a}/{b}' for l, (a, b) in zip(L, row)))
