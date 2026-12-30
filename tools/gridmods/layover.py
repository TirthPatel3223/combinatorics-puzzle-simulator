"""Lay the app's final meshes over photos of the real puzzles.
  npx vite-node tools/gridmods/export.gen.ts <id>                          the mesh as in the app
  npx vite-node tools/gridmods/export.gen.ts <id> wrong '{"shift": 0.08}'  the same with every cut in the wrong place
  python tools/gridmods/layover.py <id|photo key> ... [--vary a,b,...] [--save]
Only the camera is fitted here, from the one in layover.json (found by the tools that measured the puzzles, or from marked
corners): shapes, cuts and borders are the app's. The right and the wrong model each get their own best camera. What is
sticker in the photo comes from its colours alone: every pixel near a face goes to the nearest of that face's colour, the
plastic's and the background's. Dice compares those pixels with the model's stickers, face by face; it counts pixels outside
the model too. Stickerless puzzles are compared by the colours of their faces, and `seam` says how far (in % of the picture)
the photo's dark lines are from the model's grooves. --vary compares other meshes written by export.gen.ts under those names.
Photos marked "free" are stricter: every pixel near the puzzle goes to the nearest of all the colours, whatever face it is on.
"inks" is the same for stickered puzzles: the plastic is one of the colours.
"near" (pixels) leaves out colours that are nowhere so near in the model: grey in the light is white in the shade.
Photos marked "plain" show a pattern: there Dice compares the outlines alone ("vivid": the puzzle is what is colourful, not its shadow).
"clean": colours are read only outside the "blank" parts, where something else covers the puzzle.
Photos marked "ringed" have grooves inside their pieces: there the camera follows the colours alone, not dark lines.
Photos marked "mono" show other colours than the model: there only sticker or plastic counts, and "hide" leaves out a printed square frame.
--save writes the cameras back to layover.json,
--quick only touches the camera up, --raw leaves it as it is. Pictures and numbers go to fit-out/gridmods/layover/<id>/."""
import os, sys, json, time
os.environ.setdefault('OMP_NUM_THREADS', '1')
from concurrent.futures import ProcessPoolExecutor
import numpy as np, cv2, numba
cv2.setNumThreads(1)
from scipy.optimize import minimize
from scipy.spatial.transform import Rotation as Rn
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from render import Mesh
from views import raw
RAW = '--raw' in sys.argv
USE = json.load(open(HERE + '/layover.json'))
@numba.njit(cache=True, nogil=True)
def raster(p, keep, H, W):
    own = np.full((H, W), -1, np.int32); z = np.full((H, W), -1e9)
    for t in keep:
        x0, y0, z0 = p[3 * t]; x1, y1, z1 = p[3 * t + 1]; x2, y2, z2 = p[3 * t + 2]; a = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if a >= -1e-9: continue
        for y in range(max(0, int(np.ceil(min(y0, y1, y2)))), min(H - 1, int(np.floor(max(y0, y1, y2)))) + 1):
            for x in range(max(0, int(np.ceil(min(x0, x1, x2)))), min(W - 1, int(np.floor(max(x0, x1, x2)))) + 1):
                u = ((x - x0) * (y2 - y0) - (x2 - x0) * (y - y0)) / a; v = ((x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)) / a
                if u < -1e-9 or v < -1e-9 or u + v > 1 + 1e-9: continue
                d = z0 + u * (z1 - z0) + v * (z2 - z0)
                if d > z[y, x]: z[y, x] = d; own[y, x] = t
    return own
