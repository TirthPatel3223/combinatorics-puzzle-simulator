"""Ray-traces a convex body cut by surfaces, and fits its camera and its measurements to a photo.

A body is an intersection of surfaces; a wall is a cut, which may exist only on given sides of other walls.
  ('plane', n, d)   n.p = d, the body on the side n.p < d
  ('ball', c, r)    inside the ball
  ('cyl', q, a, r)  inside the cylinder round the line q + s a
  ('cone', q, a, w) inside the cone with its tip at q opening along a, half angle w
A picture says for every pixel which face is hit and how far, along the face, the nearest groove or edge is."""
import numpy as np, cv2
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot

# The plastic beside the body's edges may be wider than beside the grooves, by this much (a build function sets it).
RIM = [0.0]
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)

def gdist(s, p):
    """Signed distance (negative inside) and unit normal at points p (N,3)."""
    k = s[0]
    if k == 'plane':
        n = np.asarray(s[1], float); return p @ n - s[2], np.broadcast_to(n, p.shape)
    if k == 'ball':
        v = p - np.asarray(s[1], float); l = np.linalg.norm(v, axis=1) + 1e-12; return l - s[2], v / l[:, None]
    q, a = np.asarray(s[1], float), np.asarray(s[2], float); v = p - q; h = v @ a; r = v - h[:, None] * a; l = np.linalg.norm(r, axis=1) + 1e-12; e = r / l[:, None]
    if k == 'cyl': return l - s[3], e
    c, sn = np.cos(s[3]), np.sin(s[3]); return l * c - h * sn, e * c - a * sn

def enter(s, o, d):
    """Where rays o + t d come into and leave the surface's inside."""
    k = s[0]; inf = np.inf
    if k == 'plane':
        n = np.asarray(s[1], float); dn = d @ n; h = s[2] - o @ n; t = h / np.where(abs(dn) < 1e-12, 1e-12, dn)
        return np.where(dn < 0, t, np.where(dn == 0, np.where(h > 0, -inf, inf), -inf)), np.where(dn < 0, inf, t)
    if k == 'ball':
        v = o - np.asarray(s[1], float); a = (d * d).sum(1); b = d @ v; c = v @ v - s[2] ** 2
    else:
        q, ax = np.asarray(s[1], float), np.asarray(s[2], float); v = o - q; v = v - (v @ ax) * ax; e = d - (d @ ax)[:, None] * ax
        a = (e * e).sum(1) + 1e-15; b = e @ v; c = v @ v - s[3] ** 2
    disc = b * b - a * c; r = np.sqrt(np.maximum(disc, 0))
    return np.where(disc < 0, inf, (-b - r) / a), np.where(disc < 0, -inf, (-b + r) / a)

class View:
    """A camera: rotation vector, shift (its last entry the distance) and focal length, all in the photo's pixels."""
    def __init__(self, cam, size, step=1, centre=None):
        self.R = Rot.from_rotvec(cam[:3]).as_matrix(); self.t = np.array(cam[3:6]); self.f = cam[6]
        w, h = size; x, y = np.meshgrid(np.arange(0, w, step) + (step - 1) / 2, np.arange(0, h, step) + (step - 1) / 2)
        self.shape = x.shape; self.c = centre or (w / 2, h / 2)
        d = np.stack([(x.ravel() - self.c[0]) / self.f, (y.ravel() - self.c[1]) / self.f, np.ones(x.size)], 1)
        self.o = -self.R.T @ self.t; self.d = d @ self.R
    def project(self, p):
        q = np.atleast_2d(p) @ self.R.T + self.t; return np.stack([q[:, 0] / q[:, 2] * self.f + self.c[0], q[:, 1] / q[:, 2] * self.f + self.c[1]], 1)

def shoot(view, body, walls, edges=True):
    """face (-1 = nothing), room to the nearest groove or edge, the point, the cosine to the viewer."""
    N = len(view.d); tin = np.full(N, -np.inf); tout = np.full(N, np.inf); face = np.full(N, -1)
    for i, s in enumerate(body):
        a, b = enter(s, view.o, view.d); up = a > tin; face[up] = i; tin = np.maximum(tin, a); tout = np.minimum(tout, b)
    hit = (tin < tout) & (tin > 0) & np.isfinite(tin); face[~hit] = -1
    idx = np.where(hit)[0]; p = view.o + tin[idx, None] * view.d[idx]; f = face[idx]
    n = np.zeros_like(p)
    G = [gdist(s, p) for s in body]
    for i, (g, m) in enumerate(G): n[f == i] = m[f == i]
    room = np.full(len(idx), 9.0); which = np.full(len(idx), -1)
    def near(g, m, ok, tag):
        nonlocal room, which
        r = np.where(ok, abs(g) / np.sqrt(np.maximum(1 - (n * m).sum(1) ** 2, 1e-4)), 9.0); less = r < room; which = np.where(less, tag, which); room = np.where(less, r, room)
    for i, (g, m) in enumerate(G):
        if edges: near(np.maximum(abs(g) - RIM[0], 0), m, f != i, 1000 + i)
    W = [gdist(w[0] if isinstance(w[0], tuple) else w, p) for w in walls]
    for i, w in enumerate(walls):
        ok = np.ones(len(idx), bool)
        if isinstance(w[0], tuple):
            for j, sign in w[1]: ok &= W[j][0] * sign > 0
        near(*W[i], ok, i)
    R = np.full(N, 9.0); R[idx] = room; P = np.zeros((N, 3)); P[idx] = p; K = np.full(N, -1); K[idx] = which
    C = np.zeros(N); C[idx] = -(n * view.d[idx]).sum(1) / np.linalg.norm(view.d[idx], axis=1)
    S = view.shape
    return face.reshape(S), R.reshape(S), P.reshape(S + (3,)), C.reshape(S), K.reshape(S)

