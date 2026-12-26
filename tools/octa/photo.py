"""Photos of the real puzzles as masks (0 background, 1 plastic, 2 sticker) and a perspective camera to
project a model onto them. Camera: rotation vector, centre x, y (px), scale (px per unit), 1 / distance,
and how far off the photo's axis the puzzle stands (x, y)."""
import json, os
import numpy as np, cv2
from scipy.optimize import minimize
HERE = os.path.dirname(os.path.abspath(__file__)); PHOTOS = json.load(open(os.path.join(HERE, 'photos.json')))
def photo_mask(img, p):
    H, W = img.shape[:2]; L = max(H, W); hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV); v = hsv[..., 2].astype(int); sat = hsv[..., 1].astype(int); hue = hsv[..., 0].astype(int); dark = p.get('dark', 95)
    cut = 'hull' not in p
    if cut:   # cut-out photo: the background is pure white and touches the border
        near = (img.min(2) > 246).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(near, connectivity=4); edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
        bg = np.isin(lab, [i for i in edge if near[lab == i].any()])
    else: bg = np.zeros((H, W), bool)
    k = max(3, int(L * .05)) | 1; loc = cv2.GaussianBlur(cv2.dilate(np.where(bg, 0, v).astype(np.uint8), np.ones((k, k), np.uint8)), (0, 0), k / 2).astype(int)
    stick = (~bg) & (v > np.maximum(p.get('floor', 38), .5 * loc)) & ((sat > 70) | (v > np.maximum(dark, .6 * loc)))
    if 'body' in p:   # coloured plastic: hue range of the body
        lo, hi, vmax = p['body']; stick = (~bg) & ~((hue >= lo) & (hue <= hi) & (sat > 90) & (v < vmax)) & (v > p.get('floor', 38))
    o = max(2, round(L / 260)); stick = cv2.morphologyEx(stick.astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (o + 1, o + 1)))
    if p.get('pale'):   # a coloured sticker at the outline may touch the white background: take that out first
        n, lab, st, _ = cv2.connectedComponentsWithStats((stick.astype(bool) & (sat <= 60)).astype(np.uint8), connectivity=4); edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}; pale = np.isin(lab, list(edge))
        stick[cv2.dilate(pale.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0] = 0; stick = cv2.morphologyEx(stick, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (o + 1, o + 1)))
    if not cut:   # drop the background: bright regions that touch the crop's border
        n, lab, st, _ = cv2.connectedComponentsWithStats(stick, connectivity=4); edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}; stick[np.isin(lab, list(edge))] = 0
    out = np.where(bg, 0, 1).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(stick, connectivity=4); good = [i for i in range(1, n) if st[i, 4] > L * L * p.get('least', 3e-4)]
    if not cut:
        ys, xs = np.nonzero(np.isin(lab, good)); out[:] = 0; cv2.fillConvexPoly(out, cv2.convexHull(np.stack([xs, ys], 1).astype(np.int32)), 1); out = cv2.dilate(out, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(L * .022) | 1,) * 2))
    out[np.isin(lab, good)] = 2
    # the maker's logo is printed on a sticker: fill holes that lie inside one
    hole = (out != 2).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(hole, connectivity=4)
    for i in range(1, n):
        if st[i, 4] < L * L * 1.5e-2 and (img[lab == i].size): out[lab == i] = 2
    # ... and logos that run off its edge: a sticker is convex
    n, lab, st, _ = cv2.connectedComponentsWithStats((out == 2).astype(np.uint8), connectivity=4)
    for i in range(1, n):
        x, y, w, h, area = st[i]; sub = lab[y:y + h, x:x + w]; c, _ = cv2.findContours((sub == i).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); full = np.zeros((h, w), np.uint8); cv2.fillConvexPoly(full, cv2.convexHull(np.concatenate(c)), 1)
        if area > .55 * full.sum() and not np.any((full > 0) & (sub > 0) & (sub != i)): out[y:y + h, x:x + w][full > 0] = 2
    if cut:
        n, lab, st, _ = cv2.connectedComponentsWithStats((out > 0).astype(np.uint8)); out[lab != 1 + np.argmax(st[1:, 4])] = 0
    return out
