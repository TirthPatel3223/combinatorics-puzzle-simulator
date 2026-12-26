"""Find one seed point per distinct piece shape of the Sunminx.

The solid (inradius 1) is split by the 12 layer balls and, inside each face's ball, by the 5 balls of
its neighbours turned 36 degrees about that face. Every connected cell is a piece. This voxelises the
arrangement, groups the cells into orbits of the 60 rotations and prints the deepest point of one
cell per orbit, for src/sunminx/pieces.ts. Faces and frame as in src/megaminx/geometry.ts.

Run from the repo root:  python tools/sunminx/seeds.py
"""
import numpy as np
from scipy import ndimage

P, DEPTH = 2.65, 0.51                       # src/sunminx/config.ts
STEP = 0.0125
E = np.arctan(0.5)
NAMES = ['U', 'F', 'R', 'BR', 'BL', 'L', 'D', 'DR', 'DBR', 'B', 'DBL', 'DL']


def ring(az, sign):
    a = np.radians(az)
    return [np.cos(E) * np.sin(a), sign * np.sin(E), np.cos(E) * np.cos(a)]


N = np.array([[0, 1, 0]] + [ring(a, 1) for a in (0, 72, 144, 216, 288)] + [[0, -1, 0]]
             + [ring(a, -1) for a in (36, 108, 180, 252, 324)])
NB = [[j for j in range(12) if abs(N[i] @ N[j] - 5 ** -0.5) < 1e-6] for i in range(12)]
APOTHEM = (5 ** 0.5 - 1) / 2
RADIUS = np.sqrt((P * 2 / 5 ** 0.5 - DEPTH * APOTHEM) ** 2 + (P / 5 ** 0.5 - 1) ** 2)


def rot(axis, angle):
    x, y, z = axis
    k = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(angle) * k + (1 - np.cos(angle)) * k @ k


PHANTOM = [[P * rot(N[f], np.radians(36)) @ N[m] for m in NB[f]] for f in range(12)]
GROUP = [np.eye(3)]
for m in GROUP:
    for g in (rot(N[0], 2 * np.pi / 5), rot(N[1], 2 * np.pi / 5)):
        c = g @ m
        if not any(np.abs(c - o).max() < 1e-6 for o in GROUP):
            GROUP.append(c)
assert len(GROUP) == 60


def signature(x):
    """Ball memberships of points x (n, 3): two uint64 words."""
    lo, hi = np.zeros(len(x), np.uint64), np.zeros(len(x), np.uint64)
    for f in range(12):
        inside = ((x - P * N[f]) ** 2).sum(1) < RADIUS ** 2
        lo |= inside.astype(np.uint64) << np.uint64(f)
        for k, c in enumerate(PHANTOM[f]):
            bit = (inside & (((x - c) ** 2).sum(1) < RADIUS ** 2)).astype(np.uint64)
            pos = f * 5 + k
            if pos < 48:
                lo |= bit << np.uint64(12 + pos)
            else:
                hi |= bit << np.uint64(pos - 48)
    return np.stack([lo, hi], 1)


def main():
    g = np.arange(-1.3, 1.3, STEP)
    n = len(g)
    code = -np.ones((n, n, n), np.int64)
    ids = {}
    for i, x in enumerate(g):
        pts = np.stack(np.meshgrid([x], g, g, indexing='ij'), -1).reshape(-1, 3)
        m = (pts @ N.T).max(1) <= 1
        sig = signature(pts[m])
        core = (sig[:, 0] & np.uint64(0xfff)) == 0
        u, inv = np.unique(sig, axis=0, return_inverse=True)
        lut = np.array([ids.setdefault((int(a), int(b)), len(ids)) for a, b in u])
        slab = code[i].ravel()
        where = np.nonzero(m)[0]
        slab[where] = np.where(core, -1, lut[inv.ravel()])
    cells = []                                    # (volume, seed, faces, signature)
    keys = list(ids)
    boxes = ndimage.find_objects((code + 1).astype(np.int32))
    for label, box in enumerate(boxes):
        if box is None:
            continue
        pad = tuple(slice(max(s.start - 1, 0), min(s.stop + 1, n)) for s in box)
        comp, count = ndimage.label(code[pad] == label)
        for c in range(1, count + 1):
            mask = comp == c
            vol = mask.sum() * STEP ** 3
            if vol < 3e-4:                        # slivers between two nearly equal cuts: groove
                continue
            depth = ndimage.distance_transform_edt(np.pad(mask, 1))[1:-1, 1:-1, 1:-1]
            idx = np.argwhere(mask) + [s.start for s in pad]
            pts = g[idx]
            d = pts @ N.T
            area = (d > 1 - 1.2 * STEP).sum(0) * STEP ** 2
            faces = [f for f in range(12) if area[f] > 0.004]
            best = idx[np.argmax(depth[mask])]
            seed = g[best]
            cells.append((vol, seed, faces, keys[label], pts.mean(0)))
    print('cells', len(cells), 'with stickers', sum(1 for c in cells if c[2]))
    bysig = {c[3]: c for c in cells}
    seen = set()
    orbits = []
    for c in sorted(cells, key=lambda c: (len(c[2]), -c[0])):
        if c[3] in seen:
            continue
        images = signature(np.array([m @ c[1] for m in GROUP]))
        orbit = {(int(a), int(b)) for a, b in images}
        missing = orbit - set(bysig)
        seen |= orbit
        orbits.append((c, len(orbit), len(missing)))
    for (vol, seed, faces, _, centre), size, missing in orbits:
        print('orbit %3d  missing %d  volume %.5f  faces %-14s seed [%s]  dist %.3f' % (
            size, missing, vol, [NAMES[f] for f in faces],
            ', '.join('%.4f' % v for v in seed), (seed @ N.T).max()))


main()
