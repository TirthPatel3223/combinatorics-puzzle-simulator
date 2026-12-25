"""Fit a camera (and optionally the cut geometry) of a Gem to one photo of a black-bodied puzzle.
The photo becomes a mask: 0 background, 1 plastic, 2 sticker. The model's sticker polygons, inset by one
margin, are projected through a perspective camera and compared with it.
Usage: python tools/octahedra/fit.py <gem> <photo> [x0 y0 x1 y1 (fractions)] [--free t,h,..] [--set t=1.8] [--dark 90]"""
import sys, math, os, json
import numpy as np, cv2
from scipy.optimize import minimize
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import proto
WORK = os.environ.get('OCTA_OUT', 'fit-out/octahedra')   # give every puzzle its own folder when several run at once

def photos():
    """photos/*.json -> name: dict(gem, file (under dev-assets/octa6/), crop=[x0, y0, x1, y1] as fractions, dark, hull, sat, use)"""
    d = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'photos'); out = {}
    for f in sorted(os.listdir(d)): out.update(json.load(open(os.path.join(d, f))))
    return out

def photo_mask(img, dark, hull=False):
    """2 sticker, 1 plastic, 0 background. A sticker is bright for its neighbourhood and either coloured
    or clearly white; thin bright lines are glare on the plastic's edges."""
    H, W = img.shape[:2]; L = max(H, W); hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV); v = hsv[..., 2].astype(int); sat = hsv[..., 1].astype(int)
    border = np.concatenate([v[0], v[-1], v[:, 0], v[:, -1]]); cut_out = np.mean(img.min(2)[np.r_[0, H - 1]] > 250) > .6 and not hull
    near = (img.min(2) > 246) if cut_out else (v > dark) & (sat < 90)
    # Flood the background in from the border, through an eroded map so it can't leak past a glossy edge.
    e = 1 if cut_out else max(3, L // 130) | 1; ker = np.ones((e, e), np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.erode(near.astype(np.uint8), ker, borderValue=1), connectivity=4)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = (cv2.dilate(np.isin(lab, list(edge)).astype(np.uint8), ker) > 0) & near
    k = max(3, int(L * .05)) | 1; loc = cv2.GaussianBlur(cv2.dilate(np.where(bg, 0, v).astype(np.uint8), np.ones((k, k), np.uint8)), (0, 0), k / 2).astype(int)
    stick = (~bg) & (v > np.maximum(38, .5 * loc)) & ((sat > 70) | (v > np.maximum(dark, .6 * loc)))
    o = max(2, round(L / 260)); stick = cv2.morphologyEx(stick.astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (o + 1, o + 1)))
    out = np.where(bg, 0, 1).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(stick, connectivity=4)
    if hull:   # busy background: the plastic is the hull of the stickers, grown by about one border
        big = np.isin(lab, [i for i in range(1, n) if st[i, 4] > L * L * 8e-4]); ys, xs = np.nonzero(big)
        out = np.zeros((H, W), np.uint8); cv2.fillConvexPoly(out, cv2.convexHull(np.stack([xs, ys], 1).astype(np.int32)), 1)
        out = cv2.dilate(out, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(L * .022) | 1,) * 2))
        for i in range(1, n):
            if st[i, 4] > L * L * 3e-4: out[(lab == i) & (out > 0)] = 2
        return out
    for i in range(1, n):
        if st[i, 4] > L * L * 2e-4: out[lab == i] = 2
    out[bg] = 0
    if not cut_out:   # shadows round the puzzle are not plastic: keep dark pixels and stickers only
        solid = ((v < dark) | (out == 2)).astype(np.uint8); solid = cv2.morphologyEx(solid, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); out[solid == 0] = np.where(out[solid == 0] == 0, 0, 1)
    n, lab, st, _ = cv2.connectedComponentsWithStats((out > 0).astype(np.uint8))
    j = 1 + np.argmax(st[1:, 4]); out[lab != j] = 0
    return out

def inset(q, m):
    """Polygon q (3D, planar, convex, ccw) moved in by m on every side; None if nothing is left. m may differ per side."""
    q = np.array(q); n = np.cross(q[1] - q[0], q[2] - q[1]); n = n / np.linalg.norm(n)
    c = q.mean(0); u = (q[1] - q[0]) / np.linalg.norm(q[1] - q[0]); w = np.cross(n, u)
    p = np.stack([(q - c) @ u, (q - c) @ w], 1); L = len(p); out = p
    for i in range(L):
        a, b = p[i], p[(i + 1) % L]; d = (b - a) / np.linalg.norm(b - a); nn = np.array([-d[1], d[0]])
        s = (out - a) @ nn - (m if np.isscalar(m) else m[i]); r = []
        for j in range(len(out)):
            k = (j + 1) % len(out)
            if s[j] >= 0: r.append(out[j])
            if s[j] * s[k] < 0: r.append(out[j] + (out[k] - out[j]) * s[j] / (s[j] - s[k]))
        if len(r) < 3: return None
        out = np.array(r)
    return c + out[:, :1] * u + out[:, 1:] * w

