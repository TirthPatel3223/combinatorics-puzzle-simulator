"""Fit camera and cut geometry of a flat-faced puzzle to photos: no hand-picked points.
A photo becomes a mask (0 background, 1 plastic, 2 sticker); the model's stickers (one border, rounded corners) on a
solid with rounded edges are projected through an off-axis perspective camera and compared with it.
  python tools/tetra/fit.py <photo key ...>      photos and free parameters: tools/tetra/photos.json
Camera x: rotation vector, centre x y (px), scale, 1/distance, off-axis x y."""
import sys, os, json, math, itertools
os.environ.setdefault('OMP_NUM_THREADS', '1')
from concurrent.futures import ProcessPoolExecutor, as_completed
import numpy as np, cv2
from scipy.optimize import minimize
cv2.setNumThreads(1)
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import cells as C, flat
PHOTOS = json.load(open(os.path.join(HERE, 'photos.json'))); BASE = 'dev-assets/tetra10/'; OUT = 'fit-out/tetra'
RING = np.array([[np.cos(a), np.sin(a)] for a in np.arange(12) * np.pi / 6])
BALL = np.array([v / np.linalg.norm(v) for v in np.array([[x, y, z] for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1) if x or y or z], float)])

# ---------------------------------------------------------------- photos
def load(k, size=900):
    p = PHOTOS[k]; im = cv2.imread(BASE + p['file'], cv2.IMREAD_UNCHANGED)
    if 'at' in p: x0, y0, x1, y1 = [int(v * max(im.shape[:2]) / 1000) for v in p['at']]; im = im[y0:y1, x0:x1]
    if p.get('crop'): H, W = im.shape[:2]; c = p['crop']; im = im[int(c[1] * H):int(c[3] * H), int(c[0] * W):int(c[2] * W)]
    s = size / max(im.shape[:2]); im = cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)
    if im.shape[2] == 4: a = im[..., 3:] / 255.; bg = im[..., 3] < 128; img = (im[..., :3] * a + 255 * (1 - a)).astype(np.uint8)
    else: img = im; bg = None
    return p, img, mask_of(img, bg, p)
def flood(near):
    n, lab, _, _ = cv2.connectedComponentsWithStats(near.astype(np.uint8), connectivity=4)
    e = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])) - {0}; return np.isin(lab, list(e)) & near