def dark_image(view, body, walls, border, soft, outside=0.0, edges=True):
    """How dark each pixel is: 1 on the plastic between the stickers, 0 on stickers and beside the puzzle."""
    face, room, _, _, which = shoot(view, body, walls, edges)
    return np.where(face < 0, outside, 1 / (1 + np.exp(np.clip((room - border) / soft, -60, 60))))

def pose_from(marks, points, size, f0, start=None, centre=None):
    """The camera that puts model points on marked pixels."""
    marks = np.asarray(marks, float); points = np.asarray(points, float); best = None
    def res(c): return (View(c, size, 10 ** 6, centre).project(points) - marks).ravel() if c[6] > 0 else np.full(2 * len(marks), 1e4)
    starts = [start] if start is not None else [np.r_[Rot.random(random_state=i).as_rotvec(), 0, 0, 8, f0] for i in range(60)]
    for s in starts:
        def r2(c):
            q = points @ Rot.from_rotvec(c[:3]).as_matrix().T + c[3:6]
            return np.r_[res(c), 100 * np.minimum(q[:, 2] - .5, 0), (c[6] / f0 - 1) * 2]
        try: r = least_squares(r2, s, x_scale=np.r_[.1, .1, .1, .1, .1, 1, f0 / 5], max_nfev=80)
        except Exception: continue
        if best is None or r.cost < best.cost: best = r
        if np.sqrt(np.mean(res(best.x) ** 2)) < max(4, size[0] / 80): break
    return best.x, np.sqrt(np.mean(res(best.x) ** 2))

def fit_marks(build, x0, photos, nfev=300, prior=0.0, f_prior=0.05):
    """Fits measurements and cameras to marked points: each mark is (x, y, face, other), lying on body face `face` and on the
    wall `other` (or on the edge to body face -1-other). Photos: dict(cam, size, centre, marks). Distances are in thousandths."""
    n = len(x0); v0 = np.r_[x0, np.concatenate([p['cam'] for p in photos])]; x0 = np.asarray(x0, float)
    def res(v, split=False):
        body, walls = build(v[:n]); out = []
        for i, p in enumerate(photos):
            c = v[n + 7 * i:n + 7 * i + 7]; vw = View(c, p['size'], 10 ** 6, p.get('centre')); m = p['marks']; xy = np.array([q[:2] for q in m], float)
            d = np.stack([(xy[:, 0] - vw.c[0]) / vw.f, (xy[:, 1] - vw.c[1]) / vw.f, np.ones(len(m))], 1) @ vw.R; r = []
            for (_, _, f, w), dd in zip(m, d):
                a, b = enter(body[f], vw.o, dd[None]); t = a[0] if np.isfinite(a[0]) else b[0]; t = t if np.isfinite(t) else np.linalg.norm(vw.t)
                q = (vw.o + t * dd)[None]; s = body[-1 - w] if w < 0 else walls[w]; s = s[0] if isinstance(s[0], tuple) else s
                g, h = gdist(s, q); nf = gdist(body[f], q)[1]; r.append(1000 * g[0] / np.sqrt(max(1 - (h[0] @ nf[0]) ** 2, .02)))
            out.append(np.array(r))
        if split: return out
        return np.r_[np.concatenate(out), [1000 * f_prior * (v[n + 7 * i + 6] / p['f0'] - 1) for i, p in enumerate(photos)], prior * (v[:n] - x0)]
    xs = np.r_[np.full(n, .05), np.tile([.05, .05, .05, .1, .1, .5, 100], len(photos))]
    r = least_squares(res, v0, x_scale=xs, loss='soft_l1', f_scale=15, max_nfev=nfev)
    for i, p in enumerate(photos): p['cam'] = r.x[n + 7 * i:n + 7 * i + 7]
    return r.x[:n], res(r.x, True)

