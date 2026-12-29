"""Pose and cut angles of VeryPuzzle's cube-axis balls (Stingray, CORD, Crazy Choppers), fitted to photos without a graphics card.
After tools/icosa/ball.py, which does the same for the balls with a dodecahedron's axes.

  python tools/cubeballs/ball.py fit <photo> ...            e.g. 76-1; writes fit-out/cubeballs/<photo>.json and .png
  python tools/cubeballs/ball.py flat <photo> f|c|e         the photo unrolled round the best seen axis of a kind, 10 degrees a ring

A pose is first looked for by how even the colour is inside every colour field, then camera, cut angles and groove widths
follow by least squares. The colours of the fields come out of the fit."""
import sys, os, json, time, itertools
import numpy as np, cv2
from scipy.optimize import least_squares
OUT, PHOTOS = 'fit-out/cubeballs', 'dev-assets/balls12/photos/'
unit = lambda a: np.array(a, float) / np.linalg.norm(a, axis=-1, keepdims=True)
F = np.array([[s * (k == i) for k in range(3)] for i in range(3) for s in (1, -1)], float)
C = unit(list(itertools.product((1, -1), repeat=3)))
E = unit([v for v in itertools.product((1, 0, -1), repeat=3) if sum(map(abs, v)) == 2])
K = unit([v for v in itertools.product((2, 1, -1, -2), repeat=3) if sorted(map(abs, v)) == [1, 1, 2]])
AXES = {'f': F, 'c': C, 'e': E}
# colour fields, then the cuts as the maker's cards print them
MODELS = {'76': (K, [('c', 28), ('e', 22)]), '77': (E, [('f', 37.5), ('c', 28), ('e', 22)]), '78': (C, [('f', 39), ('e', 39)]), '79': (C, [('f', 39), ('e', 39)])}
def rot(a, t): x, y, z = a; q = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + np.sin(t) * q + (1 - np.cos(t)) * q @ q
def rv(r): a = np.linalg.norm(r); return np.eye(3) if a < 1e-12 else rot(r / a, a)
def model_of(key): return MODELS[key[:2]]
def load(key):
    im = cv2.imread(PHOTOS + key + '.png', cv2.IMREAD_UNCHANGED)
    if im.shape[2] == 4: a = im[..., 3:] / 255.; im = (im[..., :3] * a + 255 * (1 - a)).astype(np.uint8)
    return im
def rays(xy, cam):
    """Points of the ball seen by the pixels, in the photo's frame. cam: cx, cy, pixels a unit, distance, tilt off the lens axis."""
    cx, cy, s, D, sa, sb = cam; d = np.stack([(xy[:, 0] - cx) / s + sa * D, -(xy[:, 1] - cy) / s + sb * D, np.full(len(xy), -D)], 1); o = np.array([-sa * D, -sb * D, D])
    dd = (d * d).sum(1); od = d @ o; disc = od * od - dd * (o @ o - 1); t = (-od - np.sqrt(np.maximum(disc, 0))) / dd
    return o + d * t[:, None], disc / dd
def edge(P, M, f): a = P @ M.T; own = a[np.arange(len(P)), f][:, None]; l = np.linalg.norm(M[:, None] - M[None], axis=2); np.fill_diagonal(l, 99); q = (own - a) / l[f]; q[np.arange(len(P)), f] = 9; return q.min(1)
def grid(im, W):
    s = W / max(im.shape[:2]); q = cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC); h, w = q.shape[:2]; yy, xx = np.mgrid[:h, :w]
    return q, q.reshape(-1, 3) / 255., (np.stack([xx.ravel(), yy.ravel()], 1) + .5) / s - .5, s
sig = lambda x: 1 / (1 + np.exp(-np.clip(x, -40, 40)))
def near(P, key, degs):
    out = np.full(len(P), 9.)
    for (k, _), t in zip(model_of(key)[1], np.radians(degs)): out = np.minimum(out, np.abs(P @ AXES[k].T - np.cos(t)).min(1) / np.sin(t))
    return out
def plain(P, key):
    """Where the picture is black (or unknown) for a reason that is no groove: the Stingray's and CORD's faces and what lies beside them."""
    f, c, e = (P @ F.T).max(1), (P @ C.T).max(1), (P @ E.T).max(1); d = lambda x, t: np.degrees(np.arccos(np.clip(x, -1, 1))) - t
    if key[:2] == '76': return (d(c, 28) > 3) & ((d(e, 22) > 3) | (edge(P, K, (P @ K.T).argmax(1)) < .1))
    if key[:2] == '77': return (d(f, 37.5) < -3) & (d(c, 28) > 3) & (np.abs(d(e, 22)) > 3) & (edge(P, E, (P @ E.T).argmax(1)) > .05)
    return np.zeros(len(P), bool)