def mask_of(img, bg, p):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(int); h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]; L = max(img.shape)
    if bg is None or not bg.any(): bg = flood(img.min(2) > p.get('white', 244))
    if 'groove' in p:   # bare coloured plastic: a tile is what lies between the dark grooves
        fg = ~flood(img.min(2) > p.get('white', 225)); k = np.ones((13, 13), np.uint8); light = cv2.cvtColor(img, cv2.COLOR_BGR2LAB)[..., 0]
        n, lab, stt, _ = cv2.connectedComponentsWithStats(fg.astype(np.uint8)); fg = lab == 1 + np.argmax(stt[1:, 4])
        dark = np.maximum(cv2.morphologyEx(img.max(2), cv2.MORPH_BLACKHAT, k), cv2.morphologyEx(light, cv2.MORPH_BLACKHAT, k)) > p['groove']
        return np.where(fg, np.where(dark, 1, 2), 0).astype(np.uint8)
    st = (s > p.get('sat', 90)) & (v > p.get('val', 60))
    if 'nothue' in p: lo, hi = p['nothue']; st &= ~((h >= lo) & (h <= hi))
    st = cv2.morphologyEx((st & ~bg).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab, stt, _ = cv2.connectedComponentsWithStats(st, connectivity=4); out = np.where(bg, 0, 1).astype(np.uint8)
    for i in range(1, n):
        if stt[i, 4] > L * L * p.get('min', 4e-4): out[lab == i] = 2
    # Prints on a sticker (logos) and glare belong to it.
    hole = ((out != 2)).astype(np.uint8); n, lab, stt, _ = cv2.connectedComponentsWithStats(hole, connectivity=4)
    for i in range(1, n):
        if stt[i, 4] < L * L * p.get('hole', 1.5e-3): out[lab == i] = 2
    n, lab, stt, _ = cv2.connectedComponentsWithStats((out > 0).astype(np.uint8))
    if n > 1: out[lab != 1 + np.argmax(stt[1:, 4])] = 0
    return out

# ---------------------------------------------------------------- the model
def inset(q, m):
    """Planar convex ccw polygon moved in by m on every side; None if nothing is left."""
    q = np.array(q); c = q.mean(0); n = sum(np.cross(q[i] - c, q[(i + 1) % len(q)] - c) for i in range(len(q))); n = n / np.linalg.norm(n)
    u = (q[1] - q[0]) / np.linalg.norm(q[1] - q[0]); w = np.cross(n, u); p = np.stack([(q - c) @ u, (q - c) @ w], 1); out = p
    for i in range(len(p)):
        a, b = p[i], p[(i + 1) % len(p)]; d = (b - a) / np.linalg.norm(b - a); nn = np.array([-d[1], d[0]]); s = (out - a) @ nn - (m if np.isscalar(m) else m[i]); r = []
        for j in range(len(out)):
            k = (j + 1) % len(out)
            if s[j] >= 0: r.append(out[j])
            if s[j] * s[k] < 0: r.append(out[j] + (out[k] - out[j]) * s[j] / (s[j] - s[k]))
        if len(r) < 3: return None
        out = np.array(r)
    return c + out[:, :1] * u + out[:, 1:] * w
class Poly:
    TEMPLATE = {}
    def __init__(self, pid, geo, direct=False):
        if pid == 'volcano' and not direct:   # every vertex moves linearly with i: build the cells once, then shift
            if pid not in Poly.TEMPLATE:
                a, b = Poly(pid, {**geo, 'i': .45}, True), Poly(pid, {**geo, 'i': .451}, True); far = np.concatenate([q for _, q in b.polys])
                Poly.TEMPLATE[pid] = a, [(far[np.linalg.norm(far[None] - q[:, None], axis=2).argmin(1)] - q) * 1000 for _, q in a.polys]
            a, step = Poly.TEMPLATE[pid]; self.edge, self.eb = a.edge, geo['eb']; self.n, self.d, self.bent, self.rims, self.memo = a.n, a.d, True, a.rims, {}
            self.polys = [(t, q + (geo['i'] - .45) * v) for (t, q), v in zip(a.polys, step)]; self.R = max(np.linalg.norm(v) for _, q in self.polys for v in q); return
        m = flat.model(pid, **geo); n = np.array([a for a, _ in m['solid']], float); l = np.linalg.norm(n, axis=1); self.n = n / l[:, None]; self.d = np.array([b for _, b in m['solid']]) / l
        self.polys = [(t, np.array(q)) for c in flat.parts(m) for t, q in c if t is not None]
        self.bent = 'union' in m
        if self.bent:   # faces no other cell covers; every one gets its own plane, coloured by direction
            cs = flat.parts(m); key = lambda q: tuple(np.round(sum(q) / len(q), 5) + 0.); seen = {}
            for c in cs:
                for _, q in c: seen[key(q)] = seen.get(key(q), 0) + 1
            self.polys = []; self.edge = []; self.eb = geo['eb']   # edge pieces: the ones with small triangles on a wall
            for c in cs:
                small_one = any(seen[key(q)] == 1 and C.area(q) < .25 for _, q in c)
                for _, q in c:
                    if seen[key(q)] == 1:
                        self.edge.append(small_one)
                        w = np.cross(q[1] - q[0], q[2] - q[1]); self.polys.append((int(np.argmax(self.n @ w / np.linalg.norm(w))), np.array(q)))
        self.R = max(np.linalg.norm(v) for _, q in self.polys for v in q); self.memo = {}
        self.rims = []
        for t, p in self.polys:   # sides that lie on an edge of the solid
            on = np.abs(p @ self.n.T - self.d) < 1e-6; on[:, t] = False; self.rims.append(np.zeros(len(p), bool) if self.bent else (on & np.roll(on, -1, 0)).any(1))
    def solid(self, r):
        p = C.box()
        for i, (n, d) in enumerate(zip(self.n, self.d)): p = C.clip(p, n, d - r, i)
        v = np.array([v for t, q in p if t is not None for v in q]); return (v[:, None] + r * BALL[None]).reshape(-1, 3)
    def shape(self, border, corner, edge, rim=None):
        rim = border if rim is None else rim; key = tuple(round(float(v), 3) for v in (border, corner, edge, rim))
        if key not in self.memo:
            st = []
            for j, ((t, p), e) in enumerate(zip(self.polys, self.rims)):
                b = np.where(e, rim, abs(self.eb) if self.bent and self.edge[j] else border); k = corner; s = inset(p, b + corner)
                if s is None: s = inset(p, b + corner * .3); k = corner * .3
                if s is None: st.append((t, np.zeros((0, 3)))); continue
                u = np.cross(self.n[t], [.3, .5, .81]); u /= np.linalg.norm(u); w = np.cross(self.n[t], u)
                c = np.stack([s @ u, s @ w], 1); c = (c[:, None] + k * RING[None]).reshape(-1, 2).astype(np.float32); h = cv2.convexHull(c)[:, 0]
                st.append((t, h[:, :1] * u + h[:, 1:] * w + self.n[t] * (self.n[t] @ p[0])))
            if len(self.memo) > 60: self.memo.clear()
            self.memo[key] = (st, None if self.bent else self.solid(edge), np.concatenate([a for _, a in st]), np.cumsum([0] + [len(a) for _, a in st]))
        return self.memo[key]
def project(P, c):
    Q = P @ cv2.Rodrigues(np.array(c[:3], float))[0].T; w = 1 / (1 - Q[:, 2] * c[6])
    return np.stack([c[3] + (Q[:, 0] + c[7] * Q[:, 2]) * c[5] * w, c[4] - (Q[:, 1] + c[8] * Q[:, 2]) * c[5] * w], 1)
def facing(n, d, c):
    M = cv2.Rodrigues(np.array(c[:3], float))[0]; N = n @ M.T; z = max(c[6], 1e-6); eye = np.array([-c[7] / z, -c[8] / z, 1 / z]); v = eye - N * d[:, None]
    return np.einsum('ij,ij->i', N, v) / np.linalg.norm(v, axis=1)
def fill(img, p, val): cv2.fillConvexPoly(img, np.round(p * 8).astype(np.int32), val, cv2.LINE_8, 3)
def render(m, c, sh, shape, label=False):
    if m.bent: return render_bent(m, c, sh, shape, label)
    st, body, pts, cut = m.shape(*sh); out = np.zeros(shape, np.uint8); f = facing(m.n, m.d, c); fill(out, cv2.convexHull(project(body, c).astype(np.float32))[:, 0], 1); p = project(pts, c)
    for i, (t, _) in enumerate(st):
        if f[t] > 0 and cut[i] < cut[i + 1]: fill(out, p[cut[i]:cut[i + 1]], 10 + t if label else 2)
    return out
def render_bent(m, c, sh, shape, label):
    """Painter's algorithm: far faces first, each as plastic and then its sticker."""
    st, _, pts, cut = m.shape(*sh); M = cv2.Rodrigues(np.array(c[:3], float))[0]; z = max(c[6], 1e-6); eye = np.array([-c[7] / z, -c[8] / z, 1 / z]) @ M
    if not hasattr(m, 'flatpts'): m.flatpts = np.concatenate([q for _, q in m.polys]); m.flatcut = np.cumsum([0] + [len(q) for _, q in m.polys]); m.mid = np.array([q.mean(0) for _, q in m.polys])
    out = np.zeros(shape, np.uint8); p, b = project(pts, c), project(m.flatpts, c); view = eye - m.mid; dist = np.linalg.norm(view, axis=1); own = {id(q): i for i, (_, q) in enumerate(m.polys)}
    face = np.array([t for t, _ in m.polys]); front = np.einsum('ij,ij->i', m.n[face], view) > 0
    for i in np.argsort(-dist):
        if not front[i]: continue
        fill(out, b[m.flatcut[i]:m.flatcut[i + 1]], 1)
        if cut[i] < cut[i + 1]: fill(out, p[cut[i]:cut[i + 1]], int(10 + face[i]) if label else 2)
    return out
def soft(m, sig): return cv2.GaussianBlur((m == 2).astype(np.float32), (0, 0), sig), cv2.GaussianBlur((m > 0).astype(np.float32), (0, 0), sig)
def dice(a, b): return 2 * np.count_nonzero(a & b) / max(1, np.count_nonzero(a) + np.count_nonzero(b))
def small(mask, W): s = min(1, W / max(mask.shape)); return s, cv2.resize(mask, None, fx=s, fy=s, interpolation=cv2.INTER_NEAREST)

def starts(m, mask, sh, n, seed):
    rng = np.random.default_rng(seed); s, mk = small(mask, 100); ys, xs = np.nonzero(mk); t = soft(mk, 1.6); out = []; cx, cy, e = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, math.sqrt(len(xs))
    for _ in range(n):
        q = rng.normal(size=4); q /= np.linalg.norm(q); a = 2 * math.acos(min(1, abs(q[0]))); v = q[1:] / np.linalg.norm(q[1:]) * a * (1 if q[0] > 0 else -1)
        c = np.array([*v, 0, 0, 1, .2 / m.R, 0, 0]); p = project(m.shape(*sh)[1] if not m.bent else np.concatenate([q for _, q in m.polys]), c); lo, hi = p.min(0), p.max(0); k = max(np.ptp(xs), np.ptp(ys)) / max(hi - lo); c[5] = k; c[3] = cx - k * (lo[0] + hi[0]) / 2; c[4] = cy - k * (lo[1] + hi[1]) / 2
        r = render(m, c, sh, mk.shape); a, b = soft(r, 1.6); out.append((float(((a - t[0]) ** 2).mean() + ((b - t[1]) ** 2).mean()), np.array([*c[:3], c[3] / s, c[4] / s, c[5] / s, *c[6:]])))
    out.sort(key=lambda x: x[0]); return [c for _, c in out[:3]]
def refine(make, x, step, mask, plan, R, flat_w=.5):
    for sig, W, it in plan:
        s, mk = small(mask, W); t = soft(mk, sig); px = lambda y: [*y[:3], y[3] * s, y[4] * s, y[5] * s, max(1e-4, abs(y[6])), y[7], y[8]]
        def f(d):
            y = x + d * step
            try: a, b = soft(render(make(y), px(y), np.abs(y[9:13]), mk.shape), sig)
            except Exception: return 9.
            return float(((a - t[0]) ** 2).mean() + flat_w * ((b - t[1]) ** 2).mean()) + .02 * (max(0, abs(y[7]) - .5) + max(0, abs(y[8]) - .5) + max(0, abs(y[6]) * R - .55))
        for _ in range(2):
            n = len(x); r = minimize(f, np.zeros(n), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([np.zeros(n), np.eye(n)]), maxiter=it, xatol=.003, fatol=1e-9, adaptive=True)); x = x + r.x * step
    return x, r.fun