G = lambda a, s: cv2.GaussianBlur(a.astype(np.float32), (0, 0), s)
er = lambda m, k=3: cv2.erode(m.astype(np.uint8), np.ones((k, k))) > 0
di = lambda m, k=3: cv2.dilate(m.astype(np.uint8), np.ones((k, k))) > 0
class View:
    """A mesh seen by the camera of fit.py: turn, shift, distance, log of the focal length; the longer side of the box is 2."""
    def __init__(s, m, frame, shape): s.m = m; s.P = m.P - m.info['middle']; s.shape = shape; s.lab = np.where(m.lab > 1, 2 + m.face * 32 + m.lab - 2, np.maximum(m.lab, 1)); s.keep = np.arange(len(m.lab)); T = s.P.reshape(-1, 3, 3); s.n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); s.n /= np.linalg.norm(s.n, axis=1, keepdims=True) + 1e-12; s.c = T.mean(1)
    def frames(s, c, S, d):
        """The outlines in the picture of a square frame printed on the sides of a cube, outer and inner, of the sides seen."""
        h, w = s.shape; R = Rn.from_rotvec(c[:3]).as_matrix(); a = np.radians(d['lean']); out = []
        for r, u in (((1,0,0),(0,0,-1)), ((1,0,0),(0,0,1)), ((1,0,0),(0,1,0)), ((-1,0,0),(0,1,0)), ((0,0,-1),(0,1,0)), ((0,0,1),(0,1,0))):
            r, u = np.array(r, float), np.array(u, float); n = np.cross(r, u); eye = -np.array([c[3], c[4], -c[5]]) @ R
            if (eye - n) @ n <= 0: continue
            for k in (d['outer'], d['inner']):
                P = np.array([n + k * ((x * np.cos(a) - y * np.sin(a)) * r + (x * np.sin(a) + y * np.cos(a)) * u) for x, y in ((1, 1), (-1, 1), (-1, -1), (1, -1))]); q = P @ R.T + [c[3], c[4], -c[5]]; f = np.exp(c[6]) / -q[:, 2]; out.append(np.stack([(q[:, 0] * f + w / max(h, w)) * S / 2 - .5, (h / max(h, w) - q[:, 1] * f) * S / 2 - .5], 1))
        return out
    def aim(s, c):
        """Keeps the triangles that this camera, or one near it, sees."""
        s.Q, s.L, s.O = s.P, s.lab, s.m.piece; seen = np.zeros(len(s.lab), bool); rng = np.random.default_rng(1); R = Rn.from_rotvec(c[:3]).as_matrix(); eye = -np.array([c[3], c[4], -c[5]]) @ R; v = eye - s.c; v /= np.linalg.norm(v, axis=1, keepdims=True); s.keep = np.nonzero((s.n * v).sum(1) > -.12)[0]
        for i in range(7): t = s.ids(near(c, rng.normal(size=7) * [.02, .02, .02, .01, .01, .03, .01] * (i > 0)), 700); seen[t[t >= 0]] = True
        k = np.nonzero(seen)[0]; s.Q = s.P.reshape(-1, 3, 3)[k].reshape(-1, 3); s.L, s.O = s.lab[k], s.m.piece[k]; s.keep = np.arange(len(k))
    def ids(s, c, S):
        h, w = s.shape; k = S / max(h, w); H, W = round(h * k), round(w * k); q = s.Q @ Rn.from_rotvec(c[:3]).as_matrix().T + [c[3], c[4], -c[5]]; f = np.exp(c[6]) / np.maximum(-q[:, 2], .1); p = np.stack([(q[:, 0] * f + w / max(h, w)) * S / 2 - .5, (h / max(h, w) - q[:, 1] * f) * S / 2 - .5, -1 / q[:, 2]], 1); return raster(p, s.keep, H, W)
    def see(s, c, S): t = s.ids(c, S); return np.where(t < 0, 0, s.L[t]), np.where(t < 0, -1, s.O[t])
def seams(own, H=None):
    e = np.zeros(own.shape, bool); a = (own[:, 1:] != own[:, :-1]) & (own[:, 1:] >= 0) & (own[:, :-1] >= 0); b = (own[1:] != own[:-1]) & (own[1:] >= 0) & (own[:-1] >= 0); e[:, 1:] |= a; e[1:] |= b; return e
def colours(L, r, light=False):
    out = {}
    for f in np.unique(r):
        m = r == f if f == 1 else er(r == f)
        if f == 0 or (f == 1 and light is None) or m.sum() < (60 if f == 1 else 40): continue
        px = L[m]
        if f == 1: q = np.percentile(px[:, 0], 60 if light else 40); px = px[px[:, 0] >= q] if light else px[px[:, 0] <= q]
        out[int(f)] = np.median(px, 0)
    return out
