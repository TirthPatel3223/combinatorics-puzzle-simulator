"""Lay the app's final sticker meshes over photos of the real puzzles.
  npx vitest run -c tools/gem/vitest.config.ts export     (once, writes fit-out/gem/mesh-<n>.json)
  python tools/gem/refit.py                               (once, for the first camera)
  python tools/gem/layover.py [photo ...]                 -> fit-out/gem/layover/<photo>.png, layover.json, sheets
Only the camera is fitted here: rotation, position, scale, distance and how far off the photo's axis the
puzzle stands. Shapes, cuts and borders are the app's. The right model and one with every cut 10% further
out both get their own best camera.
Dice compares sticker pixels of the photo with sticker pixels of the model over the whole puzzle ("all")
and over faces seen at less than 60 degrees ("square"), and per family of stickers."""
import sys, os, json
from concurrent.futures import ProcessPoolExecutor
import numpy as np, cv2
from scipy.optimize import minimize
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fit
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = 'fit-out/gem/layover'
PHOTOS = json.load(open(os.path.join(HERE, 'photos.json')))
USE = ['1a', '1b', '1c', '2a', '2b', '3a', '3b', '3c', '4a', '4b', '4c', '4d', '5a', '5b', '5c', '5d', '5e', '6a', '6b', '6c', '7a', '7b', '8a', '8b', '9a', '9b', '10a', '10b']

class Mesh:
    def __init__(self, d):
        self.n = np.array([f['n'] for f in d['faces']], float); self.d = np.array([f['d'] for f in d['faces']], float)
        L = np.linalg.norm(self.n, axis=1); self.n /= L[:, None]; self.d /= L; self.keys = [f['key'] for f in d['faces']]
        body = np.array([v for p in d['pieces'] for v in p['body']]); self.R = np.linalg.norm(body, axis=1).max(); self.body = body[np.linalg.norm(body, axis=1) > .7 * self.R]
        self.st = [s for p in d['pieces'] for s in p['stickers']]
        for s in self.st:   # the outline of a sticker is the hull of its mesh
            P = np.array(s['at']); n = self.n[s['face']]; u = np.cross(n, [.3, .5, .81]); u /= np.linalg.norm(u); w = np.cross(n, u)
            h = cv2.convexHull(np.stack([P @ u, P @ w], 1).astype(np.float32), returnPoints=False)[:, 0]; s['at'] = P[h]
        self.pts = np.concatenate([s['at'] for s in self.st]); self.cut = np.cumsum([0] + [len(s['at']) for s in self.st])
def project(P, c):
    Q = P @ cv2.Rodrigues(np.array(c[:3], float))[0].T; w = 1 / (1 - Q[:, 2] * c[6])
    return np.stack([c[3] + (Q[:, 0] + c[7] * Q[:, 2]) * c[5] * w, c[4] - (Q[:, 1] + c[8] * Q[:, 2]) * c[5] * w], 1)
def facing(m, c):
    """Cosine between every face and the line of sight to its middle; <= 0: not seen."""
    M = cv2.Rodrigues(np.array(c[:3], float))[0]; N = m.n @ M.T; eye = np.array([-c[7] / c[6], -c[8] / c[6], 1 / c[6]]); v = eye - N * m.d[:, None]
    return np.einsum('ij,ij->i', N, v) / np.linalg.norm(v, axis=1)
def fill(img, p, val): cv2.fillConvexPoly(img, np.round(p * 8).astype(np.int32), val, cv2.LINE_8, 3)
def render(m, c, shape, which=None):
    out = np.zeros(shape, np.uint8); f = facing(m, c)
    if which is None: fill(out, cv2.convexHull(project(m.body, c).astype(np.float32))[:, 0], 1)
    p = project(m.pts, c)
    for i, s in enumerate(m.st):
        if f[s['face']] > 0 and (which is None or which(s, f[s['face']])): fill(out, p[m.cut[i]:m.cut[i + 1]], 2)
    return out
def face_map(m, c, shape):
    """Face number + 1 of every pixel."""
    out = np.zeros(shape, np.uint8); f = facing(m, c)
    for i in np.nonzero(f > 0)[0]:
        P = m.body[np.abs(m.body @ m.n[i] - m.d[i]) < 1e-3 * m.R]
        if len(P) > 2: fill(out, cv2.convexHull(project(P, c).astype(np.float32))[:, 0], int(i) + 1)
    return out, f

def sat_mask(img, p):
    """White plastic: stickers are the coloured pixels; its own white stickers cannot be told apart."""
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV); s = (hsv[..., 1] > p['sat']).astype(np.uint8); s = cv2.morphologyEx(s, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(s, connectivity=4); out = np.zeros(s.shape, np.uint8)
    for i in range(1, n):
        if st[i, 4] > max(s.shape) ** 2 * 3e-4: out[lab == i] = 2
    return out
def load(k):
    p = PHOTOS[k]; img = cv2.imread('dev-assets/dayan-gem/' + p['file'])
    if p.get('crop'): H, W = img.shape[:2]; c = p['crop']; img = img[int(c[1] * H):int(c[3] * H), int(c[0] * W):int(c[2] * W)]
    p['native'] = min(900, max(img.shape))   # small photos are enlarged, so that masks have sub-pixel edges
    if max(img.shape) != 900: s = 900 / max(img.shape); img = cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)
    return p, img, sat_mask(img, p) if 'sat' in p else fit.photo_mask(img, p.get('dark', 95), p.get('hull', False))

