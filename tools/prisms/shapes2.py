"""Jumble Prism, independent of the app: exact pieces from the six planes, hidden ones too, and the shapes that can be reached.
Counts to compare (museum 2973, Matt Galla): 495 / 967 with mirror images / 1847 with shapes that turn one layer only / 3671 with both."""
import numpy as np, itertools, sys
s3 = 3 ** .5; az = lambda t: np.array([np.sin(np.radians(t)), 0, np.cos(np.radians(t))]); Y = np.array([0, 1., 0])
C = [(a, u) for u in (1, -1) for a in (0, 120, 240)]
N = []; 
for a, u in C: n = az(a) + Y * u * s3 / 2; N.append(n / np.linalg.norm(n))
N = np.array(N); D = N[0] @ (az(0) / s3 - Y / 2); W = [(Y, .5), (-Y, .5)] + [(az(a), .5 / s3) for a in (60, 180, 300)]
P = np.array([p[0] for p in W] + list(N)); H = np.array([p[1] for p in W] + [D] * 6)
rng = np.random.default_rng(1); X = rng.uniform(-.6, .6, (4000000, 3)); X = X[(X @ P[:5].T < H[:5]).all(1)]; S = X @ N.T > D; keys, cnt = np.unique(S, axis=0, return_counts=True)
V = []
for t in itertools.combinations(range(11), 3):
    A = P[list(t)]
    if abs(np.linalg.det(A)) > 1e-9:
        v = np.linalg.solve(A, H[list(t)])
        if (P[:5] @ v < H[:5] + 1e-9).all() and not any(np.abs(v - w).max() < 1e-9 for w in V): V.append(v)
V = np.array(V); pieces = []
for k, c in zip(keys, cnt):
    g = V @ N.T - D; pts = V[((g > -1e-9) | ~k).all(1) & ((g < 1e-9) | k).all(1)]; out = sum((np.abs(pts @ P[i] - H[i]) < 1e-9).sum() >= 3 for i in range(5)); pieces.append((k.astype(int), pts, out)); print(k.astype(int), 'share', round(c / len(X), 4), 'corners', len(pts), 'faces outside', out)
def rot(n, a): K = np.array([[0, -n[2], n[1]], [n[2], 0, -n[0]], [-n[1], n[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def count(use, need_all=False):
    R = [np.eye(3)]; idx = {tuple(np.round(np.eye(3).ravel(), 5) + 0.): 0}; mulc = {}; sidec = {}
    def intern(m):
        k = tuple(np.round(m.ravel(), 5) + 0.); i = idx.get(k)
        if i is None: i = idx[k] = len(R); R.append(m)
        return i
    def mul(a, b):
        if (a, b) not in mulc: mulc[a, b] = intern(R[a] @ R[b])
        return mulc[a, b]
    def side(p, o):
        if (p, o) not in sidec: g = pieces[p][1] @ R[o].T @ N.T - D; sidec[p, o] = np.where((g > -1e-5).all(0), 1, np.where((g < 1e-5).all(0), -1, 0))
        return sidec[p, o]
    # every angle that takes one cut (in any position) to another is a difference of azimuths about the axis; collect as we go
    angles = {}
    def cand(g, st, mem):
        n = N[g]; u = np.cross(n, [.3, .5, .8]); u /= np.linalg.norm(u); w = np.cross(n, u); at = lambda q: np.arctan2(q @ w, q @ u); out = set()
        for p in mem:
            for j in range(6):
                for sg in (1, -1):
                    q = R[st[p]] @ N[j] * sg
                    pts = pieces[p][1]
                    if (np.abs(pts @ N[j] - D) < 1e-9).sum() < 3: continue
                    for h in range(6):
                        if h != g and sg == 1 and abs(q @ n - N[h] @ n) < 1e-6: a = (at(N[h]) - at(q)) % (2 * np.pi); (1e-4 < a < 2 * np.pi - 1e-4) and out.add(round(a, 6))
        o = []
        for a in sorted(out):
            if not o or a - o[-1] > 1e-4: o.append(a)
        return o
    G = [intern(m) for m in [np.eye(3), rot(Y, 2 * np.pi / 3), rot(Y, 4 * np.pi / 3)]]; G += [intern(R[g] @ rot(az(0), np.pi)) for g in G]
    pc = {}; ids = {}
    def pr(p, o, y):
        if (p, o, y) not in pc: q = pieces[p][1] @ R[o].T * [1, y, 1]; k = tuple(sorted(map(tuple, np.round(q, 4) + 0.))); pc[p, o, y] = ids.setdefault(k, len(ids))
        return pc[p, o, y]
    key = lambda st, y=1: min(tuple(sorted(pr(p, mul(g, st[p]), y) for p in use)) for g in G)
    s0 = {p: 0 for p in use}; seen = {key(s0): s0}; todo = [s0]; free = {}
    while todo:
        st = todo.pop(); f = [g for g in range(6) if all(side(p, st[p])[g] for p in use)]; free[key(st)] = len(f)
        for g in f:
            mem = [p for p in use if side(p, st[p])[g] == 1]
            for a in cand(g, st, mem):
                r = intern(rot(N[g], a)); nx = dict(st)
                for p in mem: nx[p] = mul(r, st[p])
                if not any(all(side(p, nx[p])[h] for p in (use if need_all else mem)) for h in range(6) if h != g): continue
                k = key(nx)
                if k not in seen: seen[k] = nx; todo.append(nx)
        if len(seen) > 30000: return 'too many'
    ch = lambda ks: len({min(k, key(seen[k], -1)) for k in ks}); many = [k for k in seen if free[k] > 1]
    return dict(essential=ch(many), with_mirror=len(many), one_turn=ch(seen), both=len(seen), orientations=len(R))
vis = [i for i, p in enumerate(pieces) if p[2]]; print('visible', len(vis), 'all', len(pieces)); print('visible only', count(vis)); print('hidden too', count(range(len(pieces))))