def back(L): b = np.concatenate([L[:3].reshape(-1, 3), L[-3:].reshape(-1, 3), L[:, :3].reshape(-1, 3), L[:, -3:].reshape(-1, 3)]); return np.median(b, 0)
def classify(L, r, col, bg, bare):
    near = di(r > 0, 9); owner = np.zeros(r.shape, np.int32); best = np.full(r.shape, 1e9)
    for f in col:
        if f < 2: continue
        d = cv2.distanceTransform((r != f).astype(np.uint8), cv2.DIST_L2, 5); m = d < best; best[m] = d[m]; owner[m] = f
    out = np.zeros(r.shape, np.int32); w = np.array([.6, 1, 1]); dist = lambda k: np.linalg.norm((L - k) * w, axis=-1); black = dist(col[1]) if 1 in col else np.full(r.shape, 1e9); d0 = np.where(r > 0, 1e9, dist(bg))
    for f in col:
        if f < 2: continue
        m = near & (owner == f); d = dist(col[f]); out[m] = np.where((d < black) & (d < d0), f, np.where(black < d0, 1, 0))[m]
    return out
def classify_free(L, r, col, bg, least=2, reach=None):
    fs = [f for f in col if f >= least]; w = np.array([.6, 1, 1]); D = np.stack([np.linalg.norm((L - k) * w, axis=-1) for k in [bg] + [col[f] for f in fs]], -1); lone = r > 0
    if reach:
        for i, f in enumerate(fs):
            if f > 1: D[..., i + 1][cv2.distanceTransform((r != f).astype(np.uint8), cv2.DIST_L2, 5) > reach] = 1e9
    # A side as white as the background: the background is only what lies outside.
    pale = min((np.linalg.norm(col[f] - bg) for f in fs if f > 1), default=99) < 14
    if pale: D[..., 0][lone] = 1e9
    return np.where(di(r > 0, 25), np.array([0] + fs)[D.argmin(-1)], 0)
paint_of = lambda a: np.where(a > 1, (a - 2) % 32 + 2, a)
def nm(f, x, st, it): n = len(x); r = minimize(lambda d: f(x + d * st), np.zeros(n), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([np.zeros(n), np.eye(n)]), maxiter=it, xatol=.002, fatol=1e-9, adaptive=True)); return r.fun, x + r.x * st
def near(c, d): return np.r_[(Rn.from_rotvec(d[:3]) * Rn.from_rotvec(c[:3])).as_rotvec(), c[3] + d[3], c[4] + d[4], c[5] * np.exp(d[5]), c[6] + d[5] + d[6]]
def hat(l): return cv2.GaussianBlur(cv2.morphologyEx(l, cv2.MORPH_CLOSE, np.ones((9, 9))) - l, (0, 0), .8)
def pose(m, t):
    """Turns the layer below a height by some degrees, for a photo that shows it so: [height, degrees]."""
    if not t: return
    T = m.P.reshape(-1, 3, 3); y = np.bincount(m.piece, T[..., 1].mean(1), 1000) / np.maximum(1, np.bincount(m.piece, minlength=1000)); k = y[m.piece] < t[0]; T[k] = T[k] @ Rn.from_rotvec([0, np.radians(t[1]), 0]).as_matrix().T; m.P = T.reshape(-1, 3)
def file_of(u, which):
    # "mesh": "bare" for photos without the stickers: bare.bin and barewrong.bin were exported with '{"look.paint":true,"look.gap":0.007}'; "pattern" with the moves of the pattern played.
    return which if 'mesh' not in u or which not in ('right', 'wrong') else u['mesh'] + ('wrong' if which == 'wrong' else '')
