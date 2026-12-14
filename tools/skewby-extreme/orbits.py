"""Enumerate the cells the cuts leave on the whole sphere; group into cube-rotation orbits."""
import sys, itertools, numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
sys.path.insert(0, 'tools/skewby-extreme')
from fitlib import F, norm, SKEWB
th = float(sys.argv[1]) if len(sys.argv) > 1 else 37.5
NAMES = ['UF', 'UR', 'UB', 'UL', 'FR', 'FL', 'BR', 'BL', 'DF', 'DR', 'DB', 'DL']
EA = np.array([norm(sum(np.array(F[ch], float) for ch in nm)) for nm in NAMES])
c = np.cos(np.radians(th))
M = 600000
i = np.arange(M) + 0.5
phi = np.arccos(1 - 2 * i / M); lam = np.pi * (1 + 5 ** 0.5) * i
P = np.c_[np.cos(lam) * np.sin(phi), np.sin(lam) * np.sin(phi), np.cos(phi)]
ins = (P @ EA.T) > c                       # M x 12
sk = (P @ np.array(SKEWB).T) > 0           # M x 4
def adjacent(a, b):
    u = set(a) | set(b)
    return a != b and len(set(a) & set(b)) == 1 and len(u) == 3 and not any(
        F[x] == tuple(-np.array(F[y])) for x in u for y in u)
plane_of = {}
for nm in NAMES:
    # twin plane: the one through the edge midpoint perpendicular to the edge; normal = the third axis
    third = [ax for ax in 'xyz' if ax not in ''.join('xyz'[int(np.nonzero(F[ch])[0][0])] for ch in nm)][0]
    plane_of[nm] = 'xyz'.index(third)
twin = np.zeros(M, int)
for k, nm in enumerate(NAMES):
    lens = ins[:, k].copy()
    for j, o in enumerate(NAMES):
        if adjacent(nm, o): lens &= ~ins[:, j]
    s = P[:, plane_of[nm]] > 0
    twin += np.where(lens, (k + 1) * 2 + s, 0)   # unique code per edge lens side
key = np.zeros(M, np.int64)
for k in range(12): key = key * 2 + ins[:, k]
for k in range(4): key = key * 2 + sk[:, k]
key = key * 100 + twin
uk, lab = np.unique(key, return_inverse=True)
# split labels into connected components
tree = cKDTree(P)
pairs = tree.query_pairs(r=2.6 * np.sqrt(4 * np.pi / M), output_type='ndarray')
same = lab[pairs[:, 0]] == lab[pairs[:, 1]]
pairs = pairs[same]
g = coo_matrix((np.ones(len(pairs)), (pairs[:, 0], pairs[:, 1])), shape=(M, M))
nc, comp = connected_components(g, directed=False)
area = np.bincount(comp) / M * 4 * np.pi
print('theta', th, 'labels', len(uk), 'components', nc, 'tiny (<1e-3 sr):', (area < 1e-3).sum())
keep = np.nonzero(area >= 1e-3)[0]
# rotations of the cube
def rots():
    R90X = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]]); R90Y = np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]])
    out = {tuple(np.eye(3, dtype=int).ravel()): np.eye(3, dtype=int)}
    ch = True
    while ch:
        ch = False
        for m in list(out.values()):
            for g_ in (R90X, R90Y):
                n = g_ @ m
                if tuple(n.ravel()) not in out: out[tuple(n.ravel())] = n; ch = True
    return list(out.values())
R = rots(); print('rotations', len(R))
# representative point = member nearest centroid
reps = {}
for cidx in keep:
    pts = P[comp == cidx]; cen = pts.mean(0); reps[cidx] = pts[np.argmax(pts @ cen)]
nearest = cKDTree(P)
orb = {}; orbits = []
for cidx in keep:
    if cidx in orb: continue
    members = set()
    for g_ in R:
        q = g_ @ reps[cidx]; _, j = nearest.query(q); members.add(comp[j])
    for mm in members: orb[mm] = len(orbits)
    orbits.append(sorted(members))
print('cell orbits', len(orbits), 'cells', len(keep))
for k, mem in enumerate(orbits):
    a = area[mem[0]]
    pts = P[comp == mem[0]]
    cube = pts / np.abs(pts).max(1, keepdims=True)
    faces = sorted(set(['R', 'L', 'U', 'D', 'F', 'B'][2 * ax + (0 if s > 0 else 1)] for p in cube for ax, s in [(int(np.argmax(np.abs(p))), p[np.argmax(np.abs(p))])]))
    cnts = {}
    for p in cube:
        ax = int(np.argmax(np.abs(p))); f = ['R', 'L', 'U', 'D', 'F', 'B'][2 * ax + (0 if p[ax] > 0 else 1)]
        cnts[f] = cnts.get(f, 0) + 1
    big = [f for f, n in cnts.items() if n > 0.04 * len(pts)]
    print(f'orbit {k}: {len(mem)} pieces, area {a:.4f} sr, faces {sorted(cnts)} main {sorted(big)}')

