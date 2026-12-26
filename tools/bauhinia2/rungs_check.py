"""Counts the positions of every rung of rungs.gen.ts and checks that its moves reach all of them.

For each rung: the group its moves generate on its own pieces' stickers, against the group that all 120 degree turns
generate there. Equal orders mean the rung never gets stuck. Pieces with one sticker come five to a colour, so
the positions that look different are 60!/5!^12 (petals, triangles) and 12! / 2 (centres).

The total twist of the corners belongs to the first rung: only single turns change it. It is counted there, so the last
rung has a third of the corner positions."""
import json, random
from math import factorial, log10
from sympy.combinatorics import Permutation, PermutationGroup

D = 'fit-out/bauhinia2/'
d = json.load(open(D + 'rungs-perms.json')); out = []; ok = True

def group(gens, *k):
    ids = [i for i, x in enumerate(d['spotKind']) if x in k]; at = {x: j for j, x in enumerate(ids)}
    seen = {tuple(at[g[i]] for i in ids) for g in gens}
    return PermutationGroup([Permutation(list(p)) for p in seen if p != tuple(range(len(ids)))])

for name, gens in zip(d['rungs'], d['gens']):
    k = d['kinds'].index(name); full = group(d['turns'], k); a = full.order(); b = 0
    if name == 'edge':
        # Edges and corners together: every total twist comes with every arrangement of the edges.
        c = d['kinds'].index('corner'); free = group(d['turns'], k, c).order() == a * group(d['turns'], c).order(); ok &= free; print('edges and corners independent', free)
    if name == 'corner': a //= 3
    # A random sample of the moves is enough if it already gives the whole group.
    for size in (12, 30, len(gens)):
        if a != b: b = group(random.Random(1).sample(gens, min(size, len(gens))), k).order()
    ok &= a == b
    looks = factorial(60) // factorial(5) ** 12 if name in ('petal', 'triangle') else a * 3 if name == 'edge' else a
    out.append(round(log10(looks), 3)); print(name, len(gens), 'moves; all turns 10^%.2f, this rung 10^%.2f' % (log10(a), log10(b)), 'equal' if a == b else 'DIFFERENT', '; to tell apart 10^%.2f' % log10(looks), flush=True)
json.dump({'log10': out, 'certified': bool(ok)}, open(D + 'rungs-counts.json', 'w')); print('certified', ok)