def pose(a):
    """Camera from the faces alone (no cuts)."""
    k, seed = a; p, img, mask = load(k); m = Poly(p['puzzle'], {**flat.DEF[p['puzzle']], 'plain': 1}); sh = np.array([.1, .05, p.get('edge', .08), .12]); best = None
    for c in starts(m, mask, sh, 700, seed):
        x, v = refine(lambda _: m, np.array([*c, *sh]), np.array([.1, .1, .1, 6, 6, 4, .03 / m.R, .05, .05, .02, .01, .02, .02]), mask, ((2.5, 110, 250),), m.R)
        if best is None or v < best[0]: best = (v, x)
    v, x = best; x, v = refine(lambda _: m, x, np.array([.04, .04, .04, 4, 4, 3, .03 / m.R, .04, .04, .01, .01, .02, .01]), mask, ((1.6, 220, 400),), m.R); return k, v, x
def grid(a):
    """Every way to put the solid into that pose, with one geometry."""
    k, x, geo = a; p, img, mask = load(k, 300); m = Poly(p['puzzle'], geo); s = 1 / 3; t = soft(mask, 1.6); out = []; M = cv2.Rodrigues(x[:3])[0]
    for i, G in enumerate(flat.group(m.n, m.d)):
        c = np.array([*cv2.Rodrigues(M @ G)[0][:, 0], *x[3:6] * s, abs(x[6]), *x[7:9]]); q, _ = soft(render(m, c, p.get('look', [.05, .05, .08]), mask.shape), 1.6); out.append((float(((q - t[0]) ** 2).mean()), geo, np.array([*c[:3], *x[3:9], *p.get('look', [.06, .05, .08]), .02 if 'look' in p else .12])))
    out.sort(key=lambda q: q[0]); return k, out[:3]
