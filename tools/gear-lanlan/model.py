"""
One mechanism, seven shells. Every visible part is a cone from the centre over an outline on the sphere of directions; the
shell is an intersection of planes (or of large balls, for the curved faces of the Tetra Pyramid). A sticker is what an
outline leaves on one face, moved inwards by the black rim and rounded.
"""
import itertools, os, sys
import numpy as np, cv2
from shapely.geometry import Polygon
from shapely.geometry.polygon import orient
from shapely import affinity
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'gear-ball'))
from sketch import outline  # noqa: E402

S2, S3, S6 = 2 ** .5, 3 ** .5, 6 ** .5
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)
# charts: rows ex, ey, n; a chart point (x, y) is the direction x ex + y ey + n
EDGE = np.array([[0, 1 / S2, -1 / S2], [-1, 0, 0], [0, 1 / S2, 1 / S2]])   # edge UF: x toward the centre U, y toward the corner UFL
CORNER = np.array([[0, -1 / S2, 1 / S2], [2 / S6, -1 / S6, -1 / S6], [1 / S3] * 3])  # corner UFR: y toward R, away from the edge UF
CORNER = np.array([[0, 1 / S2, -1 / S2], [-2 / S6, 1 / S6, 1 / S6], [1 / S3] * 3])   # y toward the edge UF
FACE = np.eye(3)
for c in (EDGE, CORNER, FACE):
    assert abs(np.linalg.det(c) - 1) < 1e-9

G = []
for p in itertools.permutations(range(3)):
    for s in itertools.product((1, -1), repeat=3):
        m = np.zeros((3, 3)); m[range(3), p] = s
        if np.linalg.det(m) > 0: G.append(m)

# body outlines (black plastic edge, not the sticker): lengths are tangents of the angle from the part's axis
OUTLINES = dict(
    gear=dict(tipR=.292, tipA=.20, tr=.045, rootR=.21, rootA=.29, rr=.012, tb=.05),
    corner=dict(tx=.054, ty=.386, tr=.04, bx=.066, by=.263, br=.012, cx=.24, cy=.255, cr=.012, dx=.262, dy=.362, dr=.035, ex=.345, ey=.355, er=.035, v=.415, vr=.012, sb=.02),
    block=dict(h=.229, r=.03, b=.01),
    base=dict(ax=.295, ay=.225, ar=.02, bx=.60, by=.235, br=.05, cx=.60, cy=.105, cr=.05, dx=.41, dy=.055, dr=.012, ab=.25),
)
SHAPES = dict(
    octa=dict(d=1.0), rhom=dict(d=1.0), hexa=dict(d=1.0, c=1.13), tetd=dict(d=1.0, c=.866), pris=dict(d=1.0, c=1.09), dipy=dict(d=1.0, tilt=60.0), tetr=dict(d=1.0, c=1.09, kf=.25, qf=.005, ks=.1, kw=.05, qs=.002),
)
# d: distance of the main faces; the rim is a length in the same unit, so each shell has its own rim
RIM = dict(octa=.03, rhom=.03, hexa=.03, tetd=.03, pris=.03, dipy=.03, tetr=.03)
ROUND = .012


def sketch_gear(k):
    P, b = [], []
    at = lambda R, t: (R * np.cos(t), R * np.sin(t))
    for i in range(6):
        a = i * np.pi / 3
        P += [(*at(k['rootR'], a - k['rootA']), k['rr']), (*at(k['tipR'], a - k['tipA']), k['tr']), (*at(k['tipR'], a + k['tipA']), k['tr']), (*at(k['rootR'], a + k['rootA']), k['rr'])]
        b += [0, k['tb'], 0, np.tan((np.pi / 3 - 2 * k['rootA']) / 4)]
    return P, b


