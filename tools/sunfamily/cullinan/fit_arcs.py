"""Second fit: the ten curved grooves of every visible face, laid on the centre lines of the dark grooves of the
photos (chamfer distance). Free: lean of the side faces, height of the pentagons, the grooves' shape, and a camera per photo.   python tools/sunfamily/cullinan/fit_arcs.py """
import json, os, sys
import cv2, numpy as np
from scipy.optimize import least_squares
from scipy.ndimage import map_coordinates
from fit_solid import NAMES, SEEDS, PH, OUT, axes, frame, project, Rot

def skeletonize(b):
    """Zhang-Suen thinning."""
    a = np.pad(b.astype(np.uint8), 1)
    while True:
        n0 = a.sum()
        for step in (0, 1):
            P = [np.roll(a, s, (0, 1)) for s in ((1, 0), (1, -1), (0, -1), (-1, -1), (-1, 0), (-1, 1), (0, 1), (1, 1))]
            B = sum(p.astype(int) for p in P); A = sum(((P[i] == 0) & (P[(i + 1) % 8] == 1)).astype(int) for i in range(8))
            c = (P[0] * P[2] * P[4] == 0) & (P[2] * P[4] * P[6] == 0) if step == 0 else (P[0] * P[2] * P[6] == 0) & (P[0] * P[4] * P[6] == 0)
            a[(a == 1) & (B >= 2) & (B <= 6) & (A == 1) & c] = 0
        if a.sum() == n0: return a[1:-1, 1:-1] > 0

WH = 800; UP = 2
VIS = {'ci0': ['lblue', 'purple', 'cream', 'orange', 'white'], 'ci1': ['white', 'cream', 'lblue', 'orange', 'green', 'pink'],
       'ci2': ['dgreen', 'purple', 'yellow', 'cream', 'lblue'], 'ci3': ['gray', 'blue', 'orange', 'yellow', 'purple'],
       'ci4': ['yellow', 'purple', 'dgreen', 'red', 'blue', 'gray']}

def grooves(k):
    img = cv2.imread(f'{PH}/{k}.jpg'); img = cv2.resize(img, None, fx=UP, fy=UP, interpolation=cv2.INTER_CUBIC)
    v = img.max(2).astype(np.float32)
    white = cv2.morphologyEx(v, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41)))
    dark = (v < .62 * white).astype(np.uint8)
    sk = skeletonize(cv2.morphologyEx(dark, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) > 0)
    return cv2.distanceTransform((~sk).astype(np.uint8), cv2.DIST_L2, 5) / UP, sk, img

RMAX = .54
T = np.linspace(-.48, .48, 25)
A = np.arange(10) * np.pi / 5
def arcs(f, geo):
    """Sample points of the ten grooves on face f (10 x 25 x 3) and which of them count. A groove is a
    hyperbola, near + slope (sqrt(w^2 + t^2) - w): round by the decagon, almost straight further out."""
    e, H, near, slope, w = geo[:5]; n = axes(e)[f]; h = H if f in (0, 11) else 1.; u, v = frame(n)
    x = near + slope * (np.sqrt(w * w + T * T) - w)
    X = np.outer(np.cos(A), x) - np.outer(np.sin(A), T); Y = np.outer(np.sin(A), x) + np.outer(np.cos(A), T)
    return h * n + X[..., None] * u + Y[..., None] * v, np.broadcast_to(np.hypot(x, T) < RMAX, X.shape)

def residual(cam, geo, k, D, cap=6.):
    out = []
    if not (.05 < geo[4] < 4 and 0 < geo[3] < 4): geo = [*geo[:3], .6, 1.]; cap = cap * 50   # nonsense shapes
    for name in VIS[k]:
        P, ok = arcs(NAMES.index(name), geo); q = project(cam, P.reshape(-1, 3), WH)
        d = map_coordinates(D, [(q[:, 1] + .5) * UP - .5, (q[:, 0] + .5) * UP - .5], order=1, mode='nearest')
        out.append(np.where(ok.ravel(), np.minimum(d, cap) if cap < 100 or cap == 99 else 50., 0))
    return np.concatenate(out)

