"""Pose and cut angles of VeryPuzzle's balls (Rhombic Tuttminx and its relatives), fitted to photos without a graphics card.

  python tools/icosa/ball.py fit <photo> ...      e.g. vp63-0; writes fit-out/rhombic/<photo>.json and .png
  python tools/icosa/ball.py flat <photo> v|f|e   the photo unrolled round the best seen axis of a kind

A ball's cuts are circles round its axes and its colours meet in great circles. A pose is first looked for by how even the
colour is inside every colour field, then camera, cut angles and groove widths follow by least squares; the colours of
every field come out of the fit, so none is set by hand."""
import sys, os, json, time
import numpy as np, cv2
from scipy.optimize import least_squares
from scipy.spatial import ConvexHull
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from geom import V, F, E, rot, unit
OUT = 'fit-out/rhombic'; PHOTOS = 'dev-assets/rhombic/photos/'
def hull(pts):
    q = np.unique(np.round(ConvexHull(pts).equations, 6), axis=0); return q[:, :3] / -q[:, 3:]
FIELDS = {'kis': hull(np.concatenate([V, E])), 'id': hull(E), 'dod': V, 'foot': np.concatenate([F, V / 1.02653])}
#        fields, cuts (axes, degrees) as the maker's cards print them
MODELS = {'63': ('kis', [(V, 23), (E, 24)]), '65': ('kis', [(V, 23), (E, 24)]), '71': ('id', [(V, 23), (E, 24)]), '85': ('id', [(V, 15), (E, 25.5)]),
          '75': ('id', [(V, 19), (V, 24), (E, 23), (E, 27)]), '89': ('dod', [(V, 27.5), (F, 27)]), '61': ('foot', [(V, 24), (V, 28.5), (F, 28), (F, 32)])}
TIPS = [0., 0., 0., 0.]      # the football's cones: how far out their tips are
J = np.degrees(np.arctan(2))
def carried(name):
    """The extra cuts: a neighbour's cut taken along by a turn, and the caps it is only made inside of. (centre, which cut, caps [(axis, which)])."""
    out = []
    if name in ('65', '85'):
        seen = {}
        for e in E:
            for s in (1, -1):
                for A, k in ((E, 1), (V, 0)) if name == '65' else ((E, 1),):
                    for n in A:
                        if .7 < n @ e < .99: seen.setdefault((k, *np.round(rot(e, np.radians(s * J)) @ n, 4)), []).append(e)
        for q, es in seen.items():
            c = np.array(q[1:]); A = E if q[0] else V
            if (A @ c).max() < .9999: out += [(c, q[0], [(a, 1), (b, 1)]) for i, a in enumerate(es) for b in es[:i] if a @ b > .8]
    if name == '89': out = [(rot(f, np.pi / 3) @ v, 0, [(f, 1)]) for f in F for v in V if v @ f > .7]
    return out
_C = {}
def extra(key):
    k = key[2:].split('-')[0]
    if k not in _C: _C[k] = carried(k)
    return _C[k]
def model_of(key): return MODELS[key[2:].split('-')[0]]
def load(key):
    f = PHOTOS + key + '.png'; im = cv2.imread(f, cv2.IMREAD_UNCHANGED)
    if im.shape[2] == 4: a = im[..., 3:] / 255.; im = (im[..., :3] * a + 255 * (1 - a)).astype(np.uint8)
    return im
def rv(r):
    a = np.linalg.norm(r)
    if a < 1e-12: return np.eye(3)
    x, y, z = r / a; K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def rays(xy, cam):
    """Points of the ball seen by the pixels (NaN beside it) in the photo's frame. cam: cx, cy, pixels a unit, distance, tilt off the lens axis."""
    cx, cy, s, D, sa, sb = cam; d = np.stack([(xy[:, 0] - cx) / s + sa * D, -(xy[:, 1] - cy) / s + sb * D, np.full(len(xy), -D)], 1); o = np.array([-sa * D, -sb * D, D])
    dd = (d * d).sum(1); od = d @ o; disc = od * od - dd * (o @ o - 1); t = (-od - np.sqrt(np.maximum(disc, 0))) / dd
    return o + d * t[:, None], disc / dd, dd ** .5, d
def solid_rays(xy, cam, R):
    """The same for the football: flat faces instead of the ball. Points in the body's frame, how far the ray runs through it, the face."""
    M = FIELDS['foot'] @ R.T; cx, cy, s, D, sa, sb = cam; d = np.stack([(xy[:, 0] - cx) / s + sa * D, -(xy[:, 1] - cy) / s + sb * D, np.full(len(xy), -D)], 1); o = np.array([-sa * D, -sb * D, D])
    nd = d @ M.T; nd = np.where(np.abs(nd) < 1e-9, 1e-9, nd); t = (1 - M @ o) / nd; a = np.where(nd < 0, t, -9e9); f = a.argmax(1); t0 = a[np.arange(len(a)), f]; t1 = np.where(nd > 0, t, 9e9).min(1)
    return (o + d * t0[:, None]) @ R, (t1 - t0) * np.linalg.norm(d, axis=1), f
