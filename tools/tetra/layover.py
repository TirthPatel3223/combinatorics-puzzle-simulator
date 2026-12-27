"""Lay the app's final meshes over photos of the real puzzles.
  npx vitest run -c tools/tetra/vitest.config.ts export     (once, writes fit-out/tetra/mesh/<id>.right and .wrong)
  python tools/tetra/layover.py [photo ...] [--fresh]       -> fit-out/tetra/layover/<photo>.png and .json
Only the camera is fitted here: rotation, position, scale, distance, and how far off the photo's axis the puzzle
stands. Shapes, cuts and borders are the app's. The right model and one with its cuts about 10% off both get their
own best camera. Dice compares coloured pixels of photo and model: stickers, the flat parts of bare plastic tiles
("seams"), or whole faces by colour ("faces"). For bare plastic the distance from the photo's grooves to the
model's nearest seam is given too, in % of the picture's width."""
import os, sys, json, math, time
os.environ.setdefault('OMP_NUM_THREADS', '1'); os.environ.setdefault('NUMBA_NUM_THREADS', '1')
from concurrent.futures import ProcessPoolExecutor
import numpy as np, cv2, numba
from scipy.optimize import minimize
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import fit, curved, pyra
OUT = 'fit-out/tetra/layover'; USE = json.load(open(os.path.join(HERE, 'layover.json')))
for k, p in USE.items():
    if 'file' in p and 'own' not in p: fit.PHOTOS[k] = {**fit.PHOTOS[p['like']], **{a: b for a, b in p.items() if a not in ('puzzle', 'like')}} if p['like'].startswith('tre') else {a: b for a, b in p.items() if a not in ('puzzle', 'like', 'seams')}
    if p.get('file') and 'like' in p and p['like'].startswith('tre') and 'crop' not in p: fit.PHOTOS[k].pop('crop', None)
V = curved.V; USE.update(pyra.USE)
for k, p in pyra.PHOTOS.items(): curved.PHOTOS[k] = fit.PHOTOS[k] = p

def clean(lab):
    """Tiles with numbers printed on them: closes the numbers, drops slivers of glare."""
    out = np.where(lab > 0, 1, 0)
    for f in np.unique(lab[lab > 1]):
        m = cv2.morphologyEx((lab == f).astype(np.uint8), cv2.MORPH_OPEN, np.ones((7, 7), np.uint8)); n, c, st, _ = cv2.connectedComponentsWithStats(1 - m, connectivity=4)
        for i in range(1, n):
            if st[i, 4] < .003 * lab.size: m[c == i] = 1
        out[m > 0] = f
    return out
def load(k):
    """Photo, label of every pixel (0 outside, 1 plastic, 2.. coloured), grooves."""
    u = USE[k]
    if u.get('faces'):
        p, im, face, gro = curved.load(k, 640); lab = face + 2 - (face < 0)
        if not u.get('stick'): return im, lab, sorted(set(p['faces'])), gro if gro.sum() > 50 else None
        # Stickers on plastic of another colour: they are what is compared, and they tell where every cut runs.
        lab[(face >= 0) & (cv2.dilate(gro.astype(np.uint8), np.ones((2, 2), np.uint8)) > 0)] = 1
        if u.get('print'): lab = clean(lab)
        return im, lab, sorted(set(p['faces'])), None
    p, im, mask = fit.load(k, 640)
    if u.get('bare'):   # white plastic on a pale ground: only the stickers can be told, the outline is a guess and not scored
        h = cv2.convexHull(np.argwhere(mask == 2)[:, ::-1].astype(np.int32)); mask = np.where(mask == 2, 2, cv2.fillConvexPoly(np.zeros_like(mask), h, 1))
    return im, mask, [0], mask == 1 if u.get('seams') else None