def shade(R, cam, degs, wc, we, key, xy, soft):
    M = model_of(key)[0]; P, disc = rays(xy, cam); P = P @ R; f = (P @ M.T).argmax(1)
    g = 1 - (1 - sig((wc - near(P, key, degs)) * cam[2] / soft)) * (1 - sig((we - edge(P, M, f)) * cam[2] / soft)); return g, sig(disc * cam[2] / soft / 2), f, len(M), P, disc
def colours(g, sil, f, n, I):
    on = sil > .5; S = lambda v: np.bincount(f, v * on, n); a, b, c = S((1 - g) ** 2) + 1e-3, S(g * (1 - g)), S(g * g); b1 = np.stack([S((1 - g) * I[:, k]) for k in range(3)], 1); b2 = np.stack([S(g * I[:, k]) for k in range(3)], 1)
    cp = b2.sum(0) / max(c.sum(), 1e-6); lam = .15 * (a + c) + 1e-3; c2 = c + lam; b22 = b2 + lam[:, None] * cp; det = np.maximum(a * c2 - b * b, 1e-9)[:, None]
    return (c2[:, None] * b1 - b[:, None] * b22) / det, (a[:, None] * b22 - b[:, None] * b1) / det
def seek(key, im, seeds=2500):
    """Poses whose cuts lie on dark pixels and whose fields are even in colour."""
    M, cuts = model_of(key); q, I, xy, s = grid(im, 72); h, w = im.shape[:2]; rng = np.random.default_rng(1); best = []; degs = [d for _, d in cuts]
    D = 4.5; cam = [w / 2, h / 2, max(h, w) / 2 * np.sqrt(1 - 1 / D ** 2), D, 0, 0]
    for _ in range(seeds):
        R = np.linalg.qr(rng.normal(size=(3, 3)))[0]; R *= np.sign(np.linalg.det(R))
        g, sil, f, n, P, disc = shade(R, cam, degs, .035, .025, key, xy, 1 / s); on = (disc > .1) & ~plain(P, key); C1, C2 = colours(g, on * 1., f, n, I); r = (1 - g)[:, None] * C1[f] + g[:, None] * C2[f] - I; best.append(((r[on] ** 2).mean(), R, cam))
    best.sort(key=lambda x: x[0]); return best[:7]
def fit(key):
    im = load(key); t0 = time.time(); degs0 = np.array([d for _, d in model_of(key)[1]], float); best = None
    def run(R0, cam0, degs, w, W, soft, cuts, n):
        q, I, xy, s = grid(im, W); u = np.array([4, 4, cam0[2] * .03, cam0[3] * .3, .1, .1]); nd = len(degs); mask = np.r_[np.ones(7), np.full(2 + nd, float(cuts)), float(cuts), float(cuts)] > 0
        def split(x): cam = np.array(cam0) + x[3:9] * u; cam[3] = max(cam[3], 1.6); return R0 @ rv(x[:3] * .1).T, cam, degs + x[9:9 + nd] * 1.5, float(np.clip(w[0] * np.exp(x[9 + nd]), .014, .04)), float(np.clip(w[1] * np.exp(x[10 + nd]), .01, .04))
        def res(y):
            x = np.zeros(11 + nd); x[mask] = y; R, cam, dg, wc, we = split(x); g, sil, f, k, P, _ = shade(R, cam, dg, wc, we, key, xy, soft / s); C1, C2 = colours(g, np.where(plain(P, key), 0, sil), f, k, I); col = (1 - g)[:, None] * C1[f] + g[:, None] * C2[f]
            d = (sil[:, None] * col + (1 - sil[:, None])) - I; d[plain(P, key) & (sil > .5)] = 0; d = d / np.sqrt(1 + (d * 4) ** 2)
            return np.r_[d.ravel(), y * .02 * np.sqrt(len(I) / 1e3)]
        o = least_squares(res, np.zeros(mask.sum()), max_nfev=n, diff_step=1e-3); x = np.zeros(11 + nd); x[mask] = o.x; R, cam, dg, wc, we = split(x); return o.cost / len(I), R, cam, dg, (wc, we)
    starts = []
    for _, R, cam in seek(key, im):
        r = run(R, cam, degs0, (.024, .021), 64, 2.2, False, 9); starts.append(r)
    for r in sorted(starts, key=lambda r: r[0])[:3]:
        r = run(*r[1:4], (.024, .021), 90, 1.2, False, 12)
        if best is None or r[0] < best[0]: best = r
    for W, soft, cuts, n in ((130, 1.2, True, 14), (260, .7, True, 8)): best = run(*best[1:4], best[4], W, soft, cuts, n)
    r = dict(photo=key, R=best[1].tolist(), cam=list(map(float, best[2])), degs=best[3].tolist(), w=list(map(float, best[4])), loss=best[0]); r['dice'] = sheet(key, im, r); json.dump(r, open(f'{OUT}/{key}.json', 'w'), indent=1)
    print(key, f"loss {best[0]:.5f} dice {r['dice']:.3f} degs", np.round(r['degs'], 2), 'w', np.round(np.degrees(r['w']), 2), 'cam', np.round(r['cam'], 2), f'{time.time()-t0:.0f}s', flush=True)
