"""Slots, move permutations, orbits, group order and mixing length."""
import itertools, random
from collections import Counter
import numpy as np
from pieces3d import classify

m, X, sig, count, ng = classify(ppu=16)
flat = sig.ravel(); cnt = count.ravel()
u, inv = np.unique(flat, return_inverse=True)
reps = []
for k in range(len(u)):
    pts = X[inv == k]
    d = np.sqrt(((pts[:, None] - m.ball[None]) ** 2).sum(-1))
    margin = np.minimum(np.abs(d - m.R).min(1), (m.half - np.abs(pts)).min(1))
    reps.append(pts[margin.argmax()])
reps = np.array(reps)
static = [k for k in range(len(u)) if u[k] == 0][0]
slots = [k for k in range(len(u)) if k != static]
R = reps[slots]
sigs = m.signatures(reps)[0]          # same hashing as the volume, evaluated on the reps
index = {int(sigs[k]): i for i, k in enumerate(slots)}

def move_point(x, c, d):
    P = m.rot[c][d]; o = m.origin[c]
    return (x - o) @ P.T + o

perms = []   # perms[move][slot] = slot it goes to
for c in range(8):
    for d in range(2):
        Y = R.copy()
        hit = m.inside(R)[:, c]
        Y[hit] = move_point(R[hit], c, d)
        s = m.signatures(Y)[0]
        perms.append([index[int(v)] for v in s])
for p in perms: assert sorted(p) == list(range(len(slots)))

# orbits
seen = set(); orbits = []
for i in range(len(slots)):
    if i in seen: continue
    orb = {i}; q = [i]
    while q:
        a = q.pop()
        for p in perms:
            if p[a] not in orb: orb.add(p[a]); q.append(p[a])
    seen |= orb; orbits.append(sorted(orb))
print("orbit sizes", Counter(len(o) for o in orbits))
moved = [sum(p[i] != i for i in range(len(slots))) for p in perms]
print("slots changed per move", Counter(moved))
print("move order 3:", all(all(p[p[p[i]]] == i for i in range(len(slots))) for p in perms))
np.save("perms.npy", np.array(perms)); np.save("reps.npy", R)
for o in orbits:
    if len(o) > 1:
        print(len(o), "corner usage", sorted(Counter(c for c in range(8) for i in o if m.inside(R[i:i+1])[0, c]).values()), "centroid", np.round(R[o].mean(0), 2))
