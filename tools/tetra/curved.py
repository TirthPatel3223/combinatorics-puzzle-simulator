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
sys.path.insert(0, HERE)
import pyra
PHOTOS.update(pyra.PHOTOS)
s2, s6 = math.sqrt(2), math.sqrt(6)
V = np.array([[0, 1, 0], [-s6 / 3, -1 / 3, s2 / 3], [s6 / 3, -1 / 3, s2 / 3], [0, -1 / 3, -2 * s2 / 3]])
EDGE = np.radians(54.7356)

def load(k, size=480):
    p = PHOTOS[k]; im = cv2.imread(BASE + p['file'], cv2.IMREAD_UNCHANGED)
    if im.shape[2] == 4: a = im[..., 3:] / 255.; im = (im[..., :3] * a + 255 * (1 - a)).astype(np.uint8)
    if 'at' in p: x0, y0, x1, y1 = [int(v * max(im.shape[:2]) / 1000) for v in p['at']]; im = im[y0:y1, x0:x1]
    if 'drop' in p: im = cv2.fillPoly(im.copy(), [np.int32([[x * im.shape[1], y * im.shape[0]] for x, y in q]) for q in p['drop']], (255, 255, 255))   # what is no part of the puzzle, in shares of the crop
    if 'keep' in p: m = cv2.fillPoly(np.zeros(im.shape[:2], np.uint8), [np.int32(p['keep'])], 1); im = np.where(m[..., None] > 0, im, 255).astype(np.uint8)   # the outline read by hand, where the ground is as dark as the puzzle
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
        m = fg & (sat < 70) & (v > 120) if lo < 0 else strong & ((h - lo) % 180 <= (hi - lo) % 180); m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); dist[..., i] = cv2.distanceTransform(1 - m, cv2.DIST_L2, 5)
    face = np.where(fg, np.array(p['faces'])[dist.argmin(2)], -1)
    if 'glow' in p: gro = fg & (sat > 100) & (v > 60) & (h >= p['glow'][0]) & (h <= p['glow'][1])   # bright lines between dark stickers
    elif 'pure' in p: gro = fg & ~(strong & np.any([(h - lo) % 180 <= (hi - lo) % 180 for lo, hi in p['hues']], 0))   # a lattice: what shows through it is no part of the face
    elif 'dark' in p: gro = cv2.morphologyEx((fg & (v < p['dark'])).astype(np.uint8), cv2.MORPH_OPEN, np.ones((2, 2), np.uint8)) > 0   # stickers on black plastic
    elif 'light' in p: gro = fg & (sat < p['light'])   # stickers with light plastic between them
    else:
        k = np.ones((11, 11), np.uint8); L = cv2.cvtColor(im, cv2.COLOR_BGR2LAB)[..., 0]; gro = (np.maximum(cv2.morphologyEx(L, cv2.MORPH_BLACKHAT, k), cv2.morphologyEx(L, cv2.MORPH_TOPHAT, k) if p.get('both') else 0) > p.get('groove', 14)) & fg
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
# ---------------------------------------------------------------- Q-Platypus: columns of radius 1
class Platypus:
    top = 4   # all four ends count as one colour
    """geo = height of a column's end, softness of the flow between columns, height of the ring cut, lift of the face cut
    half way along a column above the straight line, radius of the button."""
    names = ['h', 'blend', 'ring', 'lift', 'button']; start = [1.56, .12, 1.08, 0., .2]; step = [.1, .06, .08, .05, .03]
    @staticmethod
    def sdf(P, geo):
        z = P @ V.T; q = (P * P).sum(1)[:, None]; d = np.where(z > 0, np.sqrt(np.maximum(q - z * z, 0)), np.sqrt(q)) - 1; b = max(abs(geo[1]), .02); m = d.min(1)
        return np.maximum(m - b * np.log(np.exp(-(d - m[:, None]) / b).sum(1)), (z - geo[0]).max(1)), z
    @staticmethod
    def hit(o, d, geo):
        n = len(d); R = math.hypot(geo[0], 1) + .1; b = d @ o; D = b * b - (o @ o - R * R); go = D > 0; t = np.where(go, -b - np.sqrt(np.maximum(D, 0)), 0); far = -b + np.sqrt(np.maximum(D, 0)); ok = np.zeros(n, bool); i = np.nonzero(go)[0]
        for _ in range(36):
            if not len(i): break
            v, _ = Platypus.sdf(o + d[i] * t[i, None], geo); done = v < .004; ok[i[done]] = True; t[i] += v * .95; i = i[~done & (t[i] < far[i])]
        face = np.zeros(n, int); j = np.nonzero(ok)[0]
        if len(j):
            P = o + d[j] * t[j, None]; v, z = Platypus.sdf(P, geo); top = z.max(1) > geo[0] - .012; face[j] = np.where(top, 4 + z.argmax(1), (-z).argmax(1))
        return t, ok, face
    @staticmethod
    def profile(geo):
        e = (V[0] + V[1]) / np.linalg.norm(V[0] + V[1]); lo, hi = .5, 3.
        for _ in range(24):
            m = (lo + hi) / 2; lo, hi = (m, hi) if Platypus.sdf(e[None] * m, geo)[0][0] < 0 else (lo, m)
        rs = lo * math.sqrt(2 / 3); z2 = geo[0] / 3 + s2 / 3; r2 = math.sqrt(max(geo[0] ** 2 + 1 - z2 * z2, .01)); zs = rs / s2
        return np.array([0, rs, (rs + r2) / 2, r2, 9]), np.array([0, zs, (zs + z2) / 2 + geo[3], z2, z2])
    @staticmethod
    def cuts(P, face, geo):
        z = P @ V.T; k = z.argmax(1); zk = z.max(1); above = zk > geo[2]; out = np.where(face < 4, np.abs(zk - geo[2]), 9.); pr, pz = Platypus.profile(geo)
        f = -z; j = f.argmax(1); fr = np.sqrt(np.maximum((P * P).sum(1) - f.max(1) ** 2, 0)); body = ~above; out[body] = np.minimum(out[body], np.abs(fr[body] - geo[4]))
        for c in range(4):
            m = above & (k == c)
            if not m.any(): continue
            Q = P[m]; q = (Q * Q).sum(1); a = V[c]
            for e in range(4):
                if e == c: continue
                for n in (-V[e], 2 * a * (a @ -V[e]) + V[e]):
                    zz = Q @ n; rr = np.sqrt(np.maximum(q - zz * zz, 0)); s = np.abs(np.interp(rr, pr, pz) - zz) * .85; out[m] = np.minimum(out[m], s)
        return out