def ang(P, A): return np.arccos(np.clip(P @ A.T, -1, 1))
def field(P, M): return (P @ M.T).argmax(1)
NEAR = {}
def edge(P, M, f):
    """Distance to the nearest border of a colour field: only fields that touch can be nearest."""
    if id(M) not in NEAR:
        l = np.linalg.norm(M[:, None] - M[None], axis=2); np.fill_diagonal(l, 99); k = np.argsort(l, 1)[:, :13 if len(M) > 40 else 11]; NEAR[id(M)] = (k, np.take_along_axis(l, k, 1))
    k, l = NEAR[id(M)]; a = P @ M.T; own = a[np.arange(len(P)), f][:, None]; return ((own - np.take_along_axis(a, k[f], 1)) / l[f]).min(1)
def grid(im, W):
    s = W / max(im.shape[:2]); q = cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC); h, w = q.shape[:2]; yy, xx = np.mgrid[:h, :w]
    return q, q.reshape(-1, 3) / 255., (np.stack([xx.ravel(), yy.ravel()], 1) + .5) / s - .5, s
def seek(key, im, seeds=2600):
    """The pose whose colour fields are the most even."""
    M = FIELDS[model_of(key)[0]]; q, I, xy, s = grid(im, 64); h, w = im.shape[:2]; rng = np.random.default_rng(1); best = []
    for D in (3.2, 5.5):
        k = np.sqrt(1 - 1 / D ** 2) / (1.08 if model_of(key)[0] == 'foot' else 1); cam = [w / 2, h / 2, max(h, w) / 2 * k, D, 0, 0]; P, disc, _, _ = rays(xy, cam); ok = (disc > .12); P, J = P[ok], I[ok]; tot = ((J - J.mean(0)) ** 2).sum()
        for _ in range(seeds):
            g = unit(rng.normal(size=4)); a, b, c, d = g; R = np.array([[1-2*(c*c+d*d), 2*(b*c-d*a), 2*(b*d+c*a)], [2*(b*c+d*a), 1-2*(b*b+d*d), 2*(c*d-b*a)], [2*(b*d-c*a), 2*(c*d+b*a), 1-2*(b*b+c*c)]])
            f = field(P @ R, M); n = np.bincount(f, minlength=len(M)); m = np.stack([np.bincount(f, J[:, k], len(M)) for k in range(3)], 1) / np.maximum(n, 1)[:, None]
            best.append((((J - m[f]) ** 2).sum() / tot, R, cam))
    best.sort(key=lambda x: x[0]); return best[:8]
def shade(R, cam, degs, wc, we, key, xy, soft):
    fields, cuts = model_of(key); M = FIELDS[fields]; sig = lambda x: 1 / (1 + np.exp(-np.clip(x, -40, 40)))
    if fields == 'foot':
        P, run, f = solid_rays(xy, cam, R); n = unit(M)[f]; near = np.full(len(P), 9.); r2 = (P * P).sum(1)[:, None]; pn = (P * n).sum(1)[:, None]
        for (A, _), w, tip in zip(cuts, np.radians(degs), TIPS):
            a = P @ A.T; rho = np.sqrt(np.maximum(r2 - a * a, 1e-9)); an = n @ A.T; gn = (pn - a * an) / rho * np.cos(w) - an * np.sin(w)
            near = np.minimum(near, (np.abs(rho * np.cos(w) - (a - tip) * np.sin(w)) / np.sqrt(np.maximum(1 - gn * gn, 1e-3))).min(1))
        return 1 - (1 - sig((wc - near) * cam[2] / soft)) * (1 - sig((we - edge(P, M, f)) * cam[2] / soft)), sig(run * cam[2] / soft / 2), f, len(M)
    P, disc, dist, d = rays(xy, cam); P = P @ R; f = field(P, M)
    near = np.full(len(P), 9.)
    cos, sin = np.cos(np.radians(degs)), np.sin(np.radians(degs)); ring = key.startswith('vp71')
    for i, (A, _) in enumerate(cuts):
        x = np.abs(P @ A.T - cos[i]).min(1) / sin[i]
        if ring and i == 1: x = np.where((P @ V.T).max(1) > cos[0], 9, x)      # its pentagons are cut in six, see `ring`
        near = np.minimum(near, x)
    see = R.T @ np.array([0, 0, 1.])
    for c, i, caps in extra(key):
        if c @ see < .1: continue
        x = np.abs(P @ c - cos[i]) / sin[i]; m = x < .1
        for a, j in caps: m[m] = P[m] @ a > cos[j]
        near[m] = np.minimum(near[m], x[m])
    g = 1 - (1 - sig((wc - near) * cam[2] / soft)) * (1 - sig((we - edge(P, M, f)) * cam[2] / soft)); return g, sig(disc * cam[2] / soft / 2), f, len(M)