# ---- minimal bound lists for one representative per orbit ----
FACE_AX = {'U': (0, 1, 0), 'D': (0, -1, 0), 'F': (0, 0, 1), 'B': (0, 0, -1), 'R': (1, 0, 0), 'L': (-1, 0, 0)}
cands = []   # (label, axis, c, kind)
for k, nm in enumerate(NAMES): cands.append((nm, EA[k], c, 'cone'))
for s in SKEWB: cands.append(('skewb', s, 0.0, 'plane'))
for a in [(1, 0, 0), (0, 1, 0), (0, 0, 1)]: cands.append(('twin', np.array(a, float), 0.0, 'plane'))
for fch, a in FACE_AX.items(): cands.append(('face' + fch, np.array(a, float), 0.5, 'cone'))
val = np.stack([P @ a - cc for _, a, cc, _ in cands], 1)
def sat(sign): return np.all(val * sign[None, :] > 0, axis=1)
kinds = ['corner?'] * len(orbits)
for k, mem in enumerate(orbits):
    # representative: member whose centroid is closest to the +F,+U,+R octant preference
    best = None
    for cidx in mem:
        pts = P[comp == cidx]; cen = pts.mean(0)
        score_ = cen @ np.array([0.2, 0.3, 1.0]) - (0.0 if cen[2] > 0 else 5)
        if best is None or score_ > best[0]: best = (score_, cidx, cen)
    _, cidx, cen = best
    pt = P[comp == cidx][0]
    sign = np.sign(val[comp == cidx][0]).astype(float)
    # the cell as a point set: its points
    cell = comp == cidx
    # keep only bounds that matter, dropping far ones first
    order = np.argsort([-np.degrees(np.arccos(np.clip(cen @ (a if kd == 'cone' else a), -1, 1))) if True else 0 for _, a, cc, kd in cands])
    active = np.ones(len(cands), bool)
    for j in order:
        active[j] = False
        m = np.all(val[:, active] * sign[None, active] > 0, axis=1) if active.any() else np.ones(M, bool)
        if (m != cell).any() and (m & ~cell).sum() > 0: active[j] = True
    exprs = []
    for j in np.nonzero(active)[0]:
        lab, a, cc, kd = cands[j]
        if lab in NAMES: exprs.append(f"cap('{lab}', {'true' if sign[j] > 0 else 'false'})")
        elif lab == 'skewb' or lab == 'twin':
            s = sign[j] * a; exprs.append('half(' + ', '.join(str(int(round(v))) for v in (s * (1 if lab == 'twin' else np.sqrt(3)))) + ')')
        else: exprs.append(f"face('{lab[-1]}', {'true' if sign[j] > 0 else 'false'})")
    pts = P[cell]; cube = pts / np.abs(pts).max(1, keepdims=True)
    cnt = {}
    for p in cube:
        ax = int(np.argmax(np.abs(p))); f = ['R', 'L', 'U', 'D', 'F', 'B'][2 * ax + (0 if p[ax] > 0 else 1)]; cnt[f] = cnt.get(f, 0) + 1
    st = [f for f, n in cnt.items() if n > 0.04 * len(pts)]
    print(f'orbit {k}: centroid {np.round(cen, 2)} stickers {st}\n   [{", ".join(exprs)}]')

# ---- verify hand-written shape definitions against the computed cells ----
def cap_b(nm, inside): return (EA[NAMES.index(nm)], c, 1 if inside else -1)
def half_b(x, y, z): return (norm([x, y, z]), 0.0, 1)
def face_b(f, inside): return (np.array(FACE_AX[f], float), 0.85, 1 if inside else -1)
lens = lambda e, nb: [cap_b(e, True)] + [cap_b(o, False) for o in nb]
SHAPES = {
 'centre':  [cap_b('UF', False), cap_b('FR', False), cap_b('FL', False), cap_b('DF', False), face_b('F', True)],
 'twinA':   lens('UF', ['UR', 'UL', 'FR', 'FL']) + [half_b(-1, -1, 1), half_b(1, 0, 0)],
 'twinB':   lens('FR', ['UF', 'DF', 'UR', 'DR']) + [half_b(-1, -1, 1), half_b(0, 1, 0)],
 'triangle': [cap_b('UF', True), cap_b('FR', True), half_b(-1, -1, 1)],
 'lens':    [cap_b('UF', True), cap_b('UR', False), cap_b('FR', True), half_b(1, 1, -1)],
 'tip':     lens('UF', ['UR', 'UL', 'FR', 'FL']) + [half_b(1, -1, 1), half_b(1, 1, -1)],
 'corner':  [cap_b('UF', True), cap_b('UR', True), cap_b('FR', True)],
}
tot = 0
for nm, bs in SHAPES.items():
    m = np.ones(M, bool)
    for a, cc, sd in bs: m &= sd * (P @ a - cc) > 0
    labs = np.unique(comp[m])
    ok = len(labs) == 1 and (comp == labs[0]).sum() == m.sum()
    print(f'{nm:9s} cells={len(labs)} exact={ok} area={m.sum()/M*4*np.pi:.4f}', '' if ok else f'extra={(m).sum()} cell={ (comp==labs[0]).sum() if len(labs) else 0}')
m = np.ones(M, bool)
for a, cc, sd in SHAPES['centre']: m &= sd * (P @ a - cc) > 0
labs, cnt = np.unique(comp[m], return_counts=True)
print('centre labels', labs, cnt)
for l in labs:
    q = P[(comp == l) & m]; print(l, q.mean(0).round(3), len(q))