# ---------------------------------------------------------------- Puffed-up faces and flat cuts: geo = ball radius, heights of the cuts on a corner's axis
def layers(n, start):
    class Layers:
        names = ['ball'] + [f'h{i + 1}' for i in range(n)]
        @staticmethod
        def hit(o, d, geo): return Carnation.hit(o, d, [max(geo[0], 1.6)])
        @staticmethod
        def cuts(P, face, geo):
            z = P @ V.T; nrm = P + V[face] * (1 - geo[0]); nrm /= np.linalg.norm(nrm, axis=1)[:, None]; sl = np.sqrt(np.maximum(1 - (nrm @ V.T) ** 2, .02)); out = np.full(len(P), 9.)
            for h in geo[1:]: out = np.minimum(out, (np.abs(z - h) / sl).min(1))
            return out
    Layers.start = start; Layers.step = [.3] + [.08] * n; return Layers
def meeting(n):
    """All grooves meet in points (grid.py), which leaves the radius of the balls as the only free number."""
    import grid
    R = np.array([2.2, 2.6, 3., 3.5, 4.2, 5.2, 7.]); H = np.array([grid.solve(n, r)[0] for r in R]); L = layers(n - 1, [3.] + [0] * (n - 1))
    class Meeting(L):
        names = ['ball']; start = [3.2]; step = [.3]
        @staticmethod
        def cuts(P, face, geo): return L.cuts(P, face, [geo[0], *[np.interp(geo[0], R, H[:, i]) for i in range(n - 1)]])
    return Meeting
def coned(n):
    """Cuts that are cones round the corners' axes: ball radius, slope of the first and of the last cut (height gained per unit away from the axis), heights on the axis."""
    class Coned:
        names = ['ball', 'first', 'last'] + [f'h{i + 1}' for i in range(n - 1)]; start = [3.2, .2, .1] + list(np.linspace(1.3, -.3, n - 1)); step = [.25, .1, .1] + [.06] * (n - 1)
        @staticmethod
        def hit(o, d, geo): return Carnation.hit(o, d, [max(geo[0], 1.6)])
        @staticmethod
        def cuts(P, face, geo):
            z = P @ V.T; r = np.sqrt(np.maximum((P * P).sum(1)[:, None] - z * z, 1e-6)); nrm = P + V[face] * (1 - geo[0]); nrm /= np.linalg.norm(nrm, axis=1)[:, None]; out = np.full(len(P), 9.)
            for i, h in enumerate(geo[3:]):
                t = geo[1] + (geo[2] - geo[1]) * i / (n - 2)   # gradient of z - t r along the surface
                for k in range(4): g = V[k] - (P - z[:, k:k + 1] * V[k]) * (t / r[:, k:k + 1]); g = g - nrm * (g * nrm).sum(1)[:, None]; out = np.minimum(out, np.abs(z[:, k] - t * r[:, k] - h) / np.maximum(np.linalg.norm(g, axis=1), .15))
            return out
    return Coned
