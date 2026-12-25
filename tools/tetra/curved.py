"""Fit camera and free proportions of the round puzzles to photos by ray tracing an implicit model.
  python tools/tetra/curved.py <photo key ...>       photos: curved.json
Compared: the outline, which face colour every pixel shows, and the lines of the grooves (all blurred a little).
Camera x as in fit.py: rotation vector, centre x y (px), scale, 1/distance, off-axis x y."""
import os, sys, json, math
os.environ.setdefault('OMP_NUM_THREADS', '1')
from concurrent.futures import ProcessPoolExecutor
import numpy as np, cv2
from scipy.optimize import minimize
cv2.setNumThreads(1)
HERE = os.path.dirname(os.path.abspath(__file__)); BASE = 'dev-assets/tetra10/'; OUT = 'fit-out/tetra/fit'
PHOTOS = json.load(open(os.path.join(HERE, 'curved.json')))
s2, s6 = math.sqrt(2), math.sqrt(6)
V = np.array([[0, 1, 0], [-s6 / 3, -1 / 3, s2 / 3], [s6 / 3, -1 / 3, s2 / 3], [0, -1 / 3, -2 * s2 / 3]])
EDGE = np.radians(54.7356)

def load(k, size=480):
    p = PHOTOS[k]; im = cv2.imread(BASE + p['file'], cv2.IMREAD_UNCHANGED)
    if im.shape[2] == 4: a = im[..., 3:] / 255.; im = (im[..., :3] * a + 255 * (1 - a)).astype(np.uint8)
    c = p.get('box', [0, 0, im.shape[1], im.shape[0]])
    if 'line' in p:   # nothing below the line y = a - b x belongs to the puzzle
        a, b = p['line']; Y, X = np.indices(im.shape[:2]); im = im.copy(); im[Y > a - b * X] = 255
    im = im[c[1]:c[3], c[0]:c[2]]; s = size / max(im.shape[:2]); im = cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_CUBIC)
    hsv = cv2.cvtColor(cv2.GaussianBlur(im, (0, 0), 1), cv2.COLOR_BGR2HSV).astype(int); h, sat, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    near = (im.min(2) > p.get('white', 244)).astype(np.uint8); n, lab, _, _ = cv2.connectedComponentsWithStats(near, connectivity=4)
    e = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])) - {0}; bg = np.isin(lab, list(e)) & (near > 0)
    fg = cv2.morphologyEx((~bg).astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); n, lab, st, _ = cv2.connectedComponentsWithStats(fg); fg = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
    cnt, _ = cv2.findContours(fg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); fg = cv2.drawContours(np.zeros_like(fg), cnt, -1, 1, -1) > 0
    strong = fg & (sat > p.get('sat', 110)) & (v > 50); dist = np.full((*fg.shape, len(p['hues'])), 1e9, np.float32)
    for i, (lo, hi) in enumerate(p['hues']):   # every pixel takes the face of the nearest clear colour
        m = strong & ((h - lo) % 180 <= (hi - lo) % 180); m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); dist[..., i] = cv2.distanceTransform(1 - m, cv2.DIST_L2, 5)
    face = np.where(fg, np.array(p['faces'])[dist.argmin(2)], -1)
    if 'light' in p: gro = fg & (sat < p['light'])   # stickers with light plastic between them
    else:
        k = np.ones((11, 11), np.uint8); L = cv2.cvtColor(im, cv2.COLOR_BGR2LAB)[..., 0]; gro = (cv2.morphologyEx(L, cv2.MORPH_BLACKHAT, k) > p.get('groove', 14)) & fg
    for x0, y0, x1, y1 in p.get('logos', []): gro[int(y0 * im.shape[0]):int(y1 * im.shape[0]), int(x0 * im.shape[1]):int(x1 * im.shape[1])] = False
    inner = cv2.erode(fg.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0; gro &= inner
    return p, im, face, gro

def rays(c, shape):
    H, W = shape; Y, X = np.indices(shape).reshape(2, -1); w = max(abs(c[6]), 1e-4); eye = np.array([-c[7] / w, -c[8] / w, 1 / w]); M = cv2.Rodrigues(np.array(c[:3], float))[0]
    t = np.stack([(X - c[3]) / c[5], -(Y - c[4]) / c[5], np.zeros(X.size)], 1); d = t - eye; d /= np.linalg.norm(d, axis=1)[:, None]; return eye @ M, d @ M

# ---------------------------------------------------------------- Carnation: geo = ball radius, cone round a corner, cone round a face and the height of its tip
class Carnation:
    names = ['ball', 'cap', 'disc', 'tip']; start = [3.52, .95, .9, 0.]; step = [.2, .02, .08, .1]
    @staticmethod
    def hit(o, d, geo):
        R = max(abs(geo[0]), 1.5); lo = np.full(len(d), -1e9); hi = np.full(len(d), 1e9); face = np.zeros(len(d), int)
        for k in range(4):
            q = o + V[k] * (1 - R); b = d @ q; D = b * b - (q @ q - R * R); r = np.sqrt(np.maximum(D, 0)); a = np.where(D > 0, -b - r, 1e9); z = np.where(D > 0, -b + r, -1e9); face = np.where(a > lo, k, face); lo = np.maximum(lo, a); hi = np.minimum(hi, z)
        return lo, lo < hi, face
    @staticmethod
    def cuts(P, face, geo):
        """Distance to the nearest visible groove, in units of the frame."""
        z = P @ V.T; r = np.sqrt(np.maximum((P * P).sum(1)[:, None] - z * z, 0)); cap = r * math.cos(geo[1]) - z * math.sin(geo[1]); own = np.abs(cap).min(1); k = cap.argmin(1); inside = cap.min(1) < 0; out = own.copy()
        for e in range(3):   # a cone round a face, turned by 60 degrees round the corner
            for c in range(4):
                f = [j for j in range(4) if j != c][e]; n = -V[f]; a = V[c]; n = 2 * a * (a @ n) - n   # 180 = 60 + 120
                zz = P @ n; rr = np.sqrt(np.maximum((P * P).sum(1) - zz * zz, 0)); q = np.abs(rr * math.cos(geo[2]) - (zz - geo[3]) * math.sin(geo[2])); m = inside & (k == c); out[m] = np.minimum(out[m], q[m])
        return out
MODELS = {'carnation': Carnation}

def trace(M, c, geo, shape):
    o, d = rays(c, shape); t, ok, face = M.hit(o, d, geo); g = np.full(len(d), 9.); i = np.nonzero(ok)[0]
    if len(i): g[i] = M.cuts(o + d[i] * t[i, None], face[i], geo)
    return np.where(ok, face, -1).reshape(shape), g.reshape(shape)
def soft(m, s): return cv2.GaussianBlur(m.astype(np.float32), (0, 0), s)
def shrinkto(face, gro, W):
    s = W / max(face.shape); z = lambda a, i: cv2.resize(a, None, fx=s, fy=s, interpolation=i); return s, z(face.astype(np.float32), cv2.INTER_NEAREST).astype(int), z(gro.astype(np.float32), cv2.INTER_AREA)
def loss(x, M, T, s, sig, gw):
    face, gro, faces = T; c = np.array([*x[:3], *x[3:6] * s, x[6], x[7], x[8]]); f, g = trace(M, c, x[9:], face.shape); v = 0
    for k in faces: v += ((soft(f == k, sig) - soft(face == k, sig)) ** 2).mean()
    line = np.clip(1.5 - g * c[5] / max(gw * s, .5), 0, 1); line[f < 0] = 0; inner = face >= 0; inner = cv2.erode(inner.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    v += 1.5 * ((soft(line * inner, sig) - soft(gro, sig)) ** 2).mean(); return float(v + .02 * (max(0, abs(x[7]) - .4) + max(0, abs(x[8]) - .4) + max(0, -x[6]) * 10 + max(0, x[6] - .2) * 10))
def nm(f, x, st, it):
    n = len(x); r = minimize(lambda d: f(x + d * st), np.zeros(n), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([np.zeros(n), np.eye(n)]), maxiter=it, xatol=.005, fatol=1e-10, adaptive=True)); return r.fun, x + r.x * st
def pose(a):
    k, seed, geo = a; p, im, face, gro = load(k); M = MODELS[p['model']]; s, F, G = shrinkto(face, gro, 60); rng = np.random.default_rng(seed); ys, xs = np.nonzero(face >= 0); cx, cy, e = xs.mean(), ys.mean(), math.sqrt(len(xs)); res = []
    def rough(x): f, _ = trace(M, np.array([*x[:3], *x[3:6] * s, *x[6:9]]), x[9:], F.shape); return sum(((soft(f == j, 1.5) - soft(F == j, 1.5)) ** 2).mean() for j in p['faces'])
    for _ in range(80):
        q = rng.normal(size=4); q /= np.linalg.norm(q); th = 2 * math.acos(min(1, abs(q[0]))); ax = q[1:] * np.sign(q[0]) / max(1e-9, np.linalg.norm(q[1:])); x = np.r_[ax * th, cx, cy, e / p.get('span', 3.3), .06, 0, 0, geo]; res.append((rough(x), x))
    res.sort(key=lambda r: r[0]); st = np.array([.25, .25, .25, 12, 12, 10, .02, .02, .02, *[0] * len(geo)]); return min((nm(rough, x, st, 130) for _, x in res[:3]), key=lambda r: r[0])
def polish(a):
    k, x, plan = a; p, im, face, gro = load(k); M = MODELS[p['model']]; st = np.array([.06, .06, .06, 5, 5, 4, .015, .05, .05, *M.step])
    for W, sig, it, z in plan:
        s, F, G = shrinkto(face, gro, W); v, x = nm(lambda y: loss(y, M, (F, G, p['faces']), s, sig, p.get('gw', 2)), x, st * z, it)
    return v, x
def report(k, x):
    p, im, face, gro = load(k); M = MODELS[p['model']]; f, g = trace(M, x[:9], x[9:], face.shape); d = lambda a, b: 2 * (a & b).sum() / max(1, a.sum() + b.sum()); line = (g * x[5] < 1.) & (f >= 0)
    far = cv2.distanceTransform((~line).astype(np.uint8), cv2.DIST_L2, 5)[gro]; ov = im.copy(); ov[line] = (255, 0, 255); edge = cv2.morphologyEx((f + 1).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((2, 2), np.uint8)) > 0; ov[edge] = (0, 0, 0)
    seen = im.copy(); seen[gro] = (0, 0, 255); cv2.imwrite(f'{OUT}/{k}.png', np.hstack([ov, seen]))
    print(k, 'outline', round(d(f >= 0, face >= 0), 3), 'faces', [round(d(f == j, face == j), 3) for j in p['faces']], 'groove median', round(float(np.median(far)) / max(face.shape) * 100, 2), '% p90', round(float(np.percentile(far, 90)) / max(face.shape) * 100, 2), '%', dict(zip(M.names, x[9:].round(4))), 'persp', round(x[6], 3), 'axis', x[7:9].round(2), flush=True)
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); keys = sys.argv[1:]; os.makedirs('fit-out/tetra', exist_ok=True); fn = 'fit-out/tetra/curved.json'; old = json.load(open(fn)) if os.path.exists(fn) else {}
    if '--view' in keys: [report(k, np.array(old[k])) for k in keys if k in old]; sys.exit()
    fresh = '--fresh' in keys; keys = [k for k in keys if k in PHOTOS]
    with ProcessPoolExecutor(8) as ex:
        new = [k for k in keys if fresh or k not in old]; jobs = [(k, s, MODELS[PHOTOS[k]['model']].start) for k in new for s in range(8)]; n = 9 + len(Carnation.start); best = {k: [np.r_[old[k], MODELS[PHOTOS[k]['model']].start[len(old[k]) - 9:]]] + ([np.r_[old[k][:-1], t, h] for t, h in ((.7, -.35), (.45, -1.), (1.1, .25))] if len(old[k]) == n - 1 else []) for k in keys if k not in new}
        got = {}
        for (k, *_), r in zip(jobs, ex.map(pose, jobs)): got.setdefault(k, []).append(r)
        for k, rs in got.items(): rs.sort(key=lambda r: r[0]); print(k, 'poses', [round(r[0], 4) for r in rs]); best[k] = [r[1] for r in rs[:2]]
        jobs = [(k, x, ((100, 2, 160, 1), (150, 1.6, 160, .5))) for k in keys for x in best[k]]; out = {}
        for (k, *_), r in zip(jobs, ex.map(polish, jobs)):
            if k not in out or r[0] < out[k][0]: out[k] = r
        jobs = [(k, out[k][1], ((240, 1.4, 170, .3),)) for k in keys]
        for (k, *_), r in zip(jobs, ex.map(polish, jobs)): old[k] = r[1].tolist(); report(k, r[1]); json.dump(old, open(fn, 'w'))