def load(k):
    p = dict(PHOTOS[k]); img = cv2.imread('dev-assets/octa8/' + p['file'])
    if p.get('crop'): H, W = img.shape[:2]; c = p['crop']; img = img[int(c[1] * H):int(c[3] * H), int(c[0] * W):int(c[2] * W)]
    s = 900 / max(img.shape); img = cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC); mask = photo_mask(img, p)
    if 'below' in p: mask[int(p['below'] * len(mask)):] = 3   # stand: not looked at
    for a, b, c, d in p.get('ignore', []): H, W = mask.shape; mask[int(b * H):int(d * H), int(a * W):int(c * W)] = 3
    return p, img, mask
def project(P, c):
    Q = P @ cv2.Rodrigues(np.array(c[:3], float))[0].T; w = 1 / (1 - Q[:, 2] * c[6])
    return np.stack([c[3] + (Q[:, 0] + c[7] * Q[:, 2]) * c[5] * w, c[4] - (Q[:, 1] + c[8] * Q[:, 2]) * c[5] * w], 1)
def facing(n, d, c):
    M = cv2.Rodrigues(np.array(c[:3], float))[0]; N = n @ M.T; eye = np.array([-c[7] / c[6], -c[8] / c[6], 1 / c[6]]); v = eye - N * d[:, None]
    return np.einsum('ij,ij->i', N, v) / np.linalg.norm(v, axis=1)
def fill(img, p, val): cv2.fillConvexPoly(img, np.round(p * 8).astype(np.int32), val, cv2.LINE_8, 3)
def soft(mask, sig): return cv2.GaussianBlur((mask == 2).astype(np.float32), (0, 0), sig), cv2.GaussianBlur((mask > 0).astype(np.float32), (0, 0), sig)
def dice(a, b): return 2 * np.count_nonzero(a & b) / max(1, np.count_nonzero(a) + np.count_nonzero(b))
def inset(q, m):
    """Planar convex polygon moved in by m on every side; None if nothing is left."""
    n = sum(np.cross(q[i] - q[0], q[i + 1] - q[0]) for i in range(1, len(q) - 1)); n = n / np.linalg.norm(n); c = q.mean(0); u = q[1] - q[0]; u = u / np.linalg.norm(u); w = np.cross(n, u)
    p = np.stack([(q - c) @ u, (q - c) @ w], 1); out = p
    for i in range(len(p)):
        a, b = p[i], p[(i + 1) % len(p)]; l = np.linalg.norm(b - a)
        if l < 1e-9: continue
        d = (b - a) / l; s = (out - a) @ np.array([-d[1], d[0]]) - m; r = []
        for j in range(len(out)):
            k = (j + 1) % len(out)
            if s[j] >= 0: r.append(out[j])
            if s[j] * s[k] < 0: r.append(out[j] + (out[k] - out[j]) * s[j] / (s[j] - s[k]))
        if len(r) < 3: return None
        out = np.array(r)
    return c + out[:, :1] * u + out[:, 1:] * w
RING = np.array([[np.cos(a), np.sin(a)] for a in np.arange(12) * np.pi / 6])
class Shape:
    """Anything to lay over a photo: convex body points, and flat convex stickers with a face number."""
    def __init__(self, planes, body, st):
        n = np.array([p[0] for p in planes], float); l = np.linalg.norm(n, axis=1); self.n = n / l[:, None]; self.d = np.array([p[1] for p in planes]) / l; self.body = np.array(body); self.R = np.linalg.norm(self.body, axis=1).max(); self.st = st
        self.pts = np.concatenate([s[2] for s in st]); self.cut = np.cumsum([0] + [len(s[2]) for s in st])
def render(m, c, shape, which=None):
    if hasattr(m, 'draw'): return m.draw(c, shape, which)
    out = np.zeros(shape, np.uint8); f = facing(m.n, m.d, c)
    if which is None: fill(out, cv2.convexHull(project(m.body, c).astype(np.float32))[:, 0], 1)
    p = project(m.pts, c)
    for i, s in enumerate(m.st):
        if f[s[0]] > 0 and (which is None or which(s, f[s[0]])): fill(out, p[m.cut[i]:m.cut[i + 1]], 2)
    return out
def face_map(m, c, shape):
    if hasattr(m, 'draw'): return m.draw(c, shape, None, True), facing(m.n, m.d, c)
    out = np.zeros(shape, np.uint8); f = facing(m.n, m.d, c)
    for i in np.nonzero(f > 0)[0]:
        P = m.body[np.abs(m.body @ m.n[i] - m.d[i]) < 1e-3 * m.R]
        if len(P) > 2: fill(out, cv2.convexHull(project(P, c).astype(np.float32))[:, 0], int(i) + 1)
    return out, f
