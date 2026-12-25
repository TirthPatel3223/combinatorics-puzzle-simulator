"""Fit a stickerless puzzle to photos by its grooves: distance from every groove of the model to the nearest dark line of
the photo and back. (Sticker overlap says nothing here: a model without grooves would score 0.96.)
  python tools/tetra/lines.py tre1 tre2 tre3"""
import sys, json
import fit, flat, numpy as np, cv2
from concurrent.futures import ProcessPoolExecutor
from scipy.optimize import least_squares
from scipy.spatial import cKDTree
GEO = {}
def edges(pid, geo):
    """Sample points on the outlines of the tiles, with their face; and whether the side is an edge of the solid."""
    key = (pid, *sorted((a, round(b, 5)) for a, b in geo.items()))
    if key not in GEO:
        if len(GEO) > 40: GEO.clear()
        m = fit.Poly(pid, geo); P, F, E = [], [], []
        for (t, q), rim in zip(m.polys, m.rims):
            for i in range(len(q)):
                a, b = q[i], q[(i + 1) % len(q)]; n = max(2, int(np.linalg.norm(b - a) / .06)); u = (np.arange(n) + .5)[:, None] / n
                P.append(a + (b - a) * u); F += [t] * n; E += [rim[i]] * n
        GEO[key] = m, np.concatenate(P), np.array(F), np.array(E)
    return GEO[key]
def seen(m, P, F, c): f = fit.facing(m.n, m.d, c) > .05; return f[F]
def photo(k):
    p, img, mask = fit.load(k); L = max(img.shape); solid = (mask > 0).astype(np.uint8); inner = cv2.erode(solid, np.ones((9, 9), np.uint8))
    groove = cv2.morphologyEx(((mask == 1) & (inner > 0)).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)); n, lab, st, _ = cv2.connectedComponentsWithStats(groove, connectivity=8)
    for i in range(1, n):
        if max(st[i, 2], st[i, 3]) < 25: groove[lab == i] = 0       # specks
    thin = cv2.ximgproc.thinning(groove * 255) if hasattr(cv2, 'ximgproc') else skeleton(groove)
    rim = solid - cv2.erode(solid, np.ones((3, 3), np.uint8)); return p, img, np.argwhere(thin > 0)[:, ::-1][::2].astype(float), np.argwhere(rim > 0)[:, ::-1][::3].astype(float), np.sqrt(solid.sum())
def skeleton(a):
    out = np.zeros_like(a); k = cv2.getStructuringElement(cv2.MORPH_CROSS, (3, 3)); a = a.copy()
    while a.any(): e = cv2.erode(a, k); out |= a - cv2.dilate(e, k) & a; a = e
    return out
def residual(x, pid, geo, G, R, size, free, cap=.025):
    c = np.array([*x[:6], abs(x[6]), *x[7:9]]); g = {**geo, **dict(zip(free, x[9:]))}; m, P, F, E = edges(pid, g); ok = seen(m, P, F, c)
    if ok.sum() < 20: return np.ones(len(G) + len(R) + 1)
    q = fit.project(P[ok], c); line = np.vstack([q[~E[ok]], q[E[ok]]]); d1 = cKDTree(line).query(G)[0] / size; hull = cv2.convexHull(q.astype(np.float32))[:, 0]; h = np.concatenate([hull[i] + (hull[(i + 1) % len(hull)] - hull[i]) * np.linspace(0, 1, 60)[:, None] for i in range(len(hull))])
    d2 = cKDTree(h).query(R)[0] / size; T = photo.tree; d3 = T.query(q[~E[ok]])[0] / size; w = np.sqrt(len(G) / max(1, len(d3))); s = lambda d: np.minimum(d, cap) / cap
    return np.r_[s(d1), s(d2) * 1.2, np.sort(s(d3))[::-1][:0], np.sqrt((s(d3) ** 2).sum()) * w, (abs(x[7]) + abs(x[8])) * .3]
def start(a):
    """One way of putting the solid into the pose, one geometry: camera only."""
    k, x, geo = a; p, img, G, R, size = photo(k); photo.tree = cKDTree(G)
    for w in (.12, .05): x = least_squares(residual, x, args=(p['puzzle'], geo, G, R, size, [], w), x_scale=[.03] * 3 + [3, 3, 2, .02, .05, .05], diff_step=1e-3, max_nfev=12).x
    r = least_squares(residual, x, args=(p['puzzle'], geo, G, R, size, []), x_scale=[.03] * 3 + [3, 3, 2, .02, .05, .05], diff_step=1e-3, max_nfev=14); return k, r.cost, r.x, geo
