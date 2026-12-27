"""The mf8 body once more: fit.py goes by the grooves, which say little about how round the faces are, so the corners of the body came out short.
Here five photos fit grooves and corners (read off by hand, in shares of the picture's width) together. Writes the proportions into mf8all.json and
sets every other mf8 photo's camera anew with them:  python tools/crazytetra/corners.py"""
import sys, json; sys.path.insert(0, 'tools/crazytetra')
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from scipy.optimize import least_squares
from scipy.spatial import cKDTree
from fit import G, SCALE, lines_of, residual, tips
from lines import project, seen
A = 'photos/mf8-crazy-tetrahedron-plus-%s-1.jpg'
C = {'museum/03708-01.jpg': ((393, 10), (2, 722), (797, 712), 800), A % 'mars': ((468, 76), (78, 605), (722, 722), 800), A % 'mercury': ((307, 53), (48, 382), (443, 480), 500), A % 'venus': ((293, 52), (48, 380), (362, 468), 500), A % 'uranus': ((285, 51), (50, 365), (345, 451), 500)}
J = 'fit-out/crazytetra/mf8all.json'; PH = {p['file']: p for p in G['mf8all']['photos']}
def read(f): im, size, tree, _, pts = lines_of(PH[f], 8); return size, tree, pts
def geo_of(q): return [q[0], q[1], q[2], q[3], [q[4]]]
def part(c, q, d, f, cap):
    """What one photo says about its camera and the shape."""
    g = geo_of(q); size, tree, pts = d; far = np.log(PH[f].get('far', 9)); r = np.r_[residual(c, g, size, tree, pts, PH[f].get('skip', ()), cap), 6 * (c[5] - far)]
    if f in C: *t, w = C[f]; r = np.r_[r, .35 * (project(tips(g)[:3], c, size)[0] - np.array(t) * size[0] / w).ravel()]
    return r
def alone(a):
    f, c, q = a; d = read(f)
    for cap in (12, 6): c = least_squares(part, c, x_scale=SCALE, max_nfev=20, args=(q, d, f, cap)).x
    P = seen(c, geo_of(q), d[0], PH[f].get('skip', ())); return f, c, float(np.median(d[1].query(P)[0])), float(np.median(cKDTree(P).query(d[2])[0]))
if __name__ == '__main__':
    old = json.load(open(J)); fs = list(C); q = np.r_[old['geo'][:4], old['geo'][4]]; q[0] = 6.3
    with ProcessPoolExecutor(3) as ex:
        D = list(ex.map(read, fs)); m = len(fs); x = np.r_[q, np.concatenate([old['cams'][f] for f in fs])]
        cam = lambda x, i: x[5 + 7 * i:12 + 7 * i]
        for cap in (12, 7, 5):
            fun = lambda x: np.concatenate([part(cam(x, i), x[:5], D[i], fs[i], cap) for i in range(m)])
            def jac(x):
                P0 = [part(cam(x, i), x[:5], D[i], fs[i], cap) for i in range(m)]; at = np.cumsum([0] + [len(p) for p in P0]); M = np.zeros((at[-1], len(x)))
                for i in range(m):
                    for k in range(5): q = x[:5].copy(); q[k] += 1e-4; M[at[i]:at[i + 1], k] = (part(cam(x, i), q, D[i], fs[i], cap) - P0[i]) / 1e-4
                    for k in range(7): c = cam(x, i).copy(); c[k] += 1e-5; M[at[i]:at[i + 1], 5 + 7 * i + k] = (part(c, x[:5], D[i], fs[i], cap) - P0[i]) / 1e-5
                return M
            s = least_squares(fun, x, jac, x_scale=np.r_[1, .03, .03, .02, .03, np.tile(SCALE, m)], max_nfev=15); x = s.x; print('cap', cap, 'cost %.1f' % s.cost, 'ball %.2f cut %.4f slope %.4f bend %.4f circle %.4f' % tuple(x[:5]), flush=True)
        g = geo_of(x[:5]); print('corner', np.linalg.norm(tips(g)[0]).round(3))
        for i, f in enumerate(fs): print(f, 'corners off', np.linalg.norm(project(tips(g)[:3], cam(x, i), D[i][0])[0] - np.array(C[f][:3]) * D[i][0][0] / C[f][3], axis=1).round(1), flush=True); old['cams'][f] = list(map(float, cam(x, i)))
        old['geo'] = [*map(float, x[:4]), [float(x[4])]]
        for f, c, a, b in ex.map(alone, [(f, np.array(old['cams'][f]), x[:5]) for f in PH if f not in C]): old['cams'][f] = list(map(float, c)); print('%-55s lines %.2f / %.2f px, eye %.1f' % (f, a, b, np.exp(c[5])), flush=True)
    json.dump(old, open(J, 'w'), indent=1)