def refine(m, mask, x, skip, outline):
    R = m.R; st = np.array([.05, .05, .05, 5, 5, 3, .03 / R, .05, .05])
    for sig, W in ((2.5, 240), (1.6, 380), (1., 640)):
        s = min(1, W / max(mask.shape)); mk = cv2.resize(mask, None, fx=s, fy=s, interpolation=cv2.INTER_NEAREST); t = fit.soft(mk, sig)
        px = lambda y: [*y[:3], y[3] * s, y[4] * s, y[5] * s, max(1e-4, abs(y[6])), y[7], y[8]]
        keep = np.ones(mk.shape, np.float32)
        if len(skip): fm, _ = face_map(m, px(x), mk.shape); keep[np.isin(fm, [m.keys.index(q) + 1 for q in skip if q in m.keys])] = 0
        def f(d):
            y = x + d * st; a, b = fit.soft(render(m, px(y), mk.shape), sig)
            return float((((a - t[0]) ** 2) * keep).mean() + (((b - t[1]) ** 2).mean() if outline else 0)) + .02 * max(0, abs(y[7]) - .5) + .02 * max(0, abs(y[8]) - .5) + .02 * max(0, abs(y[6]) * R - .5)
        for _ in range(3):
            n = len(x); r = minimize(f, np.zeros(n), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([np.zeros(n), np.eye(n)]), maxiter=700, xatol=.003, fatol=1e-8, adaptive=True)); x = x + r.x * st
    return x, r.fun

def dice(a, b): return 2 * np.count_nonzero(a & b) / max(1, np.count_nonzero(a) + np.count_nonzero(b))
def job(k):
    p, img, mask = load(k); d = json.load(open(f"fit-out/gem/mesh-{p['gem']}.json")); res = {}; flat = not (p.get('hull') or 'sat' in p)
    start = json.load(open('fit-out/gem/refit.json'))[k]; start['cam'][3:6] = [v * max(img.shape) / start.get('px', p['native']) for v in start['cam'][3:6]]   # its camera, and the faces that are white on white plastic
    p['skip'] = [Mesh(d['right']).keys[i] for i in start['skipped']]
    for which in ('right', 'wrong'):
        m = Mesh(d[which])
        best = refine(m, mask, np.array(res['right']['x'] if which == 'wrong' else start['cam']), p['skip'], flat)
        x = best[0]; x[6] = abs(x[6]); r = render(m, x, mask.shape); fm, f = face_map(m, x, mask.shape)
        bad = np.isin(fm, [m.keys.index(q) + 1 for q in p.get('skip', [])]); see = np.isin(fm, np.nonzero(f > .5)[0] + 1) & ~bad; A, B = mask == 2, r == 2
        fam = {}
        if which == 'right':   # every pixel belongs to the family of the nearest sticker of its face
            lab = np.zeros(mask.shape, np.uint8); names = sorted({s['family'] for s in m.st}); pr = project(m.pts, x)
            for j, s in enumerate(m.st):
                if f[s['face']] > .5: fill(lab, pr[m.cut[j]:m.cut[j + 1]], names.index(s['family']) + 1)
            _, near = cv2.distanceTransformWithLabels((lab == 0).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
            table = np.zeros(near.max() + 1, np.uint8); table[near[lab > 0]] = lab[lab > 0]; region = table[near]
            for j, q in enumerate(names):
                z = (region == j + 1) & see
                if np.count_nonzero(B & z) > 30: fam[q] = round(dice(A & z, B & z), 3)
        res[which] = dict(x=x.tolist(), all=round(dice(A & ~bad, B & ~bad), 3), square=round(dice(A & see, B & see), 3), families=fam)
        if flat: res[which]['outline'] = round(dice(mask > 0, r > 0), 3)
        ov = img.copy(); cs, _ = cv2.findContours(np.where(bad, 0, B).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); cv2.drawContours(ov, cs, -1, (255, 0, 255), 1)
        diff = np.zeros_like(img); diff[A & B] = (200, 200, 200); diff[A & ~B] = (0, 0, 255); diff[B & ~A] = (255, 120, 0); diff[bad] = 40; res[which]['img'] = np.hstack([ov, diff])
    a, b = res['right'].pop('img'), res['wrong'].pop('img'); pic = np.hstack([img, a, b]); cv2.imwrite(f'{OUT}/{k}.png', pic); return k, res
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); ks = sys.argv[1:] or USE; path = f'{OUT}/layover.json'; out = json.load(open(path)) if os.path.exists(path) else {}
    with ProcessPoolExecutor(min(len(ks), max(2, os.cpu_count() - 2))) as ex:
        for k, r in ex.map(job, ks):
            a, b = r['right'], r['wrong']; out[k] = r
            print(f"{k:4} all {a['all']:.3f} square {a['square']:.3f} outline {a.get('outline', '-')} | wrong all {b['all']:.3f} square {b['square']:.3f} | " + ' '.join(f'{q}:{v}' for q, v in a['families'].items()), flush=True)
    json.dump(out, open(path, 'w'), indent=1)