class Model:
    def __init__(self, gem, **kw):
        m = proto.model(gem, **kw); self.solid = m['solid']
        self.polys = [(t, np.array(q)) for c in proto.cells(m['solid'], m['turns'], m.get('local', ())) for t, q in c if t is not None]
        p = proto.box()
        for i, (n, d) in enumerate(self.solid): p = proto.clip(p, n, d, i)
        self.faces = [(t, np.array(q)) for t, q in p if t is not None]
        self.R = max(np.linalg.norm(v) for _, q in self.faces for v in q)
        self.cache = {}
    def stickers(self, m):
        k = round(m, 4)
        if k not in self.cache: self.cache[k] = [(t, s) for t, q in self.polys if (s := inset(q, k)) is not None]
        return self.cache[k]

def project(P, cam, size):
    """cam = rotation vector, centre x, centre y (px), scale (px per unit at the centre), 1/distance."""
    M = cv2.Rodrigues(np.array(cam[:3], float))[0]; Q = P @ M.T
    w = 1 / (1 - Q[:, 2] * cam[6]); return np.stack([cam[3] + Q[:, 0] * cam[5] * w, cam[4] - Q[:, 1] * cam[5] * w], 1)

def render(model, cam, shape, m, ss=8):
    out = np.zeros(shape, np.uint8); M = cv2.Rodrigues(np.array(cam[:3], float))[0]
    vis = set()
    for i, (n, d) in enumerate(model.solid):
        N = M @ n
        # front facing seen from the eye at z = 1 / cam[6]
        if N[2] / cam[6] > d if cam[6] > 1e-9 else N[2] > 0: vis.add(i)
    for t, q in model.faces:
        if t in vis: cv2.fillConvexPoly(out, np.round(project(q, cam, shape) * ss).astype(np.int32), 1, cv2.LINE_8, 3)
    for t, q in model.stickers(m):
        if t in vis: cv2.fillConvexPoly(out, np.round(project(q, cam, shape) * ss).astype(np.int32), 2, cv2.LINE_8, 3)
    return out

def dice(a, b): return 2 * np.count_nonzero(a & b) / max(1, np.count_nonzero(a) + np.count_nonzero(b))
def score(mask, r): return dice(mask == 2, r == 2), dice(mask > 0, r > 0)

def soft(mask, sig): 
    return cv2.GaussianBlur((mask == 2).astype(np.float32), (0, 0), sig), cv2.GaussianBlur((mask > 0).astype(np.float32), (0, 0), sig)

def loss(tgt, r, sig):
    a, b = soft(r, sig); return float(((a - tgt[0]) ** 2).mean() + ((b - tgt[1]) ** 2).mean())

def init(model, mask, tries=5000, seed=1):
    rng = np.random.default_rng(seed); s = 90 / max(mask.shape)
    small = cv2.resize(mask, None, fx=s, fy=s, interpolation=cv2.INTER_NEAREST); ys, xs = np.nonzero(small)
    cx, cy, ext = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, math.sqrt(len(xs) / math.pi)
    tgt = soft(small, 1.6); best = []
    ref = None
    for _ in range(tries):
        q = rng.normal(size=4); q /= np.linalg.norm(q); a = 2 * math.acos(min(1, abs(q[0]))); v = q[1:] / np.linalg.norm(q[1:]) * a * (1 if q[0] > 0 else -1)
        cam = [*v, cx, cy, ext / model.R * 1.04, .22 / model.R]; best.append((loss(tgt, render(model, cam, small.shape, .05 * model.R), 1.6), cam))
    best.sort(key=lambda x: x[0]); return [(l, [*c[:3], c[3] / s, c[4] / s, c[5] / s, c[6]]) for l, c in best[:14]]