import patterns, flatcuts
MODELS = {**{k: patterns.flat(k) for k in patterns.PATTERNS}, **flatcuts.MODELS, 'grid5': meeting(5), 'grid6': meeting(6), 'layers5': layers(4, [3.2, 1.45, .9, .35, -.25]), 'layers6': layers(5, [3., 1.5, 1.05, .6, .15, -.35]), 'cone5': coned(5), 'cone6': coned(6), 'jing': layers(1, [2.6, -.2]),
          'carnation': Carnation, 'platypus': Platypus}

def trace(M, c, geo, shape):
    o, d = rays(c, shape); t, ok, face = M.hit(o, d, geo); face = np.minimum(face, getattr(M, 'top', 9)); g = np.full(len(d), 9.); i = np.nonzero(ok)[0]
    if len(i): g[i] = M.cuts(o + d[i] * t[i, None], face[i], geo)
    return np.where(ok, face, -1).reshape(shape), g.reshape(shape)
def soft(m, s): return cv2.GaussianBlur(m.astype(np.float32), (0, 0), s)
def shrinkto(face, gro, W):
    s = W / max(face.shape); z = lambda a, i: cv2.resize(a, None, fx=s, fy=s, interpolation=i); return s, z(face.astype(np.float32), cv2.INTER_NEAREST).astype(int), z(gro.astype(np.float32), cv2.INTER_AREA)
def loss(x, M, T, s, sig, gw, p_gro=1.5):
    face, gro, faces = T; c = np.array([*x[:3], *x[3:6] * s, x[6], x[7], x[8]]); f, g = trace(M, c, x[9:], face.shape); v = 0
    for k in faces: v += ((soft(f == k, sig) - soft(face == k, sig)) ** 2).mean()
    line = np.clip(1.5 - g * c[5] / max(gw * s, .5), 0, 1); line[f < 0] = 0; inner = face >= 0; inner = cv2.erode(inner.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    v += p_gro * ((soft(line * inner, sig) - soft(gro, sig)) ** 2).mean(); return float(v + .02 * (max(0, abs(x[7]) - .4) + max(0, abs(x[8]) - .4) + max(0, -x[6]) * 10 + max(0, x[6] - .2) * 10))
def nm(f, x, st, it):
    n = len(x); r = minimize(lambda d: f(x + d * st), np.zeros(n), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([np.zeros(n), np.eye(n)]), maxiter=it, xatol=.005, fatol=1e-10, adaptive=True)); return r.fun, x + r.x * st
def pose(a):
    k, seed, geo = a; p, im, face, gro = load(k); M = MODELS[p['model']]; s, F, G = shrinkto(face, gro, 48); rng = np.random.default_rng(seed); ys, xs = np.nonzero(face >= 0); cx, cy, e = xs.mean(), ys.mean(), math.sqrt(len(xs)); res = []
    def rough(x): f, _ = trace(M, np.array([*x[:3], *x[3:6] * s, *x[6:9]]), x[9:], F.shape); return sum(((soft(f == j, 1.5) - soft(F == j, 1.5)) ** 2).mean() for j in set(p['faces']))
    for _ in range(80):
        q = rng.normal(size=4); q /= np.linalg.norm(q); th = 2 * math.acos(min(1, abs(q[0]))); ax = q[1:] * np.sign(q[0]) / max(1e-9, np.linalg.norm(q[1:])); x = np.r_[ax * th, cx, cy, e / p.get('span', 3.3), .06, 0, 0, geo]; res.append((rough(x), x))
    res.sort(key=lambda r: r[0]); st = np.array([.25, .25, .25, 12, 12, 10, .02, .02, .02, *[0] * len(geo)]); return min((nm(rough, x, st, 130) for _, x in res[:3]), key=lambda r: r[0])
def polish(a):
    k, x, plan = a; p, im, face, gro = load(k); M = MODELS[p['model']]; st = np.array([.06, .06, .06, 5, 5, 4, .015, .05, .05, *M.step])
    for W, sig, it, z in plan:
        s, F, G = shrinkto(face, gro, W); v, x = nm(lambda y: loss(y, M, (F, G, set(p['faces'])), s, sig, p.get('gw', 2), p.get('weight', 1.5)), x, st * z, it)
    return v, x
