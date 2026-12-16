"""Cells of the edge-sphere arrangement inside the tetrahedron, grouped under the 12 tetra rotations."""
import itertools, sys
import numpy as np
from scipy import ndimage

RS, RB, CORE = float(sys.argv[1]), float(sys.argv[2]), 0.4
N = 241
g = np.linspace(-1.05, 1.05, N)
X, Y, Z = np.meshgrid(g, g, g, indexing='ij')
P = np.stack([X, Y, Z], -1)
tet = [np.array(v, float) for v in [(1, 1, -1), (1, -1, 1), (-1, 1, 1), (-1, -1, -1)]]  # face normals * sqrt3
body = np.ones(X.shape, bool)
for n in tet: body &= (P @ n) <= 1.0 + 1e-9
body &= np.linalg.norm(P, axis=-1) >= CORE
cen = [np.array(p, float) for p in itertools.product([-1, 0, 1], repeat=3) if sum(abs(v) for v in p) == 2]
key = np.zeros(X.shape, np.int64)
for i, c in enumerate(cen):
    d = np.linalg.norm(P - c, axis=-1)
    key |= (d < RS).astype(np.int64) << (2 * i)
    key |= (d < RB).astype(np.int64) << (2 * i + 1)
h = g[1] - g[0]
keys = np.unique(key[body])
print('sign-vector cells in body:', len(keys))
rows = []
for k in keys:
    m = body & (key == k)
    lab, nl = ndimage.label(m)
    for j in range(1, nl + 1):
        mm = lab == j
        vol = mm.sum() * h ** 3
        if vol < 2e-4: continue
        # surface contact with each tetra face: voxels within one voxel of the plane
        faces = [bool((mm & ((P @ n) > 1.0 - 1.5 * h)).any()) for n in tet]
        rows.append((int(k), j, vol, faces, P[mm].mean(0)))
print('connected components >= 2e-4:', len(rows))
# group under tetra rotations T (12): canonical = by sorted tuple of (|c|, volume) approx
from collections import defaultdict
orb = defaultdict(list)
for r in rows: orb[(round(r[2], 3), sum(r[3]))].append(r)
for kk, v in sorted(orb.items(), key=lambda t: -t[0][0]):
    print(f'vol {kk[0]:.3f} faces {kk[1]}: {len(v)} cells')
