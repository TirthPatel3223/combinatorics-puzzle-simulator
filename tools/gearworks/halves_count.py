"""The Bandaged Gear Orbits worked out a second time, apart from the app: pieces that move, orbits and number of positions.
Pieces are tracked by points of the cube; a turn moves a point if it lies outside the cut."""
import itertools, json, sys, numpy as np
from sympy.combinatorics import Permutation, PermutationGroup
C, E = .398, .1
AX = dict(R=(0, 1), L=(0, -1), U=(1, 1), D=(1, -1), F=(2, 1), B=(2, -1))
def rot(a, t):
    i, j = (a + 1) % 3, (a + 2) % 3; R = np.eye(3); R[i, i] = R[j, j] = np.cos(t); R[i, j] = -np.sin(t); R[j, i] = np.sin(t); return R
FACE = [(a, s) for a in range(3) for s in (1, -1)]
def points():
    P, tag = [], []
    for a, s in FACE:
        i, j = (a + 1) % 3, (a + 2) % 3
        for u, v in itertools.product((-.8, 0, .8), repeat=2):
            p = np.zeros(3); p[a], p[i], p[j] = s, u, v; P.append(p); tag.append(('sticker', a, s))
        for u, v, x, y in itertools.product((-C, C), (-C, C), (-E, E), (-E, E)):
            p = np.zeros(3); p[a], p[i], p[j] = s, u + x, v + y; P.append(p); tag.append(('disc', a, s))
    return np.array(P), tag
P, TAG = points()
def turn(f, n):
    a, s = AX[f]; R = rot(a, -s * n * np.pi / 2); Q = P.copy()
    for k, p in enumerate(P):
        if p[a] * s <= C + 1e-9: continue
        q = p.copy()
        if TAG[k] == ('disc', a, s):       # its own turn about the disc's middle, the same way
            c = np.array([s * 1. if i == a else np.sign(p[i]) * C for i in range(3)]); q = c + R @ (p - c)
        Q[k] = R @ q
    d = np.abs(Q[:, None] - P[None]).max(2); assert (d.min(1) < 1e-6).all(); return d.argmin(1).tolist()
def report(name, faces):
    gens = {f: turn(f, n) for f, n in faces}; G = PermutationGroup([Permutation(g) for g in gens.values()]); order = G.order()
    kind = lambda k: TAG[k][0]; print(name, 'positions when every piece is told apart:', f'{order:,}')
    still = [k for k in range(len(P)) if all(g[k] == k for g in gens.values())]; print('  never move:', sum(kind(k) == 'disc' for k in still), 'quarters of discs,', sum(kind(k) == 'sticker' for k in still), 'other stickers')
    print('  orbits of quarters (of points for halves):', sorted(len(o) for o in G.orbits() if kind(next(iter(o))) == 'disc'), ' of stickers:', sorted(len(o) for o in G.orbits() if kind(next(iter(o))) == 'sticker'))
    # positions that look different, by visiting them
    look = tuple(FACE.index(t[1:]) for t in TAG); seen = {look}; edge = [look]; inv = [np.argsort(g) for g in gens.values()]
    while edge and len(seen) < 300_000:
        nxt = []
        for s in edge:
            a = np.array(s)
            for g in inv:
                t = tuple(a[g].tolist())
                if t not in seen: seen.add(t); nxt.append(t)
        edge = nxt
    print('  that look different:', f'{len(seen):,}', '(cut off)' if edge else '', flush=True)
if __name__ == '__main__':
    report('Bandaged-4', [(f, 2) for f in 'RLFB']); report('Bandaged-2', [('U', 1), ('D', 1), ('R', 2), ('L', 2)])