def sketch_corner(k):
    half = [(k['tx'], k['ty'], k['tr']), (k['bx'], k['by'], k['br']), (k['cx'], k['cy'], k['cr']), (k['dx'], k['dy'], k['dr']), (k['ex'], k['ey'], k['er'])]
    third = [(k['v'] * np.cos(np.pi / 6), k['v'] * np.sin(np.pi / 6), k['vr'])] + half[::-1] + [(-x, y, r) for x, y, r in half]
    P, b = [], []
    for s in range(3):
        a = 2 * np.pi / 3 * s; c, d = np.cos(a), np.sin(a)
        P += [(c * x - d * y, d * x + c * y, r) for x, y, r in third]; b += [0, 0, 0, k['sb'], 0, 0, 0, k['sb'], 0, 0, 0]
    return P, b


def sketch_block(k):
    h, r, b = k['h'], k['r'], k['b']
    return [(h, -h, r), (h, h, r), (-h, h, r), (-h, -h, r)], [b] * 4


def sketch_base(k):
    up = [(k['dx'], k['dy'], k['dr']), (k['cx'], k['cy'], k['cr']), (k['bx'], k['by'], k['br']), (k['ax'], k['ay'], k['ar'])]
    return [(x, -y, r) for x, y, r in up[::-1]] + up, [0] * 7 + [-k['ab']]


def protos(K):
    o = lambda s: outline(*s, n_edge=6, n_arc=5)
    base = o(sketch_base(K['base']))
    return [('gear', EDGE, o(sketch_gear(K['gear']))), ('corner', CORNER, o(sketch_corner(K['corner']))), ('block', FACE, o(sketch_block(K['block']))),
            ('base', EDGE, base), ('base', EDGE, -base)]


def _places():
    out = {}
    for kind, home in (('gear', (0, 1, 1)), ('corner', (1, 1, 1)), ('block', (0, 0, 1)), ('base', (0, 1, 1))):
        seen, L = set(), []
        for m in G:
            v = tuple(np.round(m @ home).astype(int))
            if v not in seen: seen.add(v); L.append((v, m))
        out[kind] = L
    return out


PLACES = _places()


TIPS = {(1, 0, 0): (1, 1, 1), (0, 1, 0): (1, 1, 1), (0, 0, 1): (1, 1, 1), (-1, 0, 0): (-1, 1, -1), (0, -1, 0): (-1, -1, 1), (0, 0, -1): (-1, 1, -1)}   # a tip of the Tetra Pyramid on every strip


