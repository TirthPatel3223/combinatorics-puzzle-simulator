"""Measures where the cuts of a solved box puzzle lie, from one photo: python tools/camouflage/measure.py [name...]
A camera and the places of the cuts are fitted together. Every cut line on the three visible sides is pulled onto the middle of the
dark groove next to it, every outline onto the place where the black rim ends. Places are shares of each edge, from the near top corner
along A (to the left), B (to the right) and C (down). Writes fit-out/camouflage/measure.json and measure-<name>.png."""
import sys, json, os
import numpy as np, cv2
from scipy.optimize import least_squares
from scipy.ndimage import map_coordinates
D = 'dev-assets/camo/photos/'; OUT = 'fit-out/camouflage/'; os.makedirs(OUT, exist_ok=True)
# file; corners in pixels: near top, left top, right top, far top, near bottom, left bottom, right bottom; first guesses of the cuts; edges
PHOTOS = {
 'xu234-1': ('xu234-1.jpg', [(420,512),(67,239),(764,241),(420,32),(425,772),(161,531),(692,531)], ([.6],[.4,.6],[.3,.5,.65]), (1,1,1)),
 'xu234-2': ('xu234-2.jpg', [(489,495),(43,298),(734,150),(333,28),(508,760),(163,578),(696,457)], ([.4,.6,.8],[.5],[.35,.55]), (1,1,1)),
 'xu234-5': ('xu234-5.jpg', [(390,495),(42,236),(749,219),(408,25),(425,773),(155,528),(701,508)], ([.4,.6,.8],[.35,.55],[.6]), (1,1,1)),
 'lee-1': ('tlee4x4x4camouflagemirrorcu-1.jpg', [(632,390),(122,280),(880,187),(385,85),(630,914),(123,805),(872,700)], ([.35,.55,.75],[.2,.4,.6],[.25,.45,.62]), (1,1,1)),
 's444-t': ('txumodstealth4x4x4stickered-1.jpg', [(628,428),(120,325),(878,215),(385,115),(625,945),(120,835),(870,725)], ([.35,.5,.65],[.35,.5,.65],[.35,.5,.65]), (1,1,1)),
 's444-1': ('s444-1.jpg', [(445,515),(53,300),(772,230),(385,45),(458,775),(143,578),(700,480)], ([.35,.5,.65],[.35,.5,.65],[.35,.5,.65]), (1,1,1)),
 's345-6': ('s345-6.jpg', [(432,320),(65,205),(730,205),(408,95),(432,700),(80,545),(722,555)], ([.3,.45,.55,.7],[.35,.5,.65],[.4,.6]), (92,80,68)),
 'xu334-t': ('txumodmirrorcamouflage3x3x4-1.jpg', [(632,382),(118,277),(878,177),(388,82),(628,915),(120,790),(878,700)], ([.4,.57],[.4,.55],[.25,.45,.6]), (1,1,1)),
}
PAIRS = [(0,1),(0,2),(0,4)]
OUTLINE = [(1,3),(2,3),(1,5),(2,6),(4,5),(4,6)]

def corners(e):
    a, b, c = e
    return np.array([(0,0,0),(a,0,0),(0,b,0),(a,b,0),(0,0,c),(a,0,c),(0,b,c)], float)

def project(p, X, size):
    f = np.exp(p[0]) * size[0]; R, _ = cv2.Rodrigues(p[1:4]); Y = X @ R.T + p[4:7]
    return Y[:, :2] / Y[:, 2:] * f + np.array(size) / 2

def lines(cuts, e):
    """Points of the cut lines on the three sides that meet in the near corner."""
    out = []; n = 40; s = np.linspace(.04, .96, n)
    for ax in range(3):
        for i, c in enumerate(cuts[ax]):
            for other in range(3):
                if other == ax: continue
                P = np.zeros((n, 3)); P[:, ax] = c * e[ax]; P[:, other] = s * e[other]; out.append((ax, i, P))
    return out

def across(dark, q, nrm, o):
    return map_coordinates(dark, [q[:, None, 1] + o * nrm[:, 1:2], q[:, None, 0] + o * nrm[:, :1]], order=1, mode='nearest')

def normals(q):
    d = np.gradient(q, axis=0); n = np.c_[-d[:, 1], d[:, 0]]
    return n / np.linalg.norm(n, axis=1)[:, None]