class Mesh:
    def __init__(self, k, which):
        u = USE[k]; raw = open(f"fit-out/tetra/mesh/{u['puzzle']}.{which}", 'rb').read(); n = int(np.frombuffer(raw[:4], np.uint32)[0])
        self.P = np.frombuffer(raw[4:4 + 36 * n], np.float32).reshape(-1, 3).astype(float); t = np.frombuffer(raw[4 + 36 * n:], np.uint8).reshape(-1, 2); self.piece = t[:, 0].astype(np.int32); self.lab = t[:, 1].astype(np.int32)
        self.R = np.linalg.norm(self.P, axis=1).max()
        if u.get('faces'):
            c = self.P.reshape(-1, 3, 3).mean(1); z = c @ V.T; f = (-z).argmax(1)
            if u.get('normals'): f = (c @ np.array(u['normals']).T / np.array(u.get('dists', [1] * len(u['normals'])))).argmax(1)
            elif u.get('flat'): pass
            elif 'platypus' in u['puzzle']: f = np.where(z.max(1) > z.max() - .03, 4, f)
            else: q = [np.linalg.norm(c + V[i] * (1 - u.get('ball', 3.52)), axis=1) for i in range(4)]; f = np.argmax(q, 0)
            if u.get('one'): f[:] = u['faces'][0]
            self.lab = np.where((self.lab > 1) | (not u.get('stick')) | bool(u.get('pure')), f.astype(np.int32) + 2, 1).astype(np.int32)
    def thin(self, g):
        """A lighter copy for searching: corners snapped to a grid of size g, empty and repeated triangles dropped."""
        if len(self.lab) < 20000: return self
        o = object.__new__(Mesh); q = np.round(self.P / g).astype(np.int64); i = ((q[:, 0] + 2000) * 4000 + q[:, 1] + 2000) * 4000 + q[:, 2] + 2000; t = i.reshape(-1, 3); ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])
        key = np.c_[np.sort(t, 1), self.lab, self.piece][ok]; _, first = np.unique(key, axis=0, return_index=True); j = np.nonzero(ok)[0][first]; o.P = (q * g).reshape(-1, 3, 3)[j].reshape(-1, 3); o.lab, o.piece, o.R = self.lab[j], self.piece[j], self.R; return o
def camera(P, c):
    Q = P @ cv2.Rodrigues(np.array(c[:3], float))[0].T; w = 1 / np.maximum(.05, 1 - Q[:, 2] * c[6]); return np.stack([c[3] + (Q[:, 0] + c[7] * Q[:, 2]) * c[5] * w, c[4] - (Q[:, 1] + c[8] * Q[:, 2]) * c[5] * w, Q[:, 2] * w], 1)
@numba.njit(cache=True)
def raster(p, lab, piece, H, W):
    out = np.zeros((H, W), np.uint8); own = np.full((H, W), -1, np.int32); z = np.full((H, W), -1e9)
    for t in range(len(lab)):
        x0, y0, z0 = p[3 * t]; x1, y1, z1 = p[3 * t + 1]; x2, y2, z2 = p[3 * t + 2]; a = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if a >= -1e-9: continue
        for y in range(max(0, int(np.ceil(min(y0, y1, y2)))), min(H - 1, int(np.floor(max(y0, y1, y2)))) + 1):
            for x in range(max(0, int(np.ceil(min(x0, x1, x2)))), min(W - 1, int(np.floor(max(x0, x1, x2)))) + 1):
                u = ((x - x0) * (y2 - y0) - (x2 - x0) * (y - y0)) / a; v = ((x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)) / a
                if u < -1e-9 or v < -1e-9 or u + v > 1 + 1e-9: continue
                d = z0 + u * (z1 - z0) + v * (z2 - z0)
                if d > z[y, x]: z[y, x] = d; out[y, x] = lab[t]; own[y, x] = piece[t]
    return out, own
def render(m, c, shape): return raster(camera(m.P, c), m.lab, m.piece, *shape)
def seams(own):
    e = np.zeros(own.shape, bool); a = (own[:, 1:] != own[:, :-1]) & (own[:, 1:] >= 0) & (own[:, :-1] >= 0); b = (own[1:] != own[:-1]) & (own[1:] >= 0) & (own[:-1] >= 0); e[:, 1:] |= a; e[1:] |= b; return e
