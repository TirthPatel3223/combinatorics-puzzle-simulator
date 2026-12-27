"""Fits cameras and proportions of a crazy tetrahedron to photos: python tools/crazytetra/fit.py <group>...
Shared by a group's photos: radius of the faces' balls, height and slope of the layer cuts, radii of the circles. Every photo first finds its camera
with the guess in photos.json (or the last fit). Writes fit-out/crazytetra/<group>.json and .png."""
import sys, json, os; sys.path.insert(0, 'tools/crazytetra')
import numpy as np, cv2
from scipy.optimize import least_squares
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Rot
from concurrent.futures import ProcessPoolExecutor
from lines import *
G = json.load(open('tools/crazytetra/photos.json')); A = 'dev-assets/crazytetra/'
SCALE = [.05, .05, .05, .01, .01, .3, .3]
def box_of(p):
    """The part of the photo to look at: given, or round the corners named in `seed`."""
    if 'box' in p or 'seed' not in p: return p.get('box')
    q = np.array(list(p['seed'].values())); m = .12 * (q.max(0) - q.min(0)); return [*np.maximum(q.min(0) - m, 0), *np.minimum(q.max(0) + m * [1, 1.3], 1)]
def load(p):
    im = cv2.imread(A + p['file']); b = box_of(p); h, w = im.shape[:2]
    if b: im = im[int(b[1] * h):int(b[3] * h), int(b[0] * w):int(b[2] * w)]
    k = 700 / max(im.shape[:2]); return cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC)
def lines_of(p, every):
    """Size, search tree and groove pixels of a photo, without what is printed on a face."""
    im = load(p); size = im.shape[1::-1]; L, rim, _ = grooves(im, p['kind'], [[x * size[0], y * size[1]] for x, y in p['hull']] if 'hull' in p else None)
    for b in p.get('print', []): L = L[~((L[:, 0] > b[0] * size[0]) & (L[:, 0] < b[2] * size[0]) & (L[:, 1] > b[1] * size[1]) & (L[:, 1] < b[3] * size[1]))]
    if 'seed' in p and not p.get('rim'): rim = np.zeros((0, 2))
    pts = np.vstack([L, rim[::2]]); return im, size, cKDTree(pts), rim, pts[::every]
squash = lambda x, n: np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(x)), np.sort(x)) / np.sqrt(n)
def residual(cam, geo, size, tree, photo, skip, cap):
    P = seen(cam, geo, size, skip); P = P[np.isfinite(P).all(1)]
    if len(P) < 50: return np.full(400, cap)
    return np.r_[squash(np.minimum(tree.query(P)[0], cap), 200), squash(np.minimum(cKDTree(P).query(photo)[0], cap), 200)]
def tips(geo):
    """The four corners of the body."""
    R = geo[0]; t = 1.; f = lambda t: np.linalg.norm(V[0] * t - N[1] * (1 - R)) - R; lo, hi = .5, 3.5
    for _ in range(60): t = (lo + hi) / 2; lo, hi = (lo, t) if f(t) > 0 else (t, hi)
    return V * t
def seeded(p, geo):
    """Camera from the corners seen in the photo; of its two ways to look at them the one whose lines fit better."""
    _, size, tree, _, pts = lines_of(p, 8); b = box_of(p); names = list(p['seed']); q = (np.array([p['seed'][k] for k in names]) - b[:2]) / (np.array(b[2:]) - b[:2]) * size; T = tips(geo)[['ULRB'.index(k) for k in names]]; far = np.log(p.get('far', 9)); best = []; g = np.random.default_rng(1)
    for v in Rot.random(60, random_state=1).as_rotvec():
        r = least_squares(lambda x: np.r_[(project(T, x, size)[0] - q).ravel(), 2000 * (x[5] - far), 1e-3 * x[6]], np.r_[v, 0, 0, far, 1.], x_scale=SCALE, max_nfev=60)
        if r.cost < 9000 and all(np.linalg.norm(rot(r.x[:3]) - rot(o[:3])) > .15 for _, o in best) and np.linalg.det(rot(r.x[:3])) > 0: best.append((r.cost, r.x))
    res = []
    for _, c in sorted(best, key=lambda t: t[0])[:4]:
        for cap in (25, 10): c = least_squares(lambda x: np.r_[residual(x, geo, size, tree, pts, p.get('skip', ()), cap), .15 * (project(T, x, size)[0] - q).ravel(), 30 * (x[5] - far)], c, x_scale=SCALE, max_nfev=12).x
        res.append((np.sum(residual(c, geo, size, tree, pts, p.get('skip', ()), 10) ** 2), c))
    return min(res, key=lambda t: t[0])[1]