def wild(a):
    """One colour says nothing about how the cuts lie: tries many tilts with a known camera, then settles the best few."""
    k, x, seed = a; p, im, face, gro = load(k); M = MODELS[p['model']]; rng = np.random.default_rng(seed); s, F, G = shrinkto(face, gro, 90); T = (F, G, set(p['faces'])); f = lambda y: loss(y, M, T, s, 2.2, p.get('gw', 2), 3.); tries = []
    for _ in range(260): v = rng.normal(size=3); v = v / np.linalg.norm(v) * rng.uniform(0, math.pi / 2); y = np.r_[x[:9], v, rng.uniform(.25, .75)]; tries.append((f(y), y))
    tries.sort(key=lambda t: t[0]); st = np.r_[np.zeros(9) + 1e-9, M.step]
    return min((nm(f, y, st, 120) for _, y in tries[:5]), key=lambda t: t[0])
def report(k, x):
    p, im, face, gro = load(k); M = MODELS[p['model']]; f, g = trace(M, x[:9], x[9:], face.shape); d = lambda a, b: 2 * (a & b).sum() / max(1, a.sum() + b.sum()); line = (g * x[5] < 1.) & (f >= 0)
    far = cv2.distanceTransform((~line).astype(np.uint8), cv2.DIST_L2, 5)[gro if gro.any() else line]; ov = im.copy(); ov[line] = (255, 0, 255); edge = cv2.morphologyEx((f + 1).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((2, 2), np.uint8)) > 0; ov[edge] = (0, 0, 0)
    seen = im.copy(); seen[gro] = (0, 0, 255); cv2.imwrite(f'{OUT}/{k}.png', np.hstack([ov, seen]))
    print(k, 'outline', round(d(f >= 0, face >= 0), 3), 'faces', [round(d(f == j, face == j), 3) for j in p['faces']], 'groove median', round(float(np.median(far)) / max(face.shape) * 100, 2), '% p90', round(float(np.percentile(far, 90)) / max(face.shape) * 100, 2), '%', dict(zip(M.names, x[9:].round(4))), 'persp', round(x[6], 3), 'axis', x[7:9].round(2), flush=True)
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); keys = sys.argv[1:]; os.makedirs('fit-out/tetra', exist_ok=True); fn = 'fit-out/tetra/curved.json'; old = json.load(open(fn)) if os.path.exists(fn) else {}
    if '--view' in keys: [report(k, np.array(old[k])) for k in keys if k in old]; sys.exit()
    fresh = '--fresh' in keys; keys = [k for k in keys if k in PHOTOS]
    with ProcessPoolExecutor(8) as ex:
        new = [k for k in keys if fresh or k not in old]; jobs = [(k, s, MODELS[PHOTOS[k]['model']].start) for k in new for s in range(8)]; best = {k: [np.array(old[k])] for k in keys if k not in new}
        got = {}
        for (k, *_), r in zip(jobs, ex.map(pose, jobs)): got.setdefault(k, []).append(r)
        for k, rs in got.items(): rs.sort(key=lambda r: r[0]); print(k, 'poses', [round(r[0], 4) for r in rs]); best[k] = [r[1] for r in rs[:2]]
        w = [(k, best[k][0], s) for k in new if PHOTOS[k].get('wild') for s in range(8)]; tilts = {}
        for (k, *_), t in zip(w, ex.map(wild, w)): tilts.setdefault(k, []).append(t)
        for k, ts in tilts.items(): ts.sort(key=lambda t: t[0]); print(k, 'tilts', [(round(float(t[0]), 4), [round(float(v), 2) for v in t[1][9:]]) for t in ts]); best[k] = [t[1] for t in ts[:3]]
        small = [((70, 1.6, 170, 1), (110, 1.4, 170, .5)) if PHOTOS[k]['model'] == 'platypus' else ((100, 2, 160, 1), (150, 1.6, 160, .5)) for k in keys]; jobs = [(k, x, plan) for k, plan in zip(keys, small) for x in best[k]]; out = {}
        for (k, *_), r in zip(jobs, ex.map(polish, jobs)):
            if k not in out or r[0] < out[k][0]: out[k] = r
        jobs = [(k, out[k][1], ((160 if PHOTOS[k]['model'] == 'platypus' else 240, 1.4, 170, .3),)) for k in keys]
        for (k, *_), r in zip(jobs, ex.map(polish, jobs)): old[k] = r[1].tolist(); report(k, r[1]); json.dump(old, open(fn, 'w'))