G = lambda a, s: cv2.GaussianBlur(a.astype(np.float32), (0, 0), s)
def view(k, W, data):
    im, lab, faces, gro = data; s = W / max(lab.shape); L = cv2.resize(lab.astype(np.uint8), None, fx=s, fy=s, interpolation=cv2.INTER_NEAREST); g = None if gro is None or not USE[k].get('faces') else cv2.resize(gro.astype(np.float32), None, fx=s, fy=s, interpolation=cv2.INTER_AREA); return s, L, g
def loss(k, m, x, v, faces, sig):
    s, L, g = v; c = np.array([*x[:3], *(np.array(x[3:6]) * s), abs(x[6]), x[7], x[8]]); r, own = render(m, c, L.shape); e = (0 if USE[k].get('bare') else .5) * ((G(r > 0, sig) - G(L > 0, sig)) ** 2).mean()
    for f in faces: e += ((G(r == f + 2, sig) - G(L == f + 2, sig)) ** 2).mean()
    if g is not None: e += ((G(seams(own), sig) - G(g, sig)) ** 2).mean()
    return float(e + .02 * (max(0, abs(x[7]) - .45) + max(0, abs(x[8]) - .45) + max(0, abs(x[6]) * m.R - .5)))
def nm(f, x, st, it):
    n = len(x); r = minimize(lambda d: f(x + d * st), np.zeros(n), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([np.zeros(n), np.eye(n)]), maxiter=it, xatol=.003, fatol=1e-9, adaptive=True)); return r.fun, x + r.x * st
def steps(m, z): return np.array([.08, .08, .08, 8, 8, 6, .04 / m.R, .06, .06]) * z
def search(a):
    k, seed = a; d = load(k); m = Mesh(k, 'right').thin(.05); v = view(k, 72, d); rng = np.random.default_rng(seed); ys, xs = np.nonzero(d[1] > 0); cx, cy, e = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, max(np.ptp(xs), np.ptp(ys)); res = []
    for _ in range(220):
        q = rng.normal(size=4); q /= np.linalg.norm(q); ax = q[1:] * np.sign(q[0]); ax = ax / np.linalg.norm(ax) * 2 * math.acos(min(1, abs(q[0]))); x = np.r_[ax, 0, 0, 1, .2 / m.R, 0, 0]; p = camera(m.P[::7], x); lo, hi = p[:, :2].min(0), p[:, :2].max(0); t = e / max(hi - lo)
        x[3:6] = cx - t * (lo[0] + hi[0]) / 2, cy - t * (lo[1] + hi[1]) / 2, t; res.append((loss(k, m, x, v, d[2], 1.6), x))
    res.sort(key=lambda r: r[0]); best = min((nm(lambda y: loss(k, m, y, v, d[2], 1.6), x, steps(m, 2), 160) for _, x in res[:5]), key=lambda r: r[0])
    M = cv2.Rodrigues(best[1][:3])[0]; alt = []   # the same outline fits every way round
    for i in range(4):
        for t in range(3):
            A = cv2.Rodrigues(V[i] * t * 2 * math.pi / 3)[0]
            for j in range(4):
                B = cv2.Rodrigues(V[j] * 2 * math.pi / 3)[0]; y = best[1].copy(); y[:3] = cv2.Rodrigues(M @ A @ B)[0][:, 0]; alt.append((loss(k, m, y, v, d[2], 1.2), y))
    alt.sort(key=lambda r: r[0]); return k, min([best] + [nm(lambda y: loss(k, m, y, v, d[2], 1.4), x, steps(m, 1), 160) for _, x in alt[:3]], key=lambda r: r[0])