def run(a):
    key, which, quick = a; u = USE[key]; m = Mesh(u['puzzle'], file_of(u, which)); im, box = raw(u.get('photo', key)); 
    if u.get('box'): b = u['box']; o = u.get('of', [0, 0]); im = im[b[1]:b[3], b[0]:b[2]]
    bare = m.info['paint']; light = None if bare else u.get('light', False); t0 = time.time(); pose(m, u.get('turned')); v = View(m, u.get('frame', ''), im.shape[:2]); c = np.array(u['cam'], float); st = np.array([.012, .012, .012, .01, .01, .05, .012]); mask = np.ones(im.shape[:2], np.uint8)
    for q in u.get('blank', []): cv2.fillPoly(mask, [np.array(q, np.int32)], 0)
    mono = u.get('mono')
    if mono: v.lab = np.minimum(v.lab, 2); im = cv2.cvtColor(np.minimum(im.max(2).astype(float) * u.get('gain', 1.35), 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)
    pic = lambda S: cv2.resize(im, None, fx=S / max(im.shape[:2]), fy=S / max(im.shape[:2]), interpolation=cv2.INTER_AREA if S < max(im.shape[:2]) else cv2.INTER_LINEAR)
    plain = u.get('plain'); solid = lambda L: np.linalg.norm(L[..., 1:], axis=-1) > 22 if u.get('vivid') else (np.linalg.norm(L - np.median(L[:4].reshape(-1, 3), 0), axis=-1) > 13)
    def scene(S):
        p = pic(S); L = cv2.cvtColor(p.astype(np.float32) / 255, cv2.COLOR_BGR2LAB); r, own = v.see(c, S); h, w = L.shape[:2]; hh, ww = min(h, r.shape[0]), min(w, r.shape[1]); ok = cv2.resize(mask, (w, h), interpolation=cv2.INTER_NEAREST)
        for i, q in enumerate(v.frames(c, S, u['hide']) if u.get('hide') else []):
            if i % 2 == 0: ring = np.zeros((h, w), np.uint8)
            cv2.fillPoly(ring, [q.round().astype(np.int32)], 1 - i % 2)
            if i % 2: ok[ring > 0] = 0
        return p[:hh, :ww], L[:hh, :ww], ok[:hh, :ww] > 0
    if u.get('starts') and not quick:   # a doubtful camera: also from views beside it
        v.aim(c); p, L, ok = scene(160); hh, ww = ok.shape; bg = np.array(back(L)); far = (np.linalg.norm(L - np.median(L[:3].reshape(-1, 3), 0), axis=-1) > 14).astype(np.float32); sil = lambda d: float(((G(v.see(near(c, d), 160)[0][:hh, :ww] > 0, 1.5) - G(far, 1.5)) ** 2)[ok].mean()); rng = np.random.default_rng(0); v.keep = np.arange(len(v.lab)); v.Q, v.L, v.O = v.P, v.lab, v.m.piece
        c = near(c, min((nm(sil, rng.normal(size=7) * [.12, .12, .12, .05, .05, .3, .05] * (i > 0), st * 3, 60) for i in range(u['starts'])), key=lambda t: t[0])[1])
    for S, sig, z, it in () if RAW else (((300, 1.3, .7, 60),) if quick else ((160, 2, 2.0, 120), (300, 1.3, .7, 110))):
        for _ in range(2 if S == 160 else 1):
            v.aim(c); p, L, ok = scene(S); hh, ww = ok.shape; r, own = v.see(c, S); r = r[:hh, :ww]; col = colours(L, np.where(ok, r, 0) if u.get('clean') else r, light); bg = np.array(back(L)); GL = G(L, sig); H = hat(L[..., 0]); H = np.minimum(H / max(4, np.percentile(H[r > 0], 96)), 1.5) if bare else None; zone = di(r > 0, 31) & ok
            lut = np.zeros((9000, 3), np.float32); lut[:] = np.median(np.array([k for f, k in col.items() if f > 1]), 0); lut[0] = bg
            for f, k in col.items(): lut[f] = k
            FG = G(solid(L), sig)
            def loss(d):
                r, own = v.see(near(c, d), S); r, own = r[:hh, :ww], own[:hh, :ww]
                if u.get('ringed'): q = classify_free(L, r, colours(L, r), bg); return 100 - 200 * ((r > 1) & (paint_of(q) == paint_of(r))).sum() / ((q > 1).sum() + (r > 1).sum())
                e = 60 * np.abs(G(r > 0, sig) - FG) if plain else np.minimum(np.linalg.norm(G(lut[r], sig) - GL, axis=-1), 45); x = float(e[zone].mean())
                if bare: s = G(seams(own), sig) * sig * 2.5; x -= 45 * float((s * H)[ok].sum() / np.sqrt((s * s).sum() * (H * H)[(r > 0) & ok].sum() + 1))
                return x + 20 * max(0, abs(d[5]) - .5)
            fun, d = nm(loss, np.zeros(7), st * z, it); c = near(c, d)
    S = 640; v.aim(c); p, L, ok = scene(S); hh, ww = ok.shape; r, own = v.see(c, S); r, own = r[:hh, :ww], own[:hh, :ww]; col = colours(L, np.where(ok, r, 0) if u.get('clean') else r, light); bg = back(L); q = classify_free(L, r, col, bg, 1, u.get('near')) if u.get('inks') else classify_free(L, r, col, bg) if u.get('free') else classify(L, r, col, bg, bare); res = dict(cam=[round(float(x), 5) for x in c], loss=0 if RAW else round(fun, 3)); e = cv2.morphologyEx((r > 1).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((2, 2), np.uint8)) > 0
    if bare: e = (seams(own) | e) & (r > 0); H = hat(L[..., 0]); inner = er(r > 0, 9) & ok; g = (H > np.percentile(H[inner], 95)) & inner; far = cv2.distanceTransform((~(seams(own) | (own < 0))).astype(np.uint8), cv2.DIST_L2, 5)[g]; res['seam'] = round(float(np.median(far)) / S * 100, 2)
    # "dark": black stickers on light plastic (with "mono"): a sticker is what is darker than this lightness, for the right model and the wrong one alike.
    if u.get('dark'): q = np.where(L[..., 0] < u['dark'], 2, 1) * ok; col = {1: np.array([100., 0, 0]), 2: np.array([0., 0, 0])}
    if plain:
        A = solid(L) & ok; A = cv2.morphologyEx(A.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9))) > 0; q = A.astype(np.int32) * 2; r = (r > 0) * 2; col = {2: bg}
    clear = [f for f in col if f > 1 and (1 not in col or np.linalg.norm(col[f] - col[1]) > 14)]; A = np.isin(q, clear) & ok; B = np.isin(r, clear) & ok; same = A & B & (paint_of(q) == paint_of(r)); res['dice'] = round(float(2 * same.sum() / max(1, A.sum() + B.sum())), 3); res['faces'] = len(clear); ov = p.copy(); ov[e] = (255, 0, 255); ov[~ok] //= 2; diff = np.zeros_like(p); diff[same] = 200; diff[A & ~B] = (0, 0, 255); diff[B & ~A] = (255, 120, 0); diff[A & B & (q != r)] = (0, 200, 255); res['s'] = round(time.time() - t0, 1); return key, which, res, np.hstack([p, ov, diff]) if which != 'wrong' else np.hstack([ov, diff])