def colours(g, sil, f, K, I):
    on = sil > .5; S = lambda v: np.bincount(f, v * on, K); a, b, c = S((1 - g) ** 2) + 1e-3, S(g * (1 - g)), S(g * g); b1 = np.stack([S((1 - g) * I[:, k]) for k in range(3)], 1); b2 = np.stack([S(g * I[:, k]) for k in range(3)], 1)
    cp = b2.sum(0) / max(c.sum(), 1e-6); lam = .15 * (a + c) + 1e-3; c2 = c + lam; b22 = b2 + lam[:, None] * cp; det = np.maximum(a * c2 - b * b, 1e-9)[:, None]
    return (c2[:, None] * b1 - b[:, None] * b22) / det, (a[:, None] * b22 - b[:, None] * b1) / det
def fit(key, free=True):
    im = load(key); t0 = time.time(); starts = seek(key, im); degs0 = np.array([d for _, d in model_of(key)[1]], float); best = None
    def run(R0, cam0, degs, w, W, soft, cuts, n):
        q, I, xy, s = grid(im, W); u = np.array([4, 4, cam0[2] * .03, cam0[3] * .3, .1, .1]); nd = len(degs)
        def split(x): return R0 @ rv(x[:3] * .1).T, np.array(cam0) + x[3:9] * u, degs + x[9:9 + nd] * 1.5, float(np.clip(w[0] * np.exp(x[9 + nd]), .012, .024)), float(np.clip(w[1] * np.exp(x[10 + nd]), .008, .022))
        mask = np.r_[np.ones(9), np.full(nd, float(cuts)), 1., 1.] > 0
        def res(y):
            x = np.zeros(11 + nd); x[mask] = y; R, cam, dg, wc, we = split(x); cam[3] = max(cam[3], 1.6); g, sil, f, K = shade(R, cam, dg, wc, we, key, xy, soft / s); C1, C2 = colours(g, sil, f, K, I); col = (1 - g)[:, None] * C1[f] + g[:, None] * C2[f]
            return np.r_[((sil[:, None] * col + (1 - sil[:, None])) - I).ravel(), y * .02 * np.sqrt(len(I) / 1e3)]
        o = least_squares(res, np.zeros(mask.sum()), method='trf', max_nfev=n, diff_step=1e-3); x = np.zeros(11 + nd); x[mask] = o.x; R, cam, dg, wc, we = split(x); return o.cost / len(I), R, cam, dg, (wc, we)
    for sc, R, cam in starts[:4]:
        r = run(R, cam, degs0, (.022, .018), 90, 1.2, False, 14)
        if best is None or r[0] < best[0]: best = r
    for W, soft, cuts, n in ((180, 1., False, 12), (280, .7, free, 9)): best = run(*best[1:4], (.019, .015), W, soft, cuts, n)
    r = dict(photo=key, R=best[1].tolist(), cam=list(map(float, best[2])), degs=best[3].tolist(), w=list(map(float, best[4])), loss=best[0]); r['dice'] = sheet(key, im, r); json.dump(r, open(f'{OUT}/{key}.json', 'w'), indent=1)
    print(key, f"loss {best[0]:.5f} dice {r['dice']:.3f} degs", np.round(r['degs'], 2), 'w', np.round(np.degrees(r['w']), 2), 'cam', np.round(r['cam'], 2), f'{time.time()-t0:.0f}s', flush=True)
def sheet(key, im, r, W=900):
    q, I, xy, s = grid(im, W); g, sil, f, K = shade(np.array(r['R']), r['cam'], r['degs'], *r['w'], key, xy, .5 / s); C1, C2 = colours(g, sil, f, K, I); h, w = q.shape[:2]
    col = (1 - g)[:, None] * C1[f] + g[:, None] * C2[f]; ren = np.where(sil[:, None] > .5, col, 1).clip(0, 1); d = ((I - C2[f]) * (C1 - C2)[f]).sum(1) / (((C1 - C2) ** 2).sum(1)[f] + 1e-6); P, disc, _, _ = rays(xy, r['cam'])
    ok = (sil > .5) & ((disc > .25) if key[:4] != 'vp61' else True) & (np.linalg.norm(C1 - C2, axis=1)[f] > .25); A, B = (d > .5) & ok, (g < .5) & ok; ov = q.copy(); cs, _ = cv2.findContours(((g < .5) & (sil > .5)).reshape(h, w).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); cv2.drawContours(ov, cs, -1, (255, 0, 255), 1)
    cv2.imwrite(f'{OUT}/{key}.png', np.hstack([q, ov, (ren.reshape(h, w, 3) * 255).astype(np.uint8)])); return float(2 * (A & B).sum() / (A.sum() + B.sum()))
