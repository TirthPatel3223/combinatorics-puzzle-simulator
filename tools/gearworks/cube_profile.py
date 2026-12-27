"""Gear Cube mechanism: overlap of the middle layer's gears with corners and with other gears, by the angle they lag."""
import numpy as np, sys
from motion import *
key = sys.argv[1]; K = load(key); D = sphere(120000); D = D[abs(D[:, 0]) < .8]; P = float(sys.argv[2]) if len(sys.argv) > 2 else .01
n = np.float64((1, 0, 0)); L = np.arange(-60, 61, 6)
for t in np.linspace(0, .5, 7):
    B = gear_cube(K, t); C = np.max([k.at(D, M) for k, _, M, l in B if k.name == 'corner'], 0) - P; E = np.max([k.at(D, M) for k, _, M, l in B if k.name == 'edge' and l], 0) - P; row = []
    for lag in L:
        S = [k.at(D, rot(rot(n, -90 * t) @ np.float64(pos), lag) @ M) for k, pos, M, l in B if k.name == 'edge' and l == 0]; S = np.max(S, 0) - P
        row.append(f'{lag}:{round(max(np.minimum(S, C).max(), 0) * 1000)}/{round(max(np.minimum(S, E).max(), 0) * 1000)}')
    print(key, round(t, 3), ' '.join(row))
