"""
2D check of the gear train: every part is a radial prism, so two parts can only touch if their outlines on the sphere do.
The slice x = 0 stands still, the +X layer turns through 360 degrees and the gear spins 10/3 times as fast.

    python clearance.py state.json [steps]     smallest gaps in thousandths of the distance centre - edge middle
"""
import json, os, sys
import numpy as np
from shapely import affinity
from shapely.geometry import Polygon
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from model import CORNER, EDGE, FACE, G, protos


def rx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def sweep(K, steps=361, sign=1):
    P = protos(K); D = {}
    for k, C, xy in P: q = np.c_[xy, np.ones(len(xy))] @ C; D.setdefault(k, []).append(q / np.linalg.norm(q, axis=1, keepdims=True))
    flat = lambda q: Polygon((q @ EDGE.T)[:, :2] / (q @ EDGE.T)[:, 2:]).buffer(0)
    ring, seen = [], set()
    for k, home in (('corner', (1, 1, 1)), ('base', (0, 1, 1)), ('gear', (0, 1, 1)), ('block', (0, 0, 1))):
        for m in G:
            v = tuple(np.round(m @ home).astype(int))
            if v[0] > 0 and (k, v) not in seen: seen.add((k, v)); ring += [(k, q @ m.T) for q in D[k]]
    R90 = rx(-np.pi / 2); still = [('base', flat(q)) for q in D['base']] + [('block', flat(D['block'][0])), ('block', flat(D['block'][0] @ R90.T))]
    g0 = flat(D['gear'][0]); worst = {}

    def note(k, a, b, t):
        d = a.distance(b); d = d if d > 0 else -np.sqrt(a.intersection(b).area)
        if k not in worst or d < worst[k][0]: worst[k] = (d, t)
    for q, o in still[2:]:
        for b in still[:2]: note('block | base', o, b[1], 0)
    for t in np.linspace(0, 1, steps):
        A = rx(2 * np.pi * t); g = affinity.rotate(g0, sign * 1200 * t, origin=(0, 0))
        for n, p in still: note(f'gear | own {n}', g, p, 360 * t)
        for n, q in ring:
            q = q @ A.T
            if (q @ EDGE[2]).min() < .3: continue
            p = flat(q); note(f'gear - {n}', g, p, 360 * t)
            for w, o in still: note(f'{w} - {n}', o, p, 360 * t)
    return worst


if __name__ == '__main__':
    K = json.load(open(sys.argv[1]))['K']
    for s in (1, -1):
        print('spin', s)
        for k, (d, t) in sorted(sweep(K, int(sys.argv[2]) if len(sys.argv) > 2 else 241, s).items(), key=lambda x: x[1][0]): print(f'  {k:18s} {1000 * d:7.1f} at {t:.0f} deg')