def stats(k, x, geo, free=()):
    p, img, G, R, size = photo(k); g = {**geo, **dict(zip(free, x[9:]))}; c = np.array([*x[:6], abs(x[6]), *x[7:9]]); m, P, F, E = edges(p['puzzle'], g); ok = seen(m, P, F, c); q = fit.project(P[ok], c); qi = q[~E[ok]]
    a, b = cKDTree(q).query(G)[0] / size, cKDTree(G).query(qi)[0] / size; return dict(photo=float((a < .01).mean()), model=float((b < .01).mean()), median=float(np.median(np.r_[a, b])) * 100, g=g), img, q
def solve(a):
    k, x, geo, free = a; p, img, G, R, size = photo(k); photo.tree = cKDTree(G); x0 = np.r_[x, [geo[f] for f in free]]
    r = least_squares(residual, x0, args=(p['puzzle'], geo, G, R, size, free), x_scale=[.03] * 3 + [3, 3, 2, .02, .05, .05] + [.02] * len(free), diff_step=1e-3, max_nfev=30); return k, r.cost, r.x, geo, free
if __name__ == '__main__':
    ks = sys.argv[1:]; old = json.load(open(fit.OUT + '/fit.json')); jobs = []
    for k in ks:
        p = fit.PHOTOS[k]; m = fit.Poly(p['puzzle'], flat.DEF[p['puzzle']]); c = np.array(old[k]['cam']); M = cv2.Rodrigues(c[:3])[0]
        # The outline is the same with near and far swapped: mirror the depth, and the solid in a plane of its own.
        u = m.n[0] - m.n[1]; u /= np.linalg.norm(u); flip = np.diag([1., 1, -1]) @ M @ (np.eye(3) - 2 * np.outer(u, u)); rng = np.random.default_rng(1); T = lambda s: cv2.Rodrigues(rng.normal(size=3) * s)[0]
        if 'front' in p:   # a photo straight at one face, corner up
            _, img, G, R, _ = photo(k); a = m.n[p['front']]; f = np.stack([np.cross([0, 1, 0], a), [0, 1, 0] - a * a[1], a]); f /= np.linalg.norm(f, axis=1)[:, None]; w = np.ptp(R[:, 0]); lo, hi = R.min(0), R.max(0)
            jobs += [(k, np.r_[cv2.Rodrigues(T(.12 * (i > 0)) @ f)[0][:, 0], (lo[0] + hi[0]) / 2, lo[1] + (hi[1] - lo[1]) * .64, w / 4.9 * z, 1 / d, 0, 0], {**flat.DEF[p['puzzle']], 'cap': 1 / 3}) for i in range(10) for d, z in ((4.5, .75), (6, .85), (9, .9), (16, .95))]; continue
        jobs += [(k, np.r_[cv2.Rodrigues(T(s) @ Q @ G)[0][:, 0], c[3:6], c[6] * z, 0, 0], {**flat.DEF[p['puzzle']], 'cap': 1 / 3}) for Q in (M, flip) for G in flat.group(m.n, m.d) for s, z in ((0, 1), (.08, .5), (.08, 1), (.15, 1))]
    with ProcessPoolExecutor(12) as ex:
        best = {}
        for k, v, x, g in ex.map(start, jobs):
            if k not in best or v < best[k][0]: best[k] = (v, x, g)
        # the free fit from several first guesses, then fixed wrong values for comparison
        more = [(k, best[k][1], {**best[k][2], 'cap': c}, ['cap']) for k in ks for c in (.26, 1 / 3, .4)] + [(k, best[k][1], {**best[k][2], 'cap': c}, []) for k in ks for c in (.28, .3067, 1 / 3, .36, .39)]
        res = {}
        for k, v, x, g, free in ex.map(solve, more): res.setdefault(k, []).append((v, x, g, free))
    for k in ks:
        fr = min((r for r in res[k] if r[3]), key=lambda r: r[0]); s, img, q = stats(k, *fr[1:]); print(f"{k}: free cap {fr[1][9]:.4f}  grooves of the photo matched {s['photo']:.3f}, of the model {s['model']:.3f}, median distance {s['median']:.2f}% of the size")
        for r in res[k]:
            if not r[3]: t = stats(k, *r[1:])[0]; print(f"    cap {r[2]['cap']:.3f}: cost {r[0]:.1f} photo {t['photo']:.3f} model {t['model']:.3f}")
        for a in q: cv2.circle(img, tuple(int(v) for v in np.round(a)), 1, (255, 0, 255), -1)
        cv2.imwrite(f'{fit.OUT}/fit/{k}_lines.png', img); old[k] = {**old[k], 'cam': [*fr[1][:6].tolist(), abs(fr[1][6]), *fr[1][7:9].tolist()], 'geo': {'cap': float(fr[1][9])}, 'lines': s}
    json.dump(old, open(fit.OUT + '/fit.json', 'w'), indent=1)