def solve(G, keys, x, fixed=None, caps=(8, 5, 3), pp=8, centred=False):
    """fixed: lean in degrees held at that value. centred: the photo's middle is on the camera's axis."""
    x = x.copy(); K = len(keys)
    if fixed is not None: x[0] = np.deg2rad(fixed)
    split = lambda x: ([x[NG + 9 * i:NG + 9 + 9 * i] for i in range(K)], x[:NG])
    step = np.concatenate([[1e-3] * NG] + [np.tile([1e-3, 1e-3, 1e-3, 2e-3, 2e-3, 2e-2, 5, 1, 1], K)])
    def parts(x, cap):
        cs, g = split(x); return [np.append(residual(c, g, k, G[k][0], cap), c[7:] / pp) for c, k in zip(cs, keys)]
    for cap in caps:
        lam = 1e-2; base = parts(x, cap)
        rho = lambda r: np.sum(2 * .8 ** 2 * (np.sqrt(1 + (r / .8) ** 2) - 1))
        cost = sum(rho(r) for r in base)
        for _ in range(60):
            n = len(x); H = np.zeros((n, n)); gr = np.zeros(n)
            Jg = []
            for j in range(NG):
                y = x.copy(); y[j] += step[j]; q = parts(y, cap); Jg.append([(a - b) / step[j] for a, b in zip(q, base)])
            for i, k in enumerate(keys):
                cs, g = split(x); cols = [Jg[j][i] for j in range(NG)]; idx = list(range(NG))
                for j in range(9):
                    c = cs[i].copy(); s = step[NG + j]; c[j] += s
                    cols.append((np.append(residual(c, g, k, G[k][0], cap), c[7:] / pp) - base[i]) / s); idx.append(NG + 9 * i + j)
                J = np.stack(cols, 1); W = 1 / np.sqrt(1 + (base[i] / .8) ** 2)
                H[np.ix_(idx, idx)] += J.T @ (J * W[:, None]); gr[idx] += J.T @ (W * base[i])
            if centred:
                for i in range(K):
                    for j in (7, 8): q = NG + 9 * i + j; H[q] = H[:, q] = 0; H[q, q] = 1; gr[q] = 0
            if fixed is not None: H[0] = H[:, 0] = 0; H[0, 0] = 1; gr[0] = 0
            for _ in range(8):
                d = np.linalg.solve(H + lam * np.diag(np.diag(H) + 1e-9), -gr); q = parts(x + d, cap); c2 = sum(rho(r) for r in q)
                if c2 < cost: break
                lam *= 5
            else: break
            done = cost - c2 < 1e-5 * cost; x, cost, base, lam = x + d, c2, q, lam / 5
            if done: break
    return x, cost, H, split

def start_pose(k, cam, geo):
    """Best camera with its axis through the middle of the photo for the points the shifted one shows."""
    P = np.concatenate([arcs(NAMES.index(n), geo)[0].reshape(-1, 3)[::7] for n in VIS[k]]); q = project(cam, P, WH)
    best = None
    for d in (7, 9, 12):
        c = np.array([*cam[:3], 0, 0, d, d * 280.]); r = least_squares(lambda y: (project(np.array([*y, 0, 0]), P, WH) - q).ravel(), c, x_scale=[.01, .01, .01, .02, .02, .3, 80])
        if best is None or r.cost < best.cost: best = r
    print('  ', k, 'recentred, rms', round(float(np.sqrt((best.fun ** 2).mean())), 2), 'px'); return np.array([*best.x, 0, 0])