class Shell:
    """Faces as (axis n, distance d, ball radius R or None): points with n.p <= d, or inside the ball of radius R that touches there."""

    def __init__(self, name, k):
        d = k['d']; self.e = k.get('e', .03); self.rnd = k.get('rnd', .012); self.name = name; F = []
        oct8 = [unit(v) for v in itertools.product((1, -1), repeat=3)]
        ax6 = [s * e for e in np.eye(3) for s in (1, -1)]
        ed12 = [unit(v) for v in itertools.product((1, 0, -1), repeat=3) if np.count_nonzero(v) == 2]
        if name == 'octa': F = [(n, d, None) for n in oct8]
        elif name == 'rhom': F = [(n, d, None) for n in ed12]
        elif name == 'hexa': F = [(n, d, None) for n in oct8] + [(n, d * k['c'], None) for n in ax6]
        elif name == 'tetd': F = [(n, d, None) for n in oct8] + [(n, d * k['c'], None) for n in ax6]
        elif name == 'pris':
            a = unit([1, 1, 1]); F = [(n, d, None) for n in ed12 if abs(n @ a) < 1e-9] + [(s * a, d * k['c'], None) for s in (1, -1)]
        elif name == 'dipy':
            a = unit([1, 1, 1]); t = np.radians(k['tilt'])
            for n in ax6 + oct8:
                if abs(abs(n @ a) - 1) < 1e-9: continue
                s = np.sign(n @ a); F.append((s * a * np.cos(t) + unit(n - (n @ a) * a) * np.sin(t), d, None))
        elif name == 'tetr':
            F = [(n, d, 1) for n in oct8 if np.prod(n) < 0] + [(n, d * k['c'], 1) for n in ax6]; self.k = k
        self.L = np.array([unit(np.array(TIPS[tuple(np.round(n).astype(int))]) * (n == 0)) for n in ax6]) if name == 'tetr' else None
        self.F = F; self.N = np.array([f[0] for f in F]); self.D = np.array([f[1] for f in F])
        self.R = np.array([f[2] if f[2] else 0 for f in F]); self.flat = not self.R.any()
        self.charts, self._reg = [], {}
        for n in self.N:
            ex = unit(np.cross([0.123, 1, 0.321], n)); self.charts.append(np.array([ex, np.cross(n, ex), n]))

    def reach(self, U):
        """Distance to every face along the unit directions U: (faces, len(U)); inf where a ray never meets it."""
        c = self.N @ U.T; D = self.D[:, None]
        with np.errstate(divide='ignore', invalid='ignore'):
            r = np.where(c > 1e-6, D / c, np.inf)
            if not self.flat:
                # domes: the height over the tangent plane is -(k s^2 + kw w^2) / 2 + q s^4 (faces: s = distance from the middle)
                k = self.k; r2 = np.maximum(1 - c * c, 0); A = np.empty_like(c); B = np.empty_like(c); A[:4] = k['kf'] / 2 * r2[:4]; B[:4] = k['qf'] * r2[:4] ** 2
                l2 = (self.L @ U.T) ** 2; A[4:] = (k['ks'] * l2 + k['kw'] * np.maximum(r2[4:] - l2, 0)) / 2; B[4:] = k['qs'] * l2 ** 2
                A = np.maximum(A, 1e-9); t = (-c + np.sqrt(np.maximum(c * c + 4 * A * D, 0))) / (2 * A)
                for _ in range(5): t = t - np.clip((c * t - D + A * t * t - B * t ** 4) / np.maximum(c + 2 * A * t - 4 * B * t ** 3, .15), -.3, .3)
                r = np.where(c > .02, t, np.inf)
        return r

    def radius(self, U): return self.reach(U).min(0)

    def edge(self, i): return np.asarray(self.region(i).exterior.coords)[:-1]

    def region(self, i):
        """The face's own part of the sphere, as a polygon on its chart."""
        if i not in self._reg: self._reg[i] = self._region(i)
        return self._reg[i]

    def _region(self, i):
        C = self.charts[i]
        if self.flat:
            P = Polygon([(-9, -9), (9, -9), (9, 9), (-9, 9)])
            for j in range(len(self.F)):
                if j == i: continue
                # chart point q: direction d = q C; it belongs to face i where D_i / (n_i.d) <= D_j / (n_j.d), i.e. D_i n_j.d <= D_j
                a = C @ self.N[j] * self.D[i]; n2, off = a[:2], self.D[j] - a[2]; l = np.hypot(*n2)
                if l < 1e-9: continue
                n2 = n2 / l; off = off / l; t = np.array([-n2[1], n2[0]])
                P = P.intersection(Polygon([n2 * off + t * 40, n2 * off - t * 40, n2 * (off - 80) - t * 40, n2 * (off - 80) + t * 40]))
            return P
        A = np.linspace(0, 2 * np.pi, 120, endpoint=False); W = np.cos(A)[:, None] * C[0] + np.sin(A)[:, None] * C[1]
        lo, hi = np.zeros(len(A)), np.full(len(A), 1.45)
        for _ in range(14):
            m = (lo + hi) / 2; U = np.sin(m)[:, None] * W + np.cos(m)[:, None] * C[2]; r = self.reach(U); own = r[i] <= r.min(0) + 1e-12
            lo = np.where(own, m, lo); hi = np.where(own, hi, m)
        t = np.tan(lo); return Polygon(np.stack([t * np.cos(A), t * np.sin(A)], 1))