def dice(a, b): return round(float(2 * (a & b).sum() / max(1, a.sum() + b.sum())), 3)
def final(a):
    k, x, which = a; d = load(k); im, lab, faces, gro = d; m = Mesh(k, which)
    for W, sig, z, it, g in ((130, 1.5, 1, 200, .03), (240, 1.2, .4, 160, .02), (400, 1., .15, 70, .015)): v = view(k, W, d); q = m.thin(g); e, x = nm(lambda y: loss(k, q, y, v, faces, sig), x, steps(m, z), it)
    x[6] = abs(x[6]); r, own = render(m, x, lab.shape); res = dict(x=x.tolist(), dice=dice(np.isin(lab, np.array(faces) + 2), (r == lab) & (r > 1)) if 0 else None, outline=0. if USE[k].get('bare') else dice(lab > 0, r > 0))
    A = np.isin(lab, np.array(faces) + 2); hit = (lab == r) & A; res['dice'] = round(float(2 * hit.sum() / (A.sum() + np.isin(r, np.array(faces) + 2).sum())), 3)
    ov = im.copy(); e = seams(own) if gro is not None else cv2.morphologyEx((r > 1).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((2, 2), np.uint8)) > 0
    if gro is not None:
        far = cv2.distanceTransform((~(e | (own < 0))).astype(np.uint8), cv2.DIST_L2, 5)[gro & (own >= 0)]; res['groove'] = round(float(np.median(far)) / max(lab.shape) * 100, 2); res['p90'] = round(float(np.percentile(far, 90)) / max(lab.shape) * 100, 2)
    ov[e] = (255, 0, 255); diff = np.zeros_like(im); B = r > 1; diff[A & (r == lab)] = 200; diff[A & (r != lab)] = (0, 0, 255); diff[B & ~A] = (255, 120, 0); return k, which, res, np.hstack([ov, diff])
if __name__ == '__main__':
    t0 = time.time(); os.makedirs(OUT, exist_ok=True); args = [a for a in sys.argv[1:] if a in USE] or list(USE); file = lambda k: f'{OUT}/{k}.json'; old = {k: json.load(open(file(k))) for k in args if os.path.exists(file(k))}; start = {k: np.array(old[k]['right']['x']) for k in args if k in old and '--fresh' not in sys.argv}
    known = json.load(open('fit-out/tetra/curved.json')) if os.path.exists('fit-out/tetra/curved.json') else {}
    for k in args:   # cameras of the earlier fits, in the same frame
        if k not in start and k in known: x = np.array(known[k][:9]); x[3:6] *= 640 / 480; start[k] = x
    if 'duo' in args and 'duo' not in start: x = np.array(json.load(open('fit-out/tetra/duo.json'))['cam']); x[3:6] *= 640 / 900; start['duo'] = x
    raster(np.zeros((3, 3)), np.zeros(1, np.int32), np.zeros(1, np.int32), 4, 4)
    with ProcessPoolExecutor(int(os.environ.get('WORKERS', 12))) as ex:
        got = {}
        for k, r in ex.map(search, [(k, s) for k in args if k not in start for s in range(4)]):
            if k not in got or r[0] < got[k][0]: got[k] = r
        start.update({k: r[1] for k, r in got.items()}); print('poses', round(time.time() - t0), 's', flush=True); pics = {}
        for k, which, res, pic in ex.map(final, [(k, start[k], w) for k in args for w in ('right', 'wrong')]): old.setdefault(k, {})[which] = res; pics[k, which] = pic
        for k in args: json.dump(old[k], open(file(k), 'w'), indent=1)
        for k in args: a, b = old[k]['right'], old[k]['wrong']; cv2.imwrite(f'{OUT}/{k}.png', np.hstack([pics[k, 'right'], pics[k, 'wrong']])); print(f"{k:6} {USE[k]['puzzle']:32} Dice {a['dice']:.3f} outline {a['outline']:.3f} groove {a.get('groove', '-')} | wrong {b['dice']:.3f} groove {b.get('groove', '-')}", flush=True)
    print(round(time.time() - t0), 's')