NG = 5
GEO = ['lean', 'pole', 'near', 'slope', 'w']
if __name__ == '__main__':
    S = json.load(open(f'{OUT}/solid.json')); keys = list(SEEDS)
    G = {}
    for k in keys:
        f = f'{OUT}/grooves-{k}.npz'
        if os.path.exists(f): z = np.load(f); G[k] = (z['d'], z['s'], z['i'])
        else: G[k] = grooves(k); np.savez_compressed(f, d=G[k][0], s=G[k][1], i=G[k][2])
    x = np.array([S['geo'][0], S['geo'][1], .2996, .5, .5])
    # the start cameras may hide a tilt behind a shifted principal point: relax it in steps
    x = np.concatenate([x[:NG], *[np.array(S['cams'][k]) for k in keys]])
    if os.path.exists(f'{OUT}/arcs.json') and '--fresh' not in sys.argv:
        S = json.load(open(f'{OUT}/arcs.json')); x = np.concatenate([[S['geo'][a] for a in GEO], *[S['cams'][k] for k in keys]])
    else:
     for pp in (30, 10, 4, 2): x, cost, H, split = solve(G, keys, x, caps=(8,), pp=pp)
    x, cost, H, split = solve(G, keys, x, pp=2)
    show = lambda g: dict(zip(GEO, np.round([np.rad2deg(g[0]), *g[1:]], 4).tolist()))
    print('all photos', round(cost, 1), show(x[:NG]))
    cs, g = split(x)
    for c, k in zip(cs, keys):
        d = residual(c, g, k, G[k][0], 99); print(k, 'mean px', round(float(d.mean()), 2), 'within 1.5 px', round(float((d < 1.5).mean()), 3), 'f', round(c[6]), 'dist', round(c[5], 2), 'pp', np.round(c[7:], 1))
        im = G[k][2].copy()
        for name in VIS[k]:
            P, ok = arcs(NAMES.index(name), g)
            for a in range(10): cv2.polylines(im, [((project(c, P[a][ok[a]], WH) + .5) * UP - .5).round().astype(int)], False, (255, 0, 255), 1, cv2.LINE_AA)
        cv2.imwrite(f'{OUT}/arcs-{k}.png', im)
    json.dump(dict(geo=dict(zip(GEO, g.tolist())), cams={k: c.tolist() for k, c in zip(keys, cs)}), open(f'{OUT}/arcs.json', 'w'), indent=1)
    z = x.copy()
    for i in range(len(keys)): z[NG + 9 * i + 7:NG + 9 * i + 9] = 0
    # turn each camera back by the angle the shift stood for
    S2 = [start_pose(k, c, g) for k, c in zip(keys, cs)]
    z = np.concatenate([g, *S2])
    z, c1, _, _ = solve(G, keys, z, caps=(12, 8, 5, 3), centred=True); print('camera axis through the middle of each photo: cost', round(c1, 1), show(z[:NG]))
    json.dump(dict(geo=dict(zip(GEO, z[:NG].tolist())), cams={k: z[NG + 9 * i:NG + 9 + 9 * i].tolist() for i, k in enumerate(keys)}), open(f'{OUT}/arcs-centred.json', 'w'), indent=1)
    for lean in (28, 28.5, 29, 29.5, 30, 30.5, 31):
        y, c1, _, _ = solve(G, keys, z, fixed=lean, centred=True); print('  centred, lean', lean, 'cost', round(c1, 1), show(y[:NG]), flush=True)
    if '--more' not in sys.argv: sys.exit()
    for i, k in enumerate(keys):
        y, c1, _, _ = solve({k: G[k]}, [k], np.concatenate([g, cs[i]]), pp=2); print(' ', k, 'alone', round(c1, 1), show(y[:NG]))
    for lean in (26.565, 28, 29, 29.5, 30, 30.45, 31, 32):
        y, c1, _, _ = solve(G, keys, x, fixed=lean, pp=2); print('  lean', lean, 'cost', round(c1, 1), show(y[:NG]))
