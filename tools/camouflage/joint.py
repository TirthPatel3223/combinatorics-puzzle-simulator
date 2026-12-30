"""One set of cuts for all photos of a mirror puzzle: python tools/camouflage/joint.py
Every photo has its own camera, the layers and the three edges are shared. The near edges count too, as the middle of their black rims. Prints the layers in
core layers; the thin ones of all three axes are taken to be the same, as they are layers of one core."""
import numpy as np, cv2, json
from scipy.optimize import least_squares
import measure as M
# photo: which axis A, B and C are, + from its first layer on, - from its last one
M.PHOTOS['lee-2'] = ('lee-cubicle.jpg', [(715,208),(478,173),(850,177),(627,151),(698,503),(472,427),(825,427)], ([.35,.55,.75],[.2,.4,.6],[.25,.45,.62]), (1,1,1))
SETS = {
 'xu': (dict(x=[2.6, 2.2], z=[1.5, 1, 2.3], y=[1.1, 1, 1, 1.7]), {'xu234-1': '+x+z+y', 'xu234-2': '-y-x+z', 'xu234-5': '-y+z+x'}),
 'lee': (dict(x=[1.65, 1, 1, 1.4], z=[1.1, 1, 1, 2], y=[1.28, 1, 1, 1.8]), {'lee-1': '+x+z+y', 'lee-2': '+x+z+y'}),
}
def run(key):
    first, views = SETS[key]; names = list(first); ends = []
    # unknown: thin layer, first end of each axis, and the edges of the second and third axis, all as shares of the first edge
    total = sum(first['x']); q0 = np.r_[1 / total, [first[a][0] / total for a in names], 1, 1]; n = {a: len(first[a]) for a in names}
    def edge(q, a): return np.r_[1, q[4:6]][names.index(a)]
    def cuts(q, a, sign):
        c = q[1 + names.index(a)] + q[0] * np.arange(n[a] - 1); return c if sign == '+' else (edge(q, a) - c)[::-1]
    ims = {}; cams = {}; C = M.corners((1, 1, 1))
    for v in views:
        file, pix, *_ = M.PHOTOS[v]; im = cv2.imread(M.D + file); size = (im.shape[1], im.shape[0]); best = None; pix = np.array(pix, float)
        for f in (.9, 1.8, 3.5):
            K = np.array([[f * size[0], 0, size[0] / 2], [0, f * size[0], size[1] / 2], [0, 0, 1]]); ok, r, t = cv2.solvePnP(C, pix, K, None, flags=cv2.SOLVEPNP_EPNP)
            g = least_squares(lambda p: np.r_[(M.project(p, C, size) - pix).ravel(), 2 * (p[0] - np.log(2))], np.r_[np.log(f), r.ravel(), t.ravel()])
            if g.x[6] > 0 and (best is None or g.cost < best.cost): best = g
        cams[v] = best.x; ims[v] = (cv2.GaussianBlur(255 - im.max(2).astype(float), (0, 0), 1.2), size, im); print(v, 'corners rms %.1f px' % np.sqrt(2 * best.cost / 7))
    x = np.r_[q0, np.concatenate([cams[v] for v in views])]; cam = lambda x, i: x[6 + 7 * i: 13 + 7 * i]; dims = lambda x, v: np.array([edge(x, views[v][2 * j + 1]) for j in range(3)])
    for reach in [18, 14, 11, 9, 7, 6, 6, 6, 6, 6, 6, 6]:
        T = []
        for i, v in enumerate(views):
            dark, size, _ = ims[v]; k = size[0] / 800 if v != 'lee-2' else .5; o = np.linspace(-reach, reach, 61) * k; cs = [cuts(x[:6], views[v][2 * j + 1], views[v][2 * j]) for j in range(3)]; C = M.corners(dims(x, v))
            for ax, l, P in M.lines(cs, dims(x, v)):
                q = M.project(cam(x, i), P, size); nr = M.normals(q); w = np.clip((M.across(dark, q, nr, o) - 140) / 60, 0, 1); ok = (w.sum(1) > 3) & (w[:, 0] < .9) & (w[:, -1] < .9)
                T.append((i, ax, l, P[ok] / dims(x, v), (q + ((w * o).sum(1) / np.maximum(w.sum(1), 1e-9))[:, None] * nr)[ok], nr[ok], 1 / k))
            for a, b in M.PAIRS:
                s = np.linspace(.06, .94, 40)[:, None]; P = C[a] * (1 - s) + C[b] * s; q = M.project(cam(x, i), P, size); nr = M.normals(q); w = np.clip((M.across(dark, q, nr, 1.6 * o) - 140) / 60, 0, 1); ok = (w.sum(1) > 3) & (w[:, 0] < .9) & (w[:, -1] < .9)
                T.append((i, -1, 0, P[ok] / dims(x, v), (q + ((w * 1.6 * o).sum(1) / np.maximum(w.sum(1), 1e-9))[:, None] * nr)[ok], nr[ok], .3 / k))
            mid = M.project(cam(x, i), C[[0, 3, 5, 6]].mean(0)[None], size)[0]
            for a, b in M.OUTLINE:
                s = np.linspace(.08, .92, 40)[:, None]; P = C[a] * (1 - s) + C[b] * s; q = M.project(cam(x, i), P, size); nr = M.normals(q); nr = nr if (q.mean(0) - mid) @ nr.mean(0) > 0 else -nr
                d = np.linspace(reach, -reach, 81) * k; S = M.across(dark, q, nr, d); lo = S[:, :6].mean(1); hi = S.max(1); ix = (S > (lo + .5 * (hi - lo))[:, None]).argmax(1); ok = (hi - lo > 60) & (ix > 2)
                T.append((i, -1, 0, P[ok] / dims(x, v), (q + d[ix][:, None] * nr)[ok], nr[ok], .5 / k))
        def res(x):
            r = []
            for i, ax, l, P, t, N, w in T:
                size = ims[list(views)[i]][1]; v = views[list(views)[i]]
                P = P * dims(x, list(views)[i])
                if ax >= 0: P[:, ax] = cuts(x[:6], v[2 * ax + 1], v[2 * ax])[l]
                r.append(w * ((M.project(cam(x, i), P, size) - t) * N).sum(1))
            return np.concatenate(r)
        g = least_squares(res, x, loss='soft_l1', f_scale=1.5); x = g.x
    r = res(x); u = x[0]; print(key, 'rms %.2f px over %d points, thin layer %.4f of the edge' % (np.median(np.abs(r)) * 1.48, len(r), u))
    for j, a in enumerate(names): print('  ', a, 'first end %.3f last end %.3f core layers' % (x[1 + j] / u, (edge(x, a) - x[1 + j]) / u - (n[a] - 2)), 'edge %.4f' % edge(x, a))
    for i, v in enumerate(views):
        _, size, im = ims[v]; im = im.copy(); cs = [cuts(x[:6], views[v][2 * j + 1], views[v][2 * j]) for j in range(3)]; C = M.corners(dims(x, v))
        for ax, l, P in M.lines(cs, dims(x, v)): cv2.polylines(im, [M.project(cam(x, i), P, size).round().astype(np.int32)], False, (0, 0, 255), 1, cv2.LINE_AA)
        for a, b in M.PAIRS + M.OUTLINE: cv2.line(im, *[tuple(int(t) for t in q.round()) for q in M.project(cam(x, i), C[[a, b]], size)], (255, 120, 0), 1, cv2.LINE_AA)
        cv2.imwrite(M.OUT + 'joint-' + v + '.png', im)
import sys
for k in sys.argv[1:] or SETS: run(k)
