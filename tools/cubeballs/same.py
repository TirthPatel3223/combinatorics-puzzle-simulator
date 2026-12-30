"""Which balls have the pieces of a puzzle the app already has? A piece is known by the layers it lies in; two puzzles with the same
layers' axes and the same pieces are the same puzzle in other clothes. Prints the pieces by kind (F faces, C corners, E edges)."""
import itertools, collections
import numpy as np

F = [v for i in range(3) for s in (1, -1) for v in [tuple(s if k == i else 0 for k in range(3))]]
C = list(itertools.product((1, -1), repeat=3))
E = [v for v in itertools.product((1, 0, -1), repeat=3) if sum(map(abs, v)) == 2]
unit = lambda a: np.array(a, float) / np.linalg.norm(a, axis=1, keepdims=True)
AX = {'F': unit(F), 'C': unit(C), 'E': unit(E)}
rng = np.random.default_rng(1)
d = rng.normal(size=(1200000, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True)

def solid(*walls):
    """Points on the solid whose faces are at these distances from the middle, by kind of axis."""
    t = np.zeros(len(d))
    for k, h in walls: t = np.maximum(t, (d @ AX[k].T).max(1) / h)
    return d / t[:, None]
cone = lambda k, a: (lambda p: p @ AX[k].T > np.cos(np.radians(a)) * np.linalg.norm(p, axis=1, keepdims=True))
flat = lambda k, h: (lambda p: p @ AX[k].T > h)
ball = lambda k, c, r: (lambda p: ((p[:, None] - c * AX[k]) ** 2).sum(2) < r * r)

def show(name, p, cuts):
    kinds = [k for k, _ in cuts]
    inside = np.hstack([f(p) for _, f in cuts])
    keys, n = np.unique(inside, axis=0, return_counts=True)
    keys = keys[n > 12]
    ends = np.cumsum([0] + [len(AX[k]) for k in kinds])
    tally = collections.Counter(' '.join(f'{k}{int(row[a:b].sum())}' for k, a, b in zip(kinds, ends, ends[1:])) for row in keys)
    print(f'{name:28}{len(keys):4}', dict(sorted(tally.items())))
    return {row.tobytes() for row in keys}

S2, S3 = 2 ** .5, 3 ** .5
cube = solid(('F', 1))
a = show('Crazy Chopper', d, [('F', cone('F', 39)), ('E', cone('E', 39))])
b = show('DaYan Gem VII', solid(('E', 2 / S2), ('F', 1.5)), [('F', flat('F', 1.25)), ('E', flat('E', 1.5 / S2))])
print('  the same:', a == b)
c = show('C1O3-M5', d, [('F', cone('F', 35)), ('C', cone('C', 45))])
g = show('Grilles I', cube, [('F', flat('F', .5)), ('C', ball('C', 1.12 * S3, 1.28))])
import math
g = show('Grilles I (as built)', cube, [('F', flat('F', .5)), ('C', ball('C', 1.12 * S3, math.sqrt(1.12**2 + .62**2 + .12**2)))])
s = show('Super Gem III', solid(('F', 1), ('C', 1.5 / S3)), [('F', flat('F', 5 / 6)), ('C', flat('C', 7 / 6 / S3))])
q = show('DaYan Gem III', solid(('F', 2), ('C', S3)), [('F', flat('F', 1.5)), ('C', flat('C', 2 / S3))])
print('  the same as Grilles I, Super Gem III, Gem III:', c == g, c == s, c == q)
show('Stingray', d, [('C', cone('C', 28)), ('E', cone('E', 22))])
show('CORD V1.0', d, [('F', cone('F', 37.5)), ('C', cone('C', 28)), ('E', cone('E', 22))])
