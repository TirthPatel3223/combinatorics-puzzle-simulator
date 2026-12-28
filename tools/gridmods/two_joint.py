"""Fits several views of one 2x2 ghost at once: python tools/gridmods/two_joint.py NAME=view,view[:free|twist0|...] ...
The first view sets the frame; the others may show the cube from any of its 24 sides. Cameras and puzzle are fitted together."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from two import *
import two
G = [q.as_matrix().round() for q in Rn.create_group('O')]
def proj(x, P): p = Rn.from_rotvec(x[:3]).apply(P) + [x[3], x[4], -np.exp(x[5])]; f = np.exp(x[6]) * 475; return np.stack([475 - f * p[:, 0] / p[:, 2], 475 + f * p[:, 1] / p[:, 2]], 1)
def segs(key, x, g): return [(int(np.argmax(np.abs(g[:, FACE[f][0]]))), g @ onto(x, f, p[:2]), g @ onto(x, f, p[2:])) for f, *p in M[key]['s']]
def joint(views, v0, model=lambda p: p, p0=None):
    cams = {k: camera(M[k]['c'])[0] for k in views}; g = {views[0]: np.eye(3)}
    for k in views[1:]: e = [(np.minimum(np.abs(misses(v0, segs(k, cams[k], h))), .2) ** 2).mean() for h in G]; i = int(np.argmin(e)); g[k] = G[i]; print('  ', k, 'side', i, 'rms', np.round(np.sqrt(sorted(e)[:3]), 3))
    p = np.array(v0 if p0 is None else p0, float); n = len(p); w = .3 / 475
    def res(z):
        v = model(z[:n]); out = []
        for i, k in enumerate(views):
            x = z[n + 7 * i:n + 7 * i + 7]; q = np.array(M[k]['c'], float); ok = ~np.isnan(q[:, 0]); out += [w * (proj(x, C) - q)[ok].ravel(), misses(v, segs(k, x, g[k])), [.01 * (x[5] - 2.1)]]
        return np.concatenate(out)
    r = least_squares(res, np.r_[p, *[cams[k] for k in views]], loss='soft_l1', f_scale=.02, max_nfev=80); v = model(r.x[:n])
    each = {k: float(np.sqrt((misses(v, segs(k, r.x[n + 7 * i:n + 7 * i + 7], g[k])) ** 2).mean())) for i, k in enumerate(views)}
    return v, r, each, g
if __name__ == '__main__':
    V = json.load(open('fit-out/gridmods/two.json'))
    for a in sys.argv[1:]:
        name, _, views = a.partition('='); views = views.split(','); print(name); v, r, each, g = joint(views, np.array(V[views[0]])); print('  cost', round(r.cost, 5), tell(v), {k: round(e, 4) for k, e in each.items()})
        n, h = planes(v); V[name] = v.tolist(); print('   beyond', h[1][0].round(3), h[1][1].round(3))
    json.dump(V, open('fit-out/gridmods/two.json', 'w'))
