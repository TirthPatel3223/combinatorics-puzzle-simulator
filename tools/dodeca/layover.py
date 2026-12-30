"""Lay the app's final meshes over photos of the real puzzles.
  npx vite-node tools/dodeca/export.gen.ts <id>                 (writes fit-out/dodeca/mesh/<id>.right and .wrong)
  python tools/dodeca/layover.py <id|photo key> ...             -> fit-out/dodeca/layover/<key>.png and .json
Only the camera is fitted here, from where fit.py or seams.py left it. Shapes, cuts and borders are the app's. The right
model and one with its cuts about 8% off both get their own best camera. The photo's own picture of stickers comes from
its colours: each pixel goes to the nearest of the colours seen on each face and on the plastic. Dice compares the coloured
pixels of photo and model face by face. Stickerless puzzles have no plastic to see: for them the distance from the photo's
dark seams to the model's nearest seam counts, in % of the picture's width, as does `match`, the correlation of the model's
seams with the photo's dark lines, and Dice compares the faces' colours."""
import os, sys, json, glob, time
os.environ.setdefault('OMP_NUM_THREADS', '1')
from concurrent.futures import ProcessPoolExecutor
import numpy as np, cv2, numba
cv2.setNumThreads(1)
from scipy.optimize import minimize
from scipy.spatial.transform import Rotation
OUT = 'fit-out/dodeca/layover'; USE = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'layover.json')))
def load(path, box=None):
    im = cv2.imdecode(np.fromfile(path, np.uint8), cv2.IMREAD_UNCHANGED)
    if im.ndim == 3 and im.shape[2] == 4: a = im[..., 3:] / 255.; im = (im[..., :3] * a + 255 * (1 - a)).astype(np.uint8)
    H, W = im.shape[:2]
    if box: im = im[int(box[1] * H):int(box[3] * H), int(box[0] * W):int(box[2] * W)]
    H, W = im.shape[:2]; S = max(H, W); sq = np.full((S, S, 3), 255, np.uint8); y, x = (S - H) // 2, (S - W) // 2; sq[:] = np.median(im[:3].reshape(-1, 3), 0); sq[y:y + H, x:x + W] = im; return sq
class Mesh:
    def __init__(self, id, which):
        raw = open(f'fit-out/dodeca/mesh/{id}.{which}', 'rb').read(); n = int(np.frombuffer(raw[:4], np.uint32)[0]); self.P = np.frombuffer(raw[4:4 + 36 * n], np.float32).reshape(-1, 3).astype(float); t = np.frombuffer(raw[4 + 36 * n:], np.uint16).reshape(-1, 2).astype(np.int32); self.piece, self.lab = t[:, 0], t[:, 1]
    def thin(self, c, S, g):
        """A lighter copy for searching: corners snapped to a grid of size g, and only what faces this camera or nearly so."""
        o = object.__new__(Mesh); T = self.P.reshape(-1, 3, 3); n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
        R = Rotation.from_quat([c[1], c[2], c[3], c[0]]).as_matrix(); D = 1 / np.clip(abs(c[7]), .02, .45); eye = np.array([-c[8] * D, -c[9] * D, D]) @ R; v = eye - T.mean(1); v /= np.linalg.norm(v, axis=1, keepdims=True); up = T.mean(1); keep = ((n * v).sum(1) > -.1) & (np.linalg.norm(up, axis=1) > getattr(self, 'deep', .8)) & ((up * v).sum(1) > -.15)
        q = np.round(T[keep] / g).astype(np.int64); i = ((q[..., 0] + 2000) * 4000 + q[..., 1] + 2000) * 4000 + q[..., 2] + 2000; ok = (i[:, 0] != i[:, 1]) & (i[:, 1] != i[:, 2]) & (i[:, 0] != i[:, 2]); j = np.nonzero(keep)[0][ok]; o.P = (q[ok] * g).reshape(-1, 3); o.lab, o.piece = self.lab[j], self.piece[j]; return o