if __name__ == '__main__':
    args = sys.argv[1:]; save = '--save' in args; names = args[args.index('--vary') + 1].split(',') if '--vary' in args else ['right', 'wrong']; keys = [k for k in USE if any(a in (k, USE[k]['puzzle'], 'all') for a in args)]; raster(np.zeros((3, 3)), np.zeros(1, np.int64), 4, 4); quick = '--quick' in args; jobs = [(k, w, quick) for k in keys for w in names if os.path.exists(f"fit-out/gridmods/mesh/{USE[k]['puzzle']}.{file_of(USE[k], w)}.bin")]; got = {}
    with ProcessPoolExecutor(int(os.environ.get('JOBS', 4))) as ex:
        for k, w, res, pic in ex.map(run, jobs):
            id = USE[k]['puzzle']; os.makedirs(f'fit-out/gridmods/layover/{id}', exist_ok=True); cv2.imwrite(f'fit-out/gridmods/layover/{id}/{k}.{w}.png', pic); got.setdefault(k, {})[w] = res; print(f"{k:9} {id:26} {w:8}", ' '.join(f'{a} {res[a]}' for a in ('dice', 'seam', 'loss', 'faces', 's') if a in res), flush=True)
    for k, r in got.items():
        if '--vary' not in args: json.dump(r, open(f"fit-out/gridmods/layover/{USE[k]['puzzle']}/{k}.json", 'w'), indent=1)
        if save and 'right' in r: USE[k]['cam'] = r['right']['cam']
    if save: open(HERE + '/layover.json', 'w').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in USE.items()) + '\n}\n')