def refine(model_of, x0, mask, steps, sigs, width=420):
    """x = 7 camera numbers, margin, then geometry."""
    x = np.array(x0, float)
    for sig, W in zip(sigs, (width / 3, width / 2, width)):
        s = min(1, W / max(mask.shape)); mk = cv2.resize(mask, None, fx=s, fy=s, interpolation=cv2.INTER_NEAREST); tgt = soft(mk, sig)
        def f(d):
            y = x + d * steps; cam = [*y[:3], y[3] * s, y[4] * s, y[5] * s, abs(y[6])]
            try: return loss(tgt, render(model_of(y[8:]), cam, mk.shape, abs(y[7])), sig)
            except Exception: return 9.
        for _ in range(2):
            n = len(x); S = np.vstack([np.zeros(n), np.eye(n)])
            r = minimize(f, np.zeros(n), method='Nelder-Mead', options=dict(initial_simplex=S, maxiter=260 * n // 4, xatol=.003, fatol=1e-8, adaptive=True)); x = x + r.x * steps
    return x, r.fun

def face_colours(model, cam, img, m):
    """Median colour (RGB) of the stickers of every face seen well enough, keyed by its plane number."""
    M = cv2.Rodrigues(np.array(cam[:3], float))[0]; out = {}
    for i, (n, d) in enumerate(model.solid):
        N = M @ (n / np.linalg.norm(n))
        if N[2] < .28: continue
        px = np.zeros(img.shape[:2], np.uint8)
        for t, q in model.stickers(m * 1.5):
            if t == i: cv2.fillConvexPoly(px, np.round(project(q, cam, None)).astype(np.int32), 1)
        if px.sum() > 60: out[i] = [int(x) for x in np.median(img[px > 0], 0)[::-1]]
    return out

def run(g, path, crop=None, free=(), fixed=None, dark=95, out=None, starts=5, verbose=True, hull=False, tries=5000):
    fixed = {**DEF.get(g, {}), **(fixed or {})}; img = cv2.imread(path)
    if crop: H, W = img.shape[:2]; img = img[int(crop[1] * H):int(crop[3] * H), int(crop[0] * W):int(crop[2] * W)]
    if max(img.shape) > 900: s = 900 / max(img.shape); img = cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    mask = photo_mask(img, dark, hull); memo = {}
    base = dict(a=proto.DEFAULT[g], s=0.); base.update(DEF.get(g, {})); base.update(fixed)
    def model_of(v):
        kw = dict(fixed); kw.update({k: round(float(a), 4) for k, a in zip(free, v)}); key = tuple(sorted(kw.items()))
        if key not in memo:
            if len(memo) > 60: memo.clear()
            memo[key] = Model(g, **kw)
        return memo[key]
    m0 = Model(g, **fixed); cands = init(m0, mask, tries)
    st = np.array([.06, .06, .06, 6, 6, 4, .02 / m0.R, .01 * m0.R] + [dict(q=4.).get(k, .04) for k in free]); res = []
    for l, c in cands[:starts]:
        x0 = [*c, .03 * m0.R]; x, v = refine(lambda _: m0, x0, mask, st[:8], (3, 2), 300); res.append((v, x))
    res.sort(key=lambda r: r[0]); x = np.concatenate([res[0][1], [base[k] for k in free]])
    x, v = refine(model_of, x, mask, st, (2.5, 1.6, 1.1), 700)
    mod = model_of(x[8:]); r = render(mod, x[:8], mask.shape, abs(x[7])); d, o = score(mask, r)
    if verbose: print(f"Gem {g} {os.path.basename(path)}: sticker Dice {d:.3f}, outline Dice {o:.3f}, margin {abs(x[7]) / m0.R:.4f} R, " + ' '.join(f'{k}={a:.4f}' for k, a in zip(free, x[8:])), flush=True)
    if out:
        os.makedirs(os.path.dirname(out), exist_ok=True); mv = np.zeros_like(img); mv[mask == 1] = 60; mv[mask == 2] = 255; rv = np.zeros_like(img); rv[r == 1] = 60; rv[r == 2] = 255
        ov = img.copy(); cs, _ = cv2.findContours((r == 2).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); cv2.drawContours(ov, cs, -1, (255, 0, 255), 1)
        cv2.imwrite(out, np.hstack([img, mv, rv, ov]))
    return dict(gem=g, colours=face_colours(mod, x[:8], img, abs(x[7])), cam=x[:8].tolist(), geo=dict(zip(free, x[8:].tolist())), dice=d, outline=o)
DEF = {g: dict(a=a) for g, a in proto.DEFAULT.items()}

if __name__ == '__main__':
    a = sys.argv[1:]; g = a.pop(0); path = a.pop(0); crop = None; free = (); fixed = {}; dark = 95; out = None
    if len(a) >= 4 and not a[0].startswith('--'): crop = [float(a.pop(0)) for _ in range(4)]
    while a:
        k = a.pop(0)
        if k == '--free': free = tuple(a.pop(0).split(','))
        if k == '--set': fixed = {p.split('=')[0]: float(p.split('=')[1]) for p in a.pop(0).split(',')}
        if k == '--dark': dark = int(a.pop(0))
        if k == '--out': out = a.pop(0)
    run(g, path, crop, free, fixed, dark, out)