def camera(P, c, S):
    """The camera of fit.py: q(4) tx ty logscale persp sx sy, eye at 1/persp, a picture from -1 to 1."""
    R = Rotation.from_quat([c[1], c[2], c[3], c[0]]).as_matrix(); Q = P @ R.T; p = np.clip(abs(c[7]), .02, .45); D = 1 / p; e = np.array([-c[8] * D, -c[9] * D, D]); w = D / (D - Q[:, 2])
    x = e[0] + (Q[:, 0] - e[0]) * w; y = e[1] + (Q[:, 1] - e[1]) * w; s = np.exp(c[6]); return np.stack([(c[4] + s * x + 1) / 2 * S - .5, (c[5] - s * y + 1) / 2 * S - .5, w], 1)
@numba.njit(cache=True, nogil=True)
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
def seams(own):
    e = np.zeros(own.shape, bool); a = (own[:, 1:] != own[:, :-1]) & (own[:, 1:] >= 0) & (own[:, :-1] >= 0); b = (own[1:] != own[:-1]) & (own[1:] >= 0) & (own[:-1] >= 0); e[:, 1:] |= a; e[1:] |= b; return e
def colours(lab_im, r, bare):
    """Colour of the plastic and of every face seen, off the photo, where the first camera says they are."""
    out = {}; er = lambda m: cv2.erode(m.astype(np.uint8), np.ones((3, 3))) > 0
    for f in np.unique(r):
        m = r == f if f == 1 else er(r == f)
        if f == 0 or m.sum() < (150 if f == 1 else 400): continue
        px = lab_im[m]
        if f == 1: px = px[px[:, 0] <= np.percentile(px[:, 0], 40)] if not USE_LIGHT[0] else px
        out[int(f)] = np.median(px, 0)
    return out
USE_LIGHT = [False]; WORKERS = int(os.environ.get('WORKERS', 3))
def classify(lab_im, r, col):
    """Each pixel to the plastic or to the colour of the face it lies on. Lightness counts half for coloured faces (shading)."""
    near = cv2.dilate((r > 0).astype(np.uint8), np.ones((3, 3))) > 0; faces = [f for f in col if f > 1]; owner = np.zeros(r.shape, np.int32); best = np.full(r.shape, 1e9)
    for f in faces:   # which face a pixel is on: the nearest one with that number
        d = cv2.distanceTransform((r != f).astype(np.uint8), cv2.DIST_L2, 5); m = d < best; best[m] = d[m]; owner[m] = f
    out = np.zeros(r.shape, np.uint8); body = np.linalg.norm(lab_im - col[1], axis=-1) if 1 in col else np.full(r.shape, 1e9)
    for f in faces: m = near & (owner == f); d = np.linalg.norm(lab_im - col[f], axis=-1); out[m] = np.where(d < body, f, 1)[m]
    return out
G = lambda a, s: cv2.GaussianBlur(a.astype(np.float32), (0, 0), s)
def hat(L):
    h = cv2.GaussianBlur(cv2.morphologyEx(L, cv2.MORPH_CLOSE, np.ones((9, 9))) - L, (0, 0), .8); return h
def nm(f, x, st, it):
    n = len(x); r = minimize(lambda d: f(x + d * st), np.zeros(n), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([np.zeros(n), np.eye(n)]), maxiter=it, xatol=.002, fatol=1e-9, adaptive=True)); return r.fun, x + r.x * st
def turned(c, d): q = Rotation.from_rotvec(d[:3]) * Rotation.from_quat([c[1], c[2], c[3], c[0]]); x, y, z, w = q.as_quat(); return np.r_[w, x, y, z, np.array(c[4:]) + d[3:]]
def closure(gens):
    out = [Rotation.identity()]; i = 0
    while i < len(out):
        for g in gens:
            n = g * out[i]
            if all((n * o.inv()).magnitude() > 1e-3 for o in out): out.append(n)
        i += 1
    return out
