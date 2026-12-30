"""All positions of the OS Cube's magnets (colours left out): how many there are, how many are solved in each of the two
ways, how far the worst one is from each, and the shortest way from flat to every tile out. Takes a few seconds."""
import re, os, numpy as np
from itertools import product
txt = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'oscube', 'config.ts'), encoding='utf8').read()
POLES = {tuple(map(int, k.split(','))): tuple(map(int, v.split(','))) for k, v in re.findall(r"'(-?1,-?1,-?1)': \[(-?1, -?1, -?1)\]", txt)}
P = list(POLES); IX = {(p, a): 3 * i + a for i, p in enumerate(P) for a in range(3)}
# a state is 24 bits: the pole at each corner and axis. A turn is a permutation of the 24 places.
N = dict(U=(1, 1), D=(1, -1), F=(2, 1), B=(2, -1), R=(0, 1), L=(0, -1))
def quarter(f):
    ax, s = N[f]; to = np.arange(24)
    b, c = (ax + 1) % 3, (ax + 2) % 3
    for p in P:
        if p[ax] != s: continue
        q = [0] * 3; q[ax] = p[ax]; q[b] = s * p[c]; q[c] = -s * p[b]          # clockwise seen from outside
        for a, a2 in ((ax, ax), (b, c), (c, b)): to[IX[p, a]] = IX[tuple(q), a2]
    return to
def comp(a, b): return b[a]
MOVES = {}
for f in N:
    q = quarter(f); MOVES[f] = q; MOVES[f + '2'] = comp(q, q); MOVES[f + "'"] = comp(comp(q, q), q)
def act(s, to):
    o = np.zeros_like(s)
    for i in range(24): o |= ((s >> i) & 1) << int(to[i])
    return o
home = sum((POLES[p][a] > 0) << IX[p, a] for p in P for a in range(3))
def bfs(start, stop=None):
    seen = np.array(sorted(start)); front = seen; levels = [front]
    while len(front):
        nxt = np.unique(np.concatenate([act(front, m) for m in MOVES.values()]))
        front = np.setdiff1d(nxt, seen, assume_unique=True); seen = np.union1d(seen, front)
        if len(front): levels.append(front)
    return seen, levels
pairs = [(IX[p, a], IX[tuple(-v if k == a else v for k, v in enumerate(p)), a]) for p in P for a in range(3) if p[a] > 0]
def out(s): return sum(1 - (((s >> i) ^ (s >> j)) & 1) for i, j in pairs)
allS, lv = bfs([home]); o = out(allS)
print('positions', len(allS), ' flat', (o == 0).sum(), ' all out', (o == 12).sum(), ' pairs out:', dict(zip(*map(list, np.unique(o, return_counts=True)))))
for name, want in (('flat', 0), ('all out', 12)):
    _, l = bfs(allS[o == want]); print(f'turns to the nearest {name} position:', [len(x) for x in l])
up = set(allS[o == 12].tolist())
k = next(i for i, x in enumerate(lv) if up & set(x.tolist())); print('from the start, all out takes', k, 'turns')
def paths(k):
    found, t = [], up & set(lv[k].tolist())
    def rec(s, d, tail):
        if d == 0: found.append(tail); return
        prev = set(lv[d - 1].tolist())
        for n, m in MOVES.items():
            inv = np.argsort(m); q = int(act(np.array([s]), inv)[0])
            if q in prev: rec(q, d - 1, [n] + tail)
    for s in t: rec(s, k, [])
    return found
r = sorted(paths(k), key=lambda p: (sum(3 if "'" in m else 2 if '2' in m else 1 for m in p), len({m[0] for m in p})))
print(len(r), 'ways:', [' '.join(x) for x in r[:12]])
flat2 = [x for x in lv[1:5]]
for d, x in enumerate(lv[1:5], 1):
    s = [int(v) for v in x if out(np.array([v]))[0] == 0]; print('flat again after', d, 'turns:', len(s))
