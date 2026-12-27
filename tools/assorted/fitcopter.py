"""Proportions of the edge-turning puzzles, fitted together with the cameras to several photos of black plastic with stickers.

The way of fitray.py (every pixel's ray is followed to the solid, and where it lands decides whether it is sticker or black) with cones whose tip
lies beside the centre and cuts that exist only in part of the solid. python tools/assorted/fitcopter.py <solid> [name=value to start from] [-name to hold]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, itertools
import fitray
from fitray import unit
F6 = np.array([(0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1), (1, 0, 0), (-1, 0, 0)], float)
E12 = np.array([unit(v) for v in itertools.product((-1, 0, 1), repeat=3) if np.abs(v).sum() == 2])
C8 = np.array(list(itertools.product((1, -1), repeat=3)), float)
tip = lambda a, h, k, *w: ('tip', unit(a), (h, k), w)
plane = lambda n, d, *w: ('flat', unit(n), d, w)
# Without a 'tip' of their own the cones pass through the middles of the faces.
copter = lambda p: [tip(a, p.get('tip', (1 - p['slope']) / np.sqrt(2)), p['slope']) for a in E12]
edge = lambda v: int(np.argmax(E12 @ unit(v)))
def plus(p):
    """The X-pieces' second cut: the edge cone turned through the jumbling angle."""
    out = copter(p)
    for f in F6:
        for c in C8:
            if c @ f > 0:
                q = c - f; i, j = [f * 0 + u for u in np.eye(3) * c if abs(u @ f) < .5]; out.append(tip(4 * f - q, (1 - p['slope']) / np.sqrt(2), p['slope'], (edge(f + i), 1), (edge(f + j), 1), (edge(i + j), -1)))
    return out
skewb = [plane(c, 0) for c in C8 if c[0] > 0]
cube = (F6, np.ones(6))
def prism(p):
    """Hexagonal prism up the y axis: two of its sides square to x, two of its edges at z."""
    s = p['side']; a = np.radians(60); N = [(1, 0, 0), (-1, 0, 0)] + [(x * np.cos(a), 0, z * np.sin(a)) for x in (1, -1) for z in (1, -1)]; return np.array(N + [(0, 1, 0), (0, -1, 0)]), np.r_[np.full(6, s), 1, 1]
def octa(p):
    """Twenty-four discs in the octahedron |x|+|y|+|z| = 1, two on every edge."""
    out = []
    for i, j in itertools.permutations(range(3), 2):
        for s, t in itertools.product((1, -1), repeat=2): v = np.zeros(3); v[i] = s * np.cos(np.radians(p['turn'])); v[j] = t * np.sin(np.radians(p['turn'])); out.append(tip(v, p.get('tip', np.cos(np.radians(p['turn'])) - p['slope'] * np.sin(np.radians(p['turn']))), p['slope']))
    return out
rd = lambda p: (np.array(list(E12) + [unit(c) for c in C8]), np.r_[np.full(12, 1 / np.sqrt(2)), np.full(8, (1 + p['a']) / np.sqrt(3))])
J = dict(edge=.05, border=.035); T = dict(tip=.265, slope=np.tan(np.radians(32)))
SOLIDS = {
    'curvy3': (lambda p: (*cube, copter(p)), dict(T, tip=.2, **J), 'mf8-curvy-copter-iii'),
    'curvy33': (lambda p: (*cube, copter(p)), dict(T, tip=.3, **J), 'mf8-3x3-curvy-copter'),
    'cubo': (lambda p: (np.r_[F6, C8 / np.sqrt(3)], np.r_[np.ones(6), np.full(8, p['cut'] / np.sqrt(3))], plus(p)), dict(slope=1., cut=2., **J), 'manish-cubo-copter-plus'),
    'hexa': (lambda p: (*prism(p), copter(p)), dict(slope=1., side=1.38, **J), 'manish-hexacopter'),
    'octa': (lambda p: (C8 / np.sqrt(3), np.full(8, 1 / np.sqrt(3)), octa(p)), dict(turn=26.565, slope=1.5, **J), 'lanlan-clover-octahedron-cube'),
    'octa2': (lambda p: (C8 / np.sqrt(3), np.full(8, 1 / np.sqrt(3)), octa(p)), dict(turn=26.565, tip=.23, slope=1.5, **J), 'lanlan-clover-octahedron-cube'),
    'chop': (lambda p: (F6, np.array([1, p['low'], 1, 1, 1, 1]), copter(p)), dict(slope=.5, low=.07, **J), 'smaz-2x2-curvy-chop-cube'),
    'cornercut': (lambda p: (np.r_[F6, C8 / np.sqrt(3)], np.r_[np.ones(6), np.full(8, p['cut'] / np.sqrt(3))], [plane(a, p['d']) for a in E12]), dict(d=.707, cut=2., **J), 'z-corner-cut-helicopter-cube'),
    'heli': (lambda p: (*cube, [plane(a, p['d']) for a in E12]), dict(d=.707, **J), 'z-helicopter-cube'),
    'deidamia': (lambda p: (*cube, copter(p) + skewb), dict(slope=1.5, **J), 'fangshi-limcube-morpho-deidamia'),
    'helena': (lambda p: (*cube, copter(p) + skewb), dict(slope=1.5, **J), 'fangshi-limcube-morpho-helena'),
    'scopperil': (lambda p: (*rd(p), [plane(e, s * p['a']) for e in np.eye(3) for s in (1, 0, -1)] + [plane(np.eye(3)[i] - s * np.eye(3)[j], 0) for i, j in ((0, 1), (0, 2), (1, 2)) for s in (1, -1)][:0]), dict(a=.28, edge=.04, border=.03), 'lanlan-scopperil'),
}
fitray.SOLIDS.update(SOLIDS)
def clear(q, i, N, D, C):
    n = N[i]; k = n @ N.T; e = (D - q @ N.T) / np.sqrt(np.maximum(1e-4, 1 - k * k)); e[np.arange(len(q)), i] = 9; best = np.full(len(q), 9.); G = []
    for kind, a, x, w in C:
        if kind == 'flat': g = q @ a - x; m = np.broadcast_to(a, q.shape)
        else: up = q @ a; out = q - up[:, None] * a; rho = np.linalg.norm(out, axis=1); l = np.hypot(1, x[1]); g = (up - x[0] - x[1] * rho) / l; m = (a - x[1] * out / np.maximum(rho, 1e-9)[:, None]) / l
        G.append(g); d = abs(g) / np.sqrt(np.maximum(1e-2, 1 - (m * n).sum(1) ** 2))
        # Beyond the end of a cut that stops at others the distance to it does not count.
        for j, s in w: d = np.where(G[j] * s < 0, 9, d)
        best = np.minimum(best, d)
    return e.min(1), best
fitray.clear = clear
corners = fitray.corners
if __name__ == '__main__':
    hold = [a[1:] for a in sys.argv[2:] if a[0] == '-']; sys.argv = sys.argv[:2] + [a for a in sys.argv[2:] if a[0] != '-']; make, p, name = SOLIDS[sys.argv[1]]
    if hold: kept = {k: p[k] for k in hold}; fitray.SOLIDS[sys.argv[1]] = (lambda q: make({**kept, **q}), {k: v for k, v in p.items() if k not in hold}, name)
    fitray.main()