_s = np.sqrt(.2); _t = np.arccos(1 / 3)
TURNS = {'dodeca': closure([Rotation.from_rotvec([0, 2 * np.pi / 5, 0]), Rotation.from_rotvec(np.array([0, _s, 2 * _s]) * 2 * np.pi / 5)])}
def run(a):
    key, which = a; u = USE[key]; USE_LIGHT[0] = u.get('light', False); m = Mesh(u['puzzle'], u.get('mesh', which) if which == 'right' else which); m.deep = u.get('deep', .8); im = load(f"dev-assets/{u.get('from', 'dodeca27')}/" + u['photo'], u.get('box')); c0 = np.array(u['cam'], float); st = np.array([.01, .01, .01, .006, .006, .006, .01, .015, .015]); t0 = time.time(); x = np.zeros(9)
    pic = lambda S: cv2.resize(im, (S, S), interpolation=cv2.INTER_AREA if S < im.shape[0] else cv2.INTER_LINEAR)
    view = lambda x, S, k=m: raster(camera(k.P, turned(c0, x), S), k.lab, k.piece, S, S)
    for S, sig, z, it in ((200, 1.6, 1.2, 90), (320, 1.2, .5, 70)):
        p = pic(S); L = cv2.cvtColor(p.astype(np.float32) / 255, cv2.COLOR_BGR2LAB); r, own = view(x, S); few = m.thin(turned(c0, x), S, 1.1 / S); col = colours(L, r, u.get('bare')); H = hat(L[..., 0]); H = np.minimum(H / max(4, np.percentile(H[r > 0], 96)), 1.5)
        def loss(x):
            r, own = view(x, S, few); lut = np.zeros((99, 3), np.float32)
            for f, k in col.items(): lut[f] = k
            pred = lut[r]
            e = np.where((r > 0)[..., None] & (pred.any(-1))[..., None], G(pred, sig) - G(L, sig), 0); v = float(np.minimum(np.linalg.norm(e, axis=-1), 40)[r > 0].mean())
            if u.get('bare'): s = G(seams(own), sig) * sig * 2.5; v -= 60 * float((s * H).sum() / np.sqrt((s * s).sum() * (H * H)[r > 0].sum() + 1))
            return v + 200 * max(0, .02 - (r > 0).mean()) + 30 * float(np.sum(np.maximum(0, np.abs(x[7:]) - .12)))
        if S == 200 and u.get('turns'):   # the puzzle looks different from its several sides: the best of all its turns
            def at(g):
                nonlocal few
                c = Rotation.from_quat([c1[1], c1[2], c1[3], c1[0]]) * g; w = c.as_quat(); k = np.r_[w[3], w[:3], c1[4:]]; q, _ = raster(camera(m.P, k, S), m.lab, m.piece, S, S); e = G(q > 1, sig) - G(sharp, sig); return float((e * e)[q > 0].mean()), k
            r0 = r > 0; near = np.stack([np.linalg.norm(L - v, axis=-1) for f, v in col.items() if f > 1], -1).min(-1); body = np.linalg.norm(L - col[1], axis=-1) if 1 in col else 0 * near + 1e3; sharp = (near < body) & r0; c1 = c0.copy(); got = sorted((at(g) for g in TURNS[u['turns']]), key=lambda t: t[0]); c0 = got[0][1]; res0 = [round(t[0], 4) for t in got[:7]]; r, own = view(x, S); few = m.thin(turned(c0, x), S, 1.1 / S); col = colours(L, r, u.get('bare'))
        if S == 200 and u.get('starts'):   # a doubtful camera: also try from views beside it
            rng = np.random.default_rng(3); x = min((nm(loss, x + rng.normal(size=9) * st * (5 if i else 0), st * 2, 90) for i in range(u['starts'])), key=lambda r: r[0])[1]
        _, x = nm(loss, x, st * z, it)
    S = 640; p = pic(S); L = cv2.cvtColor(p.astype(np.float32) / 255, cv2.COLOR_BGR2LAB); r, own = view(x, S); col = colours(L, r, u.get('bare')); q = classify(L, r, col) if not u.get('bare') else None; res = dict(cam=turned(c0, x).tolist(), **({'turns': res0} if u.get('turns') else {})); ov = p.copy(); diff = np.zeros_like(p)
    if u.get('bare'):
        faces = [f for f in col if f > 1]; d = np.stack([np.linalg.norm(L - col[f], axis=-1) for f in faces], -1); q = np.array(faces)[d.argmin(-1)] * (r > 0); H = hat(L[..., 0]); g = (H > np.percentile(H[cv2.erode((r > 0).astype(np.uint8), np.ones((9, 9))) > 0], 95)) & (cv2.erode((r > 0).astype(np.uint8), np.ones((9, 9))) > 0); e = seams(own); far = cv2.distanceTransform((~(e | (own < 0))).astype(np.uint8), cv2.DIST_L2, 5)[g]; res['seam'] = round(float(np.median(far)) / S * 100, 2); res['p90'] = round(float(np.percentile(far, 90)) / S * 100, 2); band = cv2.dilate(e.astype(np.uint8), np.ones((7, 7))) > 0; res['hit'] = round(float((g & band).sum() / max(1, g.sum())), 3); inner = cv2.erode((r > 0).astype(np.uint8), np.ones((9, 9))) > 0; s1 = G(e, 1)[inner]; h1 = np.minimum(H / (np.sqrt(G(H * H, 18)) + .8), 3)[inner]; res['match'] = round(float(np.corrcoef(s1, h1)[0, 1]), 3)
    else: e = cv2.morphologyEx((r > 1).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((2, 2), np.uint8)) > 0
    clear = [f for f in col if f > 1 and (1 not in col or np.linalg.norm(col[f] - col[1]) > 18)]   # a white sticker on white plastic cannot be told
    known = np.isin(r, clear) | ((r == 1) & np.isin(q, [1] + clear)); A = np.isin(q, clear) & known; B = (r > 1) & known; res['dice'] = round(float(2 * (A & (q == r)).sum() / max(1, A.sum() + B.sum())), 3)
    res['faces'] = {str(f): [round(float(2 * (A & (q == r) & (r == f)).sum() / max(1, (A & (q == f)).sum() + (B & (r == f)).sum())), 3), int((r == f).sum())] for f in clear}   # Dice and pixels, face by face
    ov[e] = (255, 0, 255); diff[A & (q == r)] = 200; diff[A & (q != r)] = (0, 0, 255); diff[B & ~A] = (255, 120, 0); res['s'] = round(time.time() - t0, 1); return key, which, res, np.hstack([p, ov, diff]) if which == 'right' else np.hstack([ov, diff])