def sheet(key, im, r, W=700):
    q, I, xy, s = grid(im, W); g, sil, f, n, P, disc = shade(np.array(r['R']), r['cam'], r['degs'], *r['w'], key, xy, .5 / s); C1, C2 = colours(g, np.where(plain(P, key), 0, sil), f, n, I); h, w = q.shape[:2]
    col = (1 - g)[:, None] * C1[f] + g[:, None] * C2[f]; ren = np.where(sil[:, None] > .5, col, 1).clip(0, 1); d = ((I - C2[f]) * (C1 - C2)[f]).sum(1) / (((C1 - C2) ** 2).sum(1)[f] + 1e-6)
    r['colors'] = np.round(C1 * 255)[:, ::-1].tolist(); r['seen'] = np.bincount(f, (sil > .5) * 1., n).tolist()
    ok = (sil > .5) & (disc > .25) & ~plain(P, key) & (np.linalg.norm(C1 - C2, axis=1)[f] > .15); A, B = (d > .5) & ok, (g < .5) & ok; ov = q.copy(); cs, _ = cv2.findContours(((g < .5) & (sil > .5)).reshape(h, w).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); cv2.drawContours(ov, cs, -1, (255, 0, 255), 1)
    cv2.imwrite(f'{OUT}/{key}.png', np.hstack([q, ov, (ren.reshape(h, w, 3) * 255).astype(np.uint8)])); return float(2 * (A & B).sum() / (A.sum() + B.sum()))
def flat(key, kind, span=50, W=900):
    """Polar map round an axis: equal steps are equal angles; up is the nearest axis of another kind that is highest on the photo."""
    im = load(key); r = json.load(open(f'{OUT}/{key}.json')); R, cam = np.array(r['R']), r['cam']; A = AXES[kind]; D = cam[3]; o = np.array([-cam[4] * D, -cam[5] * D, D]); a = A[(A @ (R.T @ unit(o))).argmax()]
    B = F if kind != 'f' else E; ref = max((q for q in B if .5 < q @ a < .999), key=lambda q: q @ (R.T @ np.array([0, 1., 0]))); u = unit(ref - (ref @ a) * a); v = np.cross(a, u)
    yy, xx = np.mgrid[:W, :W]; x, y = (xx - W / 2) / (W / 2) * span, -(yy - W / 2) / (W / 2) * span; t = np.radians(np.hypot(x, y)); p = np.arctan2(-x, y)
    P = (np.cos(t)[..., None] * a + np.sin(t)[..., None] * (np.cos(p)[..., None] * u + np.sin(p)[..., None] * v)) @ R.T; dv = P - o; k = -D / dv[..., 2]
    px = (dv[..., 0] * k - cam[4] * D) * cam[2] + cam[0]; py = -(dv[..., 1] * k - cam[5] * D) * cam[2] + cam[1]; vis = (P @ o) > 1.02
    out = cv2.remap(im, px.astype(np.float32), py.astype(np.float32), cv2.INTER_CUBIC, borderValue=(255, 255, 255)); out[~vis] = 255; cv2.imwrite(f'{OUT}/{key}-flat-{kind}.png', out); return a, u, v
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    if sys.argv[1] == 'fit': [fit(k) for k in sys.argv[2:]]
    if sys.argv[1] == 'flat': [print(flat(sys.argv[2], k)) for k in sys.argv[3:]]