def finish(a):
    k, geo, x = a; p, img, mask = load(k); names = p.get('free', []); memo = {}; g0 = {**geo}; R = Poly(p['puzzle'], g0).R
    def make(y):
        key = tuple(round(float(v), 4) for v in y[13:])
        if key not in memo:
            if len(memo) > 50: memo.clear()
            memo[key] = Poly(p['puzzle'], {**g0, **dict(zip(names, key))})
        return memo[key]
    st = np.array([.03, .03, .03, 3, 3, 2, .03 / R,   .04, .04, .01, .01, .02, .01] + [flat.STEP.get(q, .04) for q in names]); x = np.array([*x, *[g0[q] for q in names]])
    x, v = refine(make, x, st, mask, ((1.8, 200, 450), (1.1, 360, 400)), R); m = make(x); c = np.array([*x[:6], abs(x[6]), *x[7:9]]); r = render(m, c, np.abs(x[9:13]), mask.shape)
    res = dict(puzzle=p['puzzle'], cam=c.tolist(), look=np.abs(x[9:13]).tolist(), geo={**g0, **dict(zip(names, x[13:].tolist()))}, dice=dice(mask == 2, r == 2), outline=dice(mask > 0, r > 0), loss=v)
    lab = render(m, c, np.abs(x[9:13]) + [.05, 0, 0, .05], mask.shape, True); res['colours'] = {i: [int(q) for q in np.median(img[lab == 10 + i], 0)[::-1]] for i in range(len(m.n)) if (lab == 10 + i).sum() > 300}
    A, B = mask == 2, r == 2; ov = img.copy(); cs, _ = cv2.findContours(B.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); cv2.drawContours(ov, cs, -1, (255, 0, 255), 2); diff = np.zeros_like(img); diff[A & B] = 200; diff[A & ~B] = (0, 0, 255); diff[B & ~A] = (255, 120, 0)
    res['pic'] = np.hstack([img, ov, diff]); return k, res