if __name__ == '__main__':
    t0 = time.time(); os.makedirs(OUT, exist_ok=True); keys = [k for k in USE if any(a in (k, USE[k]['puzzle']) for a in sys.argv[1:])] ; raster(np.zeros((3, 3)), np.zeros(1, np.int32), np.zeros(1, np.int32), 4, 4); got = {}
    if '--vary' in sys.argv:   # variants written by export.gen.ts with VARY
        names = sys.argv[sys.argv.index('--vary') + 1].split(',')
        with ProcessPoolExecutor(WORKERS) as ex:
            for k, w, res, _ in ex.map(run, [(k, w) for k in keys for w in names]): print(f'{k:10} {w:12}', {a: b for a, b in res.items() if a not in ('cam', 's')}, flush=True)
        sys.exit()
    with ProcessPoolExecutor(WORKERS) as ex:
        for k, w, res, pic in ex.map(run, [(k, w) for k in keys for w in ('right', 'wrong') if os.path.exists(f"fit-out/dodeca/mesh/{USE[k]['puzzle']}.{w}")]): got.setdefault(k, {})[w] = res; cv2.imwrite(f'{OUT}/{k}{"" if w == "right" else "-wrong"}.png', pic)
    for k, r in got.items():
        json.dump(r, open(f'{OUT}/{k}.json', 'w'), indent=1); f = lambda r: ' '.join(f'{a} {r[a]}' for a in ('dice', 'seam', 'p90', 'hit', 'match') if a in r) if r else '-'
        print(f"{k:16} {USE[k]['puzzle']:32} {f(r.get('right'))} | wrong {f(r.get('wrong'))}", flush=True)
    print(round(time.time() - t0), 's')