def guess(m, mask, tries=9000, seed=1, outline=True, keep=10, near=None):
    """near: view in degrees (x, then y, then roll) to look round, for photos where the blind search ends in a wrong pose."""
    rod = lambda v: cv2.Rodrigues(np.array(v, float))[0]; N = near and rod([0, 0, np.radians(near[2])]) @ rod([np.radians(near[0]), 0, 0]) @ rod([0, np.radians(near[1]), 0])
    rng = np.random.default_rng(seed); s = 90 / max(mask.shape); mk = cv2.resize(mask, None, fx=s, fy=s, interpolation=cv2.INTER_NEAREST); ok = (mk != 3).astype(np.float32); ys, xs = np.nonzero((mk == 1) | (mk == 2)); tgt = soft(np.where(mk == 3, 0, mk), 1.6); out = []
    cx, cy, e = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, max(np.ptp(xs), np.ptp(ys)) / 2
    for _ in range(tries):
        q = rng.normal(size=4); q /= np.linalg.norm(q); a = 2 * np.arccos(min(1, abs(q[0]))); v = q[1:] / np.linalg.norm(q[1:]) * a * (1 if q[0] > 0 else -1)
        if near: v = cv2.Rodrigues(rod(rng.normal(size=3) * .1) @ N)[0][:, 0]
        c = np.array([*v, cx + rng.normal() * 2, cy + rng.normal() * 2, e / m.R * rng.uniform(.95, 1.15), .2 * rng.uniform(.4, 2) / m.R, 0, 0]); r = render(m, c, mk.shape); a, b = soft(r, 1.6)
        out.append((float((((a - tgt[0]) ** 2) * ok).mean() + outline * (((b - tgt[1]) ** 2) * ok).mean()), np.array([*c[:3], c[3] / s, c[4] / s, c[5] / s, *c[6:]])))
    out.sort(key=lambda x: x[0]); return [c for _, c in out[:keep]]
def refine(make, x, step, mask, outline=.5, levels=((2.5, 240), (1.6, 380), (1., 640)), rounds=2, skip=()):
    """x: nine camera numbers, then the numbers that make(x[9:]) turns into a Shape."""
    x = np.array(x, float)
    for sig, W in levels:
        s = min(1, W / max(mask.shape)); mk = cv2.resize(mask, None, fx=s, fy=s, interpolation=cv2.INTER_NEAREST); ok = (mk != 3).astype(np.float32); t = soft(np.where(mk == 3, 0, mk), sig); px = lambda y: [*y[:3], y[3] * s, y[4] * s, y[5] * s, max(1e-4, abs(y[6])), y[7], y[8]]
        m0 = make(x[9:]); fm, f = face_map(m0, px(x), mk.shape); low = [i + 1 for i in range(len(f)) if 0 < f[i] < .3 or i in skip]; ok[np.isin(fm, low)] = 0; R = m0.R
        def fun(d):
            y = x + d * step
            try: a, b = soft(render(make(y[9:]), px(y), mk.shape), sig)
            except Exception: return 9.
            return float((((a - t[0]) ** 2) * ok).mean() + outline * (((b - t[1]) ** 2) * ok).mean()) + .02 * max(0, abs(y[7]) - .5) + .02 * max(0, abs(y[8]) - .5) + .02 * max(0, abs(y[6]) * R - .5)
        for _ in range(rounds):
            n = len(x); r = minimize(fun, np.zeros(n), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([np.zeros(n), np.eye(n)]), maxiter=700, xatol=.003, fatol=1e-9, adaptive=True)); x = x + r.x * step
    x[6] = max(1e-4, abs(x[6])); return x, r.fun
def sheet(img, mask, r, extra=()):
    A, B = mask == 2, r == 2; ov = img.copy(); cs, _ = cv2.findContours(B.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); cv2.drawContours(ov, cs, -1, (255, 0, 255), 1)
    diff = np.zeros_like(img); diff[A & B] = 200; diff[A & ~B] = (0, 0, 255); diff[B & ~A & (mask != 3)] = (255, 120, 0); diff[mask == 3] = 40; return np.hstack([img, ov, diff, *extra])