def clip_front(D, n, eps=.12):
    """The part of a closed direction loop with d.n > eps |d|."""
    s = D @ n - eps * np.linalg.norm(D, axis=1)
    if (s > 0).all(): return D
    if (s <= 0).all(): return None
    out = []
    for a, b, p, q in zip(D, np.roll(D, -1, 0), s, np.roll(s, -1)):
        if p > 0: out.append(a)
        if (p > 0) != (q > 0): out.append(a + (b - a) * p / (p - q))
    return np.array(out)


SKIP = {('tetd', 'corner'): 'side', }  # the horns of a corner that lie on the square faces carry no sticker


def stickers(shell, K, rim, rnd, faces, spin=None, body=False, only=None):
    """{face: [(kind, place, polygon in units on the face's chart)]}: chart coordinates times D is the length on a flat face."""
    out = {}
    P = protos(K); rnd = shell.rnd
    for i in faces:
        C = shell.charts[i]; reg = shell.region(i); D = shell.D[i]; L = []; inner = reg.buffer((rim - shell.e) / D, join_style='mitre')   # the rim along a crease is e, not rim
        for kind, chart, xy in P:
            if only and kind != only: continue
            for v, m in PLACES[kind]:
                if unit(v) @ C[2] < .15: continue
                q = xy
                if kind == 'gear' and spin and v in spin:
                    c, s = np.cos(spin[v]), np.sin(spin[v]); q = xy @ np.array([[c, s], [-s, c]])
                U = (np.c_[q, np.ones(len(q))] @ chart) @ m.T
                U = clip_front(U, C[2])
                if U is None or len(U) < 3: continue
                h = U @ C.T; pol = Polygon(h[:, :2] / h[:, 2:])
                if not pol.is_valid: pol = pol.buffer(0)
                pol = pol.intersection(inner if not body else reg)
                if pol.is_empty: continue
                if not body:
                    if shell.name == 'tetd' and kind == 'corner' and abs(C[2]).max() > .99: continue
                    pol = pol.buffer(-(rim + rnd) / D, quad_segs=4).buffer(rnd / D, quad_segs=4)
                    if pol.is_empty: continue
                for g in getattr(pol, 'geoms', [pol]):
                    if g.area * D * D > (.0004 if body else .0008): L.append((kind, v, np.asarray(orient(g, 1).exterior.coords)[:-1]))
        out[i] = L
    return out


def lift(shell, i, xy):
    U = np.c_[xy, np.ones(len(xy))] @ shell.charts[i]
    if shell.flat: return U * shell.D[i]
    u = U / np.linalg.norm(U, axis=1, keepdims=True); return u * shell.reach(u)[i][:, None]


def project(cam, X, size):
    """cam: rvec 3, tvec 3, log focal (in units of the photo's longer side), optical centre 2."""
    R = cv2.Rodrigues(np.asarray(cam[:3], float))[0]; Y = X @ R.T + np.asarray(cam[3:6]); f = np.exp(cam[6]) * max(size)
    ox, oy = (cam[7], cam[8]) if len(cam) > 7 else (0, 0)   # shop photos are often cut out of a larger picture
    return np.stack([size[0] / 2 + ox * max(size) + f * Y[:, 0] / Y[:, 2], size[1] / 2 + oy * max(size) + f * Y[:, 1] / Y[:, 2]], 1)


def visible(cam, shell, lim=.06):
    R = cv2.Rodrigues(np.asarray(cam[:3], float))[0]; eye = -R.T @ np.asarray(cam[3:6]); out = []
    for i, (n, d) in enumerate(zip(shell.N, shell.D)):
        w = eye - n * d
        if n @ w / np.linalg.norm(w) > (lim if shell.flat else lim - .5): out.append(i)   # a domed face curves away: its stickers are sorted out one by one
    return out