def flat(key, kind, span=46, W=900):
    """Polar map round an axis: equal steps are equal angles."""
    im = load(key); r = json.load(open(f'{OUT}/{key}.json')); R, cam = np.array(r['R']), r['cam']; A = {'v': V, 'f': F, 'e': E}[kind]; o = unit(np.array([-cam[4] * cam[3], -cam[5] * cam[3], cam[3]])); a = A[(A @ (R.T @ o)).argmax()]
    ref = max((q for q in (V if kind != 'v' else E) if .5 < q @ a < .999), key=lambda q: q @ (R.T @ np.array([0, 1., 0]))); u = unit(ref - (ref @ a) * a); v = np.cross(a, u)
    yy, xx = np.mgrid[:W, :W]; x, y = (xx - W / 2) / (W / 2) * span, -(yy - W / 2) / (W / 2) * span; t = np.radians(np.hypot(x, y)); p = np.arctan2(-x, y)   # up is the reference
    P = (np.cos(t)[..., None] * a + np.sin(t)[..., None] * (np.cos(p)[..., None] * u + np.sin(p)[..., None] * v)) @ R.T; D = cam[3]; ob = np.array([-cam[4] * D, -cam[5] * D, D]); dv = P - ob; k = -D / dv[..., 2]
    px = (dv[..., 0] * k - cam[4] * D) * cam[2] + cam[0]; py = -(dv[..., 1] * k - cam[5] * D) * cam[2] + cam[1]; vis = (P @ ob) > 1.02
    out = cv2.remap(im, px.astype(np.float32), py.astype(np.float32), cv2.INTER_CUBIC, borderValue=(255, 255, 255)); out[~vis] = 255; cv2.imwrite(f'{OUT}/{key}-flat-{kind}.png', out); return a, u, v
def ring(key):
    """#71: how the six cuts inside each pentagon part seen well are turned, in degrees from the nearest edge axis, by the plastic along them."""
    im = load(key); q, I, xy, s = grid(im, 900); r = json.load(open(f'{OUT}/{key}.json')); R = np.array(r['R']); P, disc, _, _ = rays(xy, r['cam']); P = P @ R; dark = I.max(1)
    for v in sorted(V, key=lambda v: -(v @ R.T[:, 2]))[:3]:
        on = (P @ v > np.cos(np.radians(r['degs'][0] - 1.5))) & (disc > .1); e = max(E, key=lambda e: e @ v + 1e-3 * e[0]); score = []
        for t in np.arange(0, 60, .5):
            A = np.array([rot(v, np.radians(t + 60 * k)) @ e for k in range(6)]); x = np.abs(P[on] @ A.T - np.cos(np.radians(r['degs'][1]))).min(1) / np.sin(np.radians(r['degs'][1])); score.append(dark[on][x < .012].mean())
        t = np.argmin(score) * .5; print(key, 'turned', t, '= off a multiple of 12 by', round((t + 6) % 12 - 6, 1), 'plastic', round(min(score), 3), 'against', round(np.median(score), 3))
if __name__ == '__main__':
    if 'TIPS' in os.environ: TIPS[:] = map(float, os.environ['TIPS'].split(','))
    os.makedirs(OUT, exist_ok=True)
    if sys.argv[1] == 'fit': [fit(k) for k in sys.argv[2:]]
    elif sys.argv[1] == 'start':     # the pose and the photo on white, for layover.py
        from scipy.spatial.transform import Rotation; os.makedirs(OUT + '/plain', exist_ok=True); os.makedirs('fit-out/icosa', exist_ok=True)
        for k in sys.argv[2:]:
            cv2.imwrite(f'{OUT}/plain/{k}.png', load(k)); r = json.load(open(f'{OUT}/{k}.json')); json.dump([*Rotation.from_matrix(r['R']).as_rotvec(), *r['cam']], open(f'fit-out/icosa/start-{k}.json', 'w'))
    elif sys.argv[1] == 'ring': [ring(k) for k in sys.argv[2:]]
    else: flat(sys.argv[2], sys.argv[3])