def start(args):
    p, geo = args
    if 'seed' in p: return seeded(p, geo)
    _, size, tree, rim, pts = lines_of(p, 15); skip = p.get('skip', ()); ctr = (rim.min(0) + rim.max(0)) / 2; big = (rim.max(0) - rim.min(0)).max(); best = []; F = rot(np.array([np.arcsin(1 / 3), 0, 0]))
    for spin in range(0, 360, 20):
        if abs((spin - p.get('spin', 0) + 180) % 360 - 180) > 30: continue
        for tx in p.get('turn', (-30, -10, 10, 30)):
            for ty in p.get('tip', (-30, -10, 10, 30)):
                M = Rot.from_euler('xy', [ty, tx], degrees=True).as_matrix() @ Rot.from_euler('z', spin, degrees=True).as_matrix() @ F; cam = np.r_[Rot.from_matrix(M).as_rotvec(), 0, 0, np.log(p.get('far', 9)), 0]
                P = seen(cam, geo, size, skip); cam[6] = np.log(big / (P.max(0) - P.min(0)).max()); P = seen(cam, geo, size, skip); c = (P.min(0) + P.max(0)) / 2; f = np.exp(cam[6]) * size[0]; cam[3] = (ctr[0] - c[0]) / f; cam[4] = -(ctr[1] - c[1]) / f
                best.append((np.sum(residual(cam, geo, size, tree, pts, skip, 40) ** 2), cam))
    best.sort(key=lambda t: t[0]); res = []
    for _, c in best[:5]:
        for cap in (40, 12): c = least_squares(lambda x: np.r_[residual(x, geo, size, tree, pts, skip, cap), .3 * (x[5] - np.log(p.get('far', 9)))], c, x_scale=SCALE, max_nfev=12).x
        res.append((np.sum(residual(c, geo, size, tree, pts, skip, 12) ** 2), c))
    return min(res, key=lambda t: t[0])[1]
def main(name):
    g = G[name]; ph = g['photos']; f = f'fit-out/crazytetra/{name}.json'; old = json.load(open(f)) if os.path.exists(f) and 'new' not in sys.argv else None; geo = g['geo']; rs = len(geo[4]); known = old['cams'] if old else {}
    if old: geo = old['geo'] if len(old['geo']) == 5 else geo
    todo = [p for p in ph if p['file'] not in known]
    with ProcessPoolExecutor(5) as ex: known.update({p['file']: c for p, c in zip(todo, ex.map(start, [(p, geo) for p in todo]))})
    data = [lines_of(p, 6) for p in ph]; n = 4 + rs; hold = np.array([k in g.get('hold', []) for k in ('ball', 'cut', 'slope', 'bend')] + ['circles' in g.get('hold', [])] * rs)
    x = np.r_[geo[0], geo[1], geo[2], geo[3], geo[4], np.concatenate([known[p['file']] for p in ph])]; first = x[:n].copy(); full = lambda x: np.r_[np.where(hold, first, x[:n]), x[n:]]
    split = lambda x: ([min(max(x[0], 1.5), 60), x[1], x[2], x[3], list(x[4:n])], [x[n + 7 * i:n + 7 + 7 * i] for i in range(len(ph))])
    for cap in () if hold.all() else g.get('caps', (14, 8, 6)):  # with fixed proportions every camera is already the best on its own
        def f2(x): q, cs = split(full(x)); return np.concatenate([residual(c, q, d[1], d[2], d[4], p.get('skip', ()), cap) for c, d, p in zip(cs, data, ph)] + [[.3 * p.get('sure', 1) * (c[5] - np.log(p.get('far', 9)))] for c, p in zip(cs, ph)])
        def jac(x):
            # A photo's camera moves only that photo's part of the sum.
            f0 = f2(x); J = np.zeros((len(f0), len(x))); q, cs = split(full(x)); m = len(ph)
            for k in range(n): y = x.copy(); y[k] += 1e-4; J[:, k] = (f2(y) - f0) / 1e-4
            for i, (d, p) in enumerate(zip(data, ph)):
                for k in range(7): c = cs[i].copy(); c[k] += 1e-5; J[400 * i:400 * i + 400, n + 7 * i + k] = (residual(c, q, d[1], d[2], d[4], p.get('skip', ()), cap) - f0[400 * i:400 * i + 400]) / 1e-5
                J[400 * m + i, n + 7 * i + 5] = .3 * p.get('sure', 1)
            return J
        x = least_squares(f2, x, jac, x_scale=np.r_[.3, .03, .03, .02, [.03] * rs, np.tile(SCALE, len(ph))], max_nfev=14).x
    q, cs = split(full(x)); rows = []; rep = []
    for c, d, p in zip(cs, data, ph):
        P = seen(c, q, d[1], p.get('skip', ())); rep.append((round(float(np.median(cKDTree(P).query(d[4])[0])), 2), round(float(np.median(d[2].query(P)[0])), 2))); o = d[0].copy()
        for a, b in P.round().astype(int): cv2.circle(o, (int(a), int(b)), 1, (255, 0, 255), -1)
        rows.append(cv2.copyMakeBorder(o, 0, 700 - o.shape[0], 0, 700 - o.shape[1], cv2.BORDER_CONSTANT))
    rows += [np.zeros_like(rows[0])] * (-len(rows) % 3); cv2.imwrite(f'fit-out/crazytetra/{name}.png', np.vstack([np.hstack(rows[i:i + 3]) for i in range(0, len(rows), 3)]))
    json.dump({'geo': [float(q[0]), float(q[1]), float(q[2]), float(q[3]), [float(v) for v in q[4]]], 'cams': {p['file']: [float(v) for v in c] for p, c in zip(ph, cs)}, 'px': rep}, open(f, 'w'), indent=1); print(name, 'ball %.3f cut %.4f slope %.4f bend %.4f circles' % tuple(q[:4]), np.round(q[4], 4), 'median px (photo to model, model to photo)', rep, 'eye', np.round(np.exp([c[5] for c in cs]), 1))
if __name__ == '__main__':
    for n in sys.argv[1:]:
        if n != 'new': main(n)