if __name__ == '__main__':
    ks = sys.argv[1:] or list(PHOTOS); path = f'{OUT}/fit.json'; os.makedirs(OUT, exist_ok=True); old = json.load(open(path)) if os.path.exists(path) else {}
    warm = '--fresh' not in ks; ks = [k for k in ks if k != '--fresh']; got = {}; starts_ = []
    for k in list(ks):   # start from the last answer for this photo, if there is one
        o = old.get(k)
        if warm and o and set(o['geo']) == set(flat.DEF[PHOTOS[k]['puzzle']]): starts_.append((k, o['geo'], np.array(o['cam'] + o['look']))); ks.remove(k)
    with ProcessPoolExecutor(14) as ex:
        cams = {}; got = {}
        for k, v, x in ex.map(pose, [(k, s) for k in ks for s in range(4)]):
            if k not in cams or v < cams[k][0]: cams[k] = (v, x)
        def tries(k):
            t = PHOTOS[k].get('try', {}); names = list(t); return [{**flat.DEF[PHOTOS[k]['puzzle']], **dict(zip(names, v))} for v in itertools.product(*[np.arange(a, b, c).tolist() for a, b, c in t.values()])]
        best = {}
        for k, r in ex.map(grid, [(k, cams[k][1], g) for k in ks for g in tries(k)], chunksize=4): best.setdefault(k, []).extend(r)
        for k in ks: best[k].sort(key=lambda q: q[0]); print(k, [(round(v, 4), {a: round(b, 2) for a, b in g.items()}) for v, g, _ in best[k][:5]], flush=True)
        for k, r in ex.map(finish, starts_ + [(k, g, x) for k in ks for _, g, x in best[k][:PHOTOS[k].get('keep', 3)]]):
            if k not in got or r['loss'] < got[k]['loss']: got[k] = r
    os.makedirs(OUT + '/fit', exist_ok=True)
    for k, r in got.items():
        cv2.imwrite(f'{OUT}/fit/{k}.png', r.pop('pic'))
        old[k] = r; print(f"{k:6} Dice {r['dice']:.3f} outline {r['outline']:.3f} border {r['look'][0]:.3f} corner {r['look'][1]:.3f} edge {r['look'][2]:.3f} rim {r['look'][3]:.3f} | " + ' '.join(f'{a}={b:.4f}' for a, b in r['geo'].items()) + ' | ' + str(r['colours']))
    json.dump(old, open(path, 'w'), indent=1)