class Fit:
    """Several photos of one puzzle. `build(x)` gives (body, walls, border) from the measurements x."""
    def __init__(self, build, x0, photos, free=None):
        self.build, self.x0, self.photos = build, np.asarray(x0, float), photos  # photo: dict(dark, cam, weight?)
        self.free = np.arange(len(x0)) if free is None else np.asarray(free, int)
    def pack(self): return np.r_[self.x0[self.free], np.concatenate([p['cam'] for p in self.photos])]
    def split(self, v):
        x = self.x0.copy(); k = len(self.free); x[self.free] = v[:k]; return x, [v[k + 7 * i:k + 7 * i + 7] for i in range(len(self.photos))]
    def residual(self, v, step, blur, prior):
        x, cams = self.split(v); out = []; body, walls, border = self.build(x)
        for p, c in zip(self.photos, cams):
            h, w = p['dark'].shape; key = (step, blur)
            if key not in p.setdefault('_c', {}):
                a = cv2.resize(p['dark'].astype(np.float32), (len(range(0, w, step)), len(range(0, h, step))), interpolation=cv2.INTER_AREA)
                m = p.get('mask'); m = np.ones_like(a) if m is None else cv2.resize(m.astype(np.float32), a.shape[::-1], interpolation=cv2.INTER_AREA)
                p['_c'][key] = (cv2.GaussianBlur(a, (0, 0), blur), m)
            a, m = p['_c'][key]; vw = View(c, (w, h), step, p.get('centre')); d = dark_image(vw, body, walls, p.get('border', border), .006, p.get('outside', 0.), p.get('edges', True))
            out.append(((cv2.GaussianBlur(d.astype(np.float32), (0, 0), blur) - a) * m).ravel() / np.sqrt(a.size) * 10)
            out.append([.02 * (c[6] / p['f0'] - 1)])
        out.append((v[:len(self.free)] - self.x0[self.free]) * prior)
        return np.concatenate(out)
    def run(self, plan=((6, 3), (4, 2), (3, 1.2)), prior=0.0, verbose=True, nfev=12):
        for p in self.photos: p.setdefault('f0', p['cam'][6])
        for step, blur in plan:
            v = self.pack(); xs = np.r_[np.full(len(self.free), .02), np.tile([.02, .02, .02, .02, .02, .1, 100], len(self.photos))]
            r = least_squares(self.residual, v, args=(step, blur, prior), x_scale=xs, diff_step=None, jac=lambda v, *a: self.jac(v, xs, *a), max_nfev=nfev)
            x, cams = self.split(r.x); self.x0 = x
            for p, c in zip(self.photos, cams): p['cam'] = c
            if verbose: print(f'step {step} blur {blur} cost {r.cost:.5f}', np.round(x, 4).tolist(), flush=True)
        self.cost = r.cost; return self.x0
    def jac(self, v, xs, *a):
        J = []; r = self.residual(v, *a)
        for i in range(len(v)):
            e = np.zeros(len(v)); e[i] = xs[i] * .05; J.append((self.residual(v + e, *a) - r) / e[i])
        return np.array(J).T
    def score(self, step=2):
        """Dice of the dark lines and of the stickers for every photo."""
        body, walls, border = self.build(self.x0); out = []
        for p in self.photos:
            h, w = p['dark'].shape; vw = View(p['cam'], (w, h), step, p.get('centre')); d = dark_image(vw, body, walls, p.get('border', border), .003, p.get('outside', 0.), p.get('edges', True)) > .5; face = shoot(vw, body, walls)[0]
            a = cv2.resize(p['dark'].astype(np.float32), d.shape[::-1], interpolation=cv2.INTER_AREA) > .5; m = p.get('mask')
            ok = np.ones_like(d) if m is None else cv2.resize(m.astype(np.float32), d.shape[::-1]) > .5
            on = (face >= 0) & ok; s1, s2 = ~d & on, ~a & on
            out.append((2 * (d & a & ok).sum() / max(1, (d & ok).sum() + (a & ok).sum()), 2 * (s1 & s2).sum() / (s1.sum() + s2.sum())))
        return out
    def draw(self, path, step=1):
        body, walls, border = self.build(self.x0); rows = []
        for p in self.photos:
            im = p['image'].copy(); h, w = im.shape[:2]; vw = View(p['cam'], (w, h), step, p.get('centre')); d = dark_image(vw, body, walls, p.get('border', border), .002, p.get('outside', 0.), p.get('edges', True)); r = (255 * (1 - d)).astype(np.uint8)
            e = cv2.Canny(r, 60, 160); o = im.copy(); o[e > 0] = (0, 0, 255); rows.append(np.hstack([im, cv2.cvtColor(r, cv2.COLOR_GRAY2BGR), o]))
        W = max(r.shape[1] for r in rows); cv2.imwrite(path, np.vstack([np.pad(r, ((0, 0), (0, W - r.shape[1]), (0, 0))) for r in rows]))