def fit(name):
    file, pix, cuts, e = PHOTOS[name]; im = cv2.imread(D + file); size = (im.shape[1], im.shape[0]); pix = np.array(pix, float); e = np.array(e, float) / max(e)
    dark = cv2.GaussianBlur(255 - im.max(2).astype(float), (0, 0), 1.2)
    best = None
    for f in (.9, 1.3, 1.8, 2.6):
        K = np.array([[f * size[0], 0, size[0] / 2], [0, f * size[0], size[1] / 2], [0, 0, 1]])
        for flag in (cv2.SOLVEPNP_EPNP, cv2.SOLVEPNP_ITERATIVE):
            try: ok, r, t = cv2.solvePnP(corners(e), pix, K, None, flags=flag)
            except cv2.error: continue
            if not ok or t[2] < 0: continue
            g = least_squares(lambda p: (project(p, corners(e), size) - pix).ravel(), np.r_[np.log(f), r.ravel(), t.ravel()])
            if best is None or g.cost < best.cost: best = g
    print(name, 'corner fit rms', round(np.sqrt(2 * best.cost / 7), 1), 'px')
    k = [len(c) for c in cuts]; x = np.r_[best.x, np.concatenate(cuts)]
    split = lambda x: [x[7:7 + k[0]], x[7 + k[0]:7 + k[0] + k[1]], x[7 + k[0] + k[1]:]]
    C = corners(e)
    for reach in [26, 20, 16, 12, 9, 7, 6, 6, 6, 6, 6, 6]:
        targets = []
        for ax, i, P in lines(split(x), e):
            q = project(x[:7], P, size); nrm = normals(q); o = np.linspace(-reach, reach, 61)
            w = np.clip((across(dark, q, nrm, o) - 150) / 60, 0, 1)
            ok = (w.sum(1) > 3) & (w[:, 0] < .9) & (w[:, -1] < .9); off = (w * o).sum(1) / np.maximum(w.sum(1), 1e-9)
            targets.append((ax, i, P[ok], (q + off[:, None] * nrm)[ok], nrm[ok], 1.))
        cen = project(x[:7], (C[0:1] + C[3:4] + C[5:6] + C[6:7]) / 4, size)[0]
        for a, b in OUTLINE:
            s = np.linspace(.08, .92, 40)[:, None]; P = C[a] * (1 - s) + C[b] * s; q = project(x[:7], P, size); nrm = normals(q)
            if ((q.mean(0) - cen) @ nrm.mean(0)) < 0: nrm = -nrm
            o = np.linspace(reach, -reach, 81); S = across(dark, q, nrm, o)
            lo = S[:, :6].mean(1); hi = S.max(1); ix = (S > (lo + .5 * (hi - lo))[:, None]).argmax(1); ok = (hi - lo > 60) & (ix > 2)
            targets.append((-1, 0, P[ok], (q + o[ix][:, None] * nrm)[ok], nrm[ok], .6))
        def res(x):
            r = []; cs = split(x)
            for ax, i, P, T, N, w in targets:
                if ax >= 0: P = P.copy(); P[:, ax] = cs[ax][i] * e[ax]
                r.append(w * ((project(x[:7], P, size) - T) * N).sum(1))
            return np.concatenate(r)
        x = least_squares(res, x, loss='soft_l1', f_scale=1.5).x
    r = res(x); cs = split(x); print('  rms %.2f px over %d points, f %.2f' % (np.median(np.abs(r)) * 1.48, len(r), np.exp(x[0])))
    for n, c in zip('ABC', cs): print('  ', n, 'cuts', np.round(c, 4), 'layers', np.round(np.diff(np.r_[0, c, 1]), 4))
    v = im.copy()
    for ax, i, P in lines(cs, e): cv2.polylines(v, [project(x[:7], P, size).round().astype(np.int32)], False, (0, 0, 255), 1, cv2.LINE_AA)
    for a, b in PAIRS + OUTLINE: cv2.line(v, *[tuple(int(t) for t in q.round()) for q in project(x[:7], C[[a, b]], size)], (255, 120, 0), 1, cv2.LINE_AA)
    cv2.imwrite(OUT + 'measure-' + name + '.png', v)
    return {'camera': x[:7].tolist(), 'cuts': [c.tolist() for c in cs], 'size': size, 'edges': e.tolist()}

if __name__ == '__main__':
    out = {n: fit(n) for n in (sys.argv[1:] or PHOTOS)}
    json.dump(out, open(OUT + 'measure.json', 'w'), indent=1)
