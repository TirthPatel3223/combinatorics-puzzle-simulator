"""One mechanism for all three LimCube 2x2 ghosts?  python tools/gridmods/two_family.py
Shared: the tilt of the flat cut (a, a, b), the centre, seen in ten views; for each version the angles at which its two halves stand."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from two import *
from two_joint import G, proj, segs
V = {'g1': ['g1b', 'g1w'], 'g2': ['g2b', 'g2w'], 'g3': ['g3a', 'g3b', 'g3c', 'g3d', 'g3e', 'g3f']}
S2 = np.sqrt(.5)
def halves(th, c, lo, hi):
    """Cuts: main (sin, sin, cos); the others are (1, -1, 0) and its partner, turned by lo before the main cut and hi beyond it."""
    n = np.array([np.sin(th) * S2, np.sin(th) * S2, np.cos(th)]); a = np.array([S2, -S2, 0]); b = np.cross(n, a)
    return n, [(np.cos(t) * a + np.sin(t) * b, np.cos(t) * b - np.sin(t) * a) for t in (lo, hi)], c
def miss(model, sg):
    n, h, c = model; out = []
    for k, a, b in sg:
        side = int((a + b) / 2 @ n - c @ n > 0); e = []
        for w in [n, *h[side]]: s = np.sqrt(max(1e-3, 1 - w[k] ** 2)); e.append([(a - c) @ w / s, (b - c) @ w / s])
        out += e[int(np.argmin([x * x + y * y for x, y in e]))]
    return np.array(out)
if __name__ == '__main__':
    q = np.pi / 8; first = {'g1': (-q, q), 'g2': (0, 0), 'g3': (0, q)}; views = [(p, k) for p in V for k in V[p]]; cams = {k: camera(M[k]['c'])[0] for _, k in views}
    for name, sides in {'as thought': (1, 1), 'V1 the other way': (-1, 1), 'new one the other way': (1, -1), 'both': (-1, -1)}.items():
        best = None
        for c0 in ((-.15, .16, 0), (.15, -.16, 0)):
            F = dict(first); F['g1'] = tuple(sides[0] * x for x in F['g1']); F['g3'] = tuple(sides[1] * x for x in F['g3'])
            g = {}
            for swap in (0, 1):
                D = dict(F); D['g3'] = F['g3'][::-1] if swap else F['g3']
                for p, k in views:
                    m = halves(np.radians(65), np.array(c0), *D[p]); e = [(np.minimum(np.abs(miss(m, segs(k, cams[k], h))), .2) ** 2).mean() for h in G]; g[k] = G[int(np.argmin(e))]
                z0 = np.r_[np.radians(65), c0, *D['g1'], *D['g2'], *D['g3'], *[cams[k] for _, k in views]]
                def res(z, each=False):
                    out = []; M2 = {p: halves(z[0], z[1:4], *z[4 + 2 * i:6 + 2 * i]) for i, p in enumerate(V)}; one = {}
                    for i, (p, k) in enumerate(views):
                        x = z[10 + 7 * i:17 + 7 * i]; r = miss(M2[p], segs(k, x, g[k])); one[k] = round(float(np.sqrt((r ** 2).mean())), 3); out += [.3 / 475 * (proj(x, C) - np.array(M[k]['c'], float)).ravel(), r, [.01 * (x[5] - 2.1)]]
                    return one if each else np.concatenate(out)
                r = least_squares(res, z0, loss='soft_l1', f_scale=.02, max_nfev=25)
                if best is None or r.cost < best[0]: best = (r.cost, r.x, res(r.x, True), swap)
        c, x, one, swap = best; print(name, 'cost', round(c, 4), 'tilt', np.degrees(x[0]).round(1), 'centre', x[1:4].round(3), 'halves', np.degrees(x[4:10]).round(1), one, flush=True)
