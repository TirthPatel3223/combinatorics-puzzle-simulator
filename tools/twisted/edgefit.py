"""Fits cameras and sizes to the edges of the stickers in photos. A model gives every sticker's outline as points on the body with the
in-plane normal that leads out of it; each point looks for the edge between sticker and plastic along that normal in the photo, and
cameras and sizes are solved together (least squares, repeated with a shorter and shorter reach). The first cameras come from marked
corners of the box (rect.py)."""
import os
os.environ.setdefault("OMP_NUM_THREADS", "1"); os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import sys, json, math, numpy as np, cv2
from PIL import Image, ImageOps, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rect import project, camera, C
cv2.setNumThreads(1)
PH = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../dev-assets/twisted-mirrors/photos/'); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../fit-out/twisted/')
SIDES = {'x+': (0, 1), 'x-': (0, -1), 'y+': (1, 1), 'y-': (1, -1), 'z+': (2, 1), 'z-': (2, -1)}
def clip(poly, tags, n, d, tag):
    """A 3D polygon cut by n.p <= d; tags name the edge that starts at each corner."""
    out, ot = [], []; s = [float(np.dot(n, p)) - d for p in poly]
    for i in range(len(poly)):
        j = (i + 1) % len(poly); a, b = s[i], s[j]
        if a <= 0: out.append(poly[i]); ot.append(tags[i])
        if (a <= 0) != (b <= 0):
            t = a / (a - b); out.append(poly[i] + t * (poly[j] - poly[i])); ot.append(tag if a <= 0 else tags[i])
    return out, ot
def polygon(n, d, planes, big=4.):
    """The part of the side n.p = d inside all the planes (n, d)."""
    n = np.asarray(n, float); u = np.cross(n, [0, 0, 1.] if abs(n[2]) < .9 else [1., 0, 0]); u /= np.linalg.norm(u); v = np.cross(n, u)
    poly = [n * d + big * (a * u + b * v) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; tags = [-1] * 4
    for i, (m, e) in enumerate(planes):
        poly, tags = clip(poly, tags, np.asarray(m, float), e, i)
        if len(poly) < 3: return [], []
    return poly, tags
def outline(n, d, planes, borders, corner=.06, step=8):
    """Points on the edges of a sticker: the polygon with every plane moved in by its border (measured in the side)."""
    n = np.asarray(n, float); inset = [(np.asarray(m, float), e - b * math.sqrt(max(1e-6, 1 - np.dot(m, n) ** 2))) for (m, e), b in zip(planes, borders)]
    poly, tags = polygon(n, d, inset); P, N = [], []
    for i in range(len(poly)):
        a, b = poly[i], poly[(i + 1) % len(poly)]; l = np.linalg.norm(b - a)
        if tags[i] < 0 or l < 2.02 * corner: continue
        m = inset[tags[i]][0]; m = m - np.dot(m, n) * n; m /= np.linalg.norm(m); k = step
        for t in np.linspace(corner / l, 1 - corner / l, k): P.append(a + t * (b - a)); N.append(m)
    return np.array(P).reshape(-1, 3), np.array(N).reshape(-1, 3), poly
class Photo:
    def __init__(s, name, corners=None, h=(1, 1, 1), marks=None, turn=None):
        s.name = name; s.im = ImageOps.exif_transpose(Image.open(PH + name)).convert('RGB'); s.size = s.im.size
        s.lab = cv2.GaussianBlur(cv2.cvtColor(np.asarray(s.im).astype(np.float32) / 255, cv2.COLOR_RGB2LAB), (0, 0), max(s.size) / 1200); s.turn = np.eye(3) if turn is None else np.asarray(turn, float)
        if marks: q, P = zip(*marks); s.cam, e = camera(q, s.size, P=np.array(P, float) @ s.turn.T)
        else: s.cam, e = camera([(np.nan,) * 2 if c is None else c for c in corners], s.size, h)
        print(name, 'marks off by', e.round(1))
    def at(s, q): return cv2.remap(s.lab, q[..., 0].astype(np.float32) - .5, q[..., 1].astype(np.float32) - .5, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    def px(s, cam, P): return project(cam, P @ s.turn.T, s.size)
    def eye(s, cam): return -np.array([cam[3], cam[4], -math.exp(cam[5])]) @ cv2.Rodrigues(np.asarray(cam[:3], float))[0] @ s.turn
def match(ph, M, r):
    """For every sticker seen: its points, normals, and how far (pixels) the photo's edge is out along them."""
    eye = ph.eye(ph.cam); by = {}; out = []
    for i, (P, N, n, poly) in enumerate(M):
        if len(P) and np.dot(eye - P.mean(0), n) > .12 * np.linalg.norm(eye - P.mean(0)): by.setdefault(tuple(np.round(n, 3)), []).append(i)
    for side, ids in by.items():
        P = np.concatenate([M[i][0] for i in ids]); N = np.concatenate([M[i][1] for i in ids]); w = r * max(ph.size)
        S = np.median(ph.at(ph.px(ph.cam, P - .035 * N)[None])[0], 0); B = np.median(ph.at(ph.px(ph.cam, P + .02 * N)[None])[0], 0); d = (S - B) / max(1, np.dot(S - B, S - B))
        q = ph.px(ph.cam, P); g = ph.px(ph.cam, P + .01 * N) - q; g /= np.linalg.norm(g, axis=1, keepdims=True) + 1e-9; s = np.linspace(-w, w, max(9, int(4 * w) + 1))
        v = np.clip((ph.at(q[:, None] + s[None, :, None] * g[:, None]) - B) @ d, -.3, 1.3); k = max(1, int(round(1.2 / (s[1] - s[0])))); slope = np.zeros_like(v); slope[:, k:-k] = v[:, :-2 * k] - v[:, 2 * k:]
        j = (slope - .3 * np.abs(s) / w).argmax(1); out.append((np.concatenate([np.full(len(M[i][0]), i) for i in ids]), np.concatenate([np.arange(len(M[i][0])) for i in ids]), q, g, s[j], slope[np.arange(len(P)), j] > .3))
    return [np.concatenate(c) for c in zip(*out)]
def fit(photos, model, theta, reach=(.014, .008, .005), rounds=9, hold=None, log=True, free=None, soft=0):
    """model(theta) -> list of (points, normals, side normal, polygon). hold: weights that keep theta near its start; free: which of theta move; soft: how much of the reach an edge may be off before it counts for less."""
    t = np.array(theta, float); t0 = t.copy(); free = list(range(len(t))) if free is None else list(free); hold = np.zeros(len(t)) if hold is None else np.array(hold, float); nt = len(free)
    for r in reach:
        for _ in range(rounds):
            M = model(t); V = []
            for a in free: u = t.copy(); u[a] += 1e-4; V.append(model(u))
            m = nt + 7 * len(photos); A = np.diag(np.r_[hold[free] ** 2, np.full(7 * len(photos), 1e-6)]) + 1e-9 * np.eye(m); y = np.r_[-hold[free] ** 2 * (t - t0)[free], np.zeros(7 * len(photos))]; errs = []
            for i, ph in enumerate(photos):
                own, at, q, g, off, ok = match(ph, M, r); k = 1000 / max(ph.size); P = np.array([M[a][0][b] for a, b in zip(own, at)]); J = np.zeros((len(P), m))
                for a in range(nt):
                    Pa = np.array([V[a][o][0][b] if len(V[a][o][0]) > b else M[o][0][b] for o, b in zip(own, at)]); J[:, a] = ((ph.px(ph.cam, Pa) - q) * g).sum(1) / 1e-4 * k
                for a in range(7): c = ph.cam.copy(); c[a] += 1e-5; J[:, nt + 7 * i + a] = ((ph.px(c, P) - q) * g).sum(1) / 1e-5 * k
                e = off * k; W = ok / (1 + (e / max(2, soft * r * 1000)) ** 2); A += (J * W[:, None]).T @ J; y += J.T @ (W * e); errs.append(np.abs(e[ok]))
            d = np.linalg.solve(A, y); t[free] += d[:nt]
            for i, ph in enumerate(photos): ph.cam = ph.cam + d[nt + 7 * i:nt + 7 * i + 7]
        if log: print(f'reach {r}: ' + '  '.join(f'{p.name.split("/")[-1]} median {np.median(e):.2f} 90% {np.percentile(e, 90):.2f} of {len(e)}' for p, e in zip(photos, errs)), flush=True)
    return t, np.linalg.inv(A)
def draw(photos, M, path, width=900):
    ims = []
    for ph in photos:
        im = ph.im.copy(); k = width / max(im.size); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS); d = ImageDraw.Draw(im); eye = ph.eye(ph.cam)
        for P, N, n, poly in M:
            runs = poly if len(poly) and np.ndim(poly[0]) == 2 else [np.array(list(poly) + list(poly[:1]))]
            if len(poly) == 0 or np.dot(eye - runs[0][0], n) <= 0: continue
            for q in runs: d.line([tuple(p) for p in ph.px(ph.cam, q) * k], fill=(255, 0, 255), width=1)
        ims.append(im)
    W = max(i.width for i in ims); H = max(i.height for i in ims); c = min(2, len(ims)); s = Image.new('RGB', (W * c, H * -(-len(ims) // c)))
    for i, im in enumerate(ims): s.paste(im, (i % c * W, i // c * H))
    os.makedirs(OUT, exist_ok=True); s.save(OUT + path, quality=92)
def boxes(cuts, cells, edge, h=(1, 1, 1), border=.05, corner=.06):
    """Stickers of a box [-h, h] cut by planes across its axes. cells: list of (lo, hi) index triples into [-h, cuts..., h]."""
    out = []; at = [[-h[k], *cuts[k], h[k]] for k in range(3)]
    for lo, hi in cells:
        a = [at[k][lo[k]] for k in range(3)]; b = [at[k][hi[k]] for k in range(3)]; planes, br = [], []
        for k in range(3):
            e = np.eye(3)[k]; planes += [(e, b[k]), (-e, -a[k])]; br += [edge if hi[k] == len(at[k]) - 1 else border, edge if lo[k] == 0 else border]
        for k in range(3):
            for sgn in (1, -1):
                if (hi[k] if sgn > 0 else lo[k]) != (len(at[k]) - 1 if sgn > 0 else 0): continue
                n = sgn * np.eye(3)[k]; keep = [i for i in range(6) if i // 2 != k]
                P, N, poly = outline(n, h[k], [planes[i] for i in keep], [br[i] for i in keep], corner); out.append((P, N, n, poly))
    return out
CUBE_TURNS = [np.array(m, float) for m in __import__('itertools').product((-1, 0, 1), repeat=9) if (lambda a: (np.abs(a).sum(0) == 1).all() and (np.abs(a).sum(1) == 1).all() and np.linalg.det(a) > 0)(np.array(m).reshape(3, 3))]
CUBE_TURNS = [m.reshape(3, 3) for m in CUBE_TURNS]
def place(ph, M, turns=CUBE_TURNS, reach=(.014, .008)):
    """Which way round the model stands in a photo: for every rotation the camera is settled first, then the edges that lie right are counted."""
    got = []; first = ph.cam
    for i, T in enumerate(turns):
        ph.turn, ph.cam = T, first; fit([ph], lambda t: M, [], reach, 4, log=False); m = match(ph, M, reach[-1]); got.append((float(np.where(m[5], np.exp(-(m[4] / (.003 * max(ph.size))) ** 2), 0).mean()), i, ph.cam))
    got.sort(key=lambda g: -g[0]); ph.turn, ph.cam = turns[got[0][1]], got[0][2]; print(ph.name, 'stands as', ph.turn.astype(int).tolist(), 'score', [round(g[0], 3) for g in got[:3]], flush=True); return ph
def patch(n, d, parts, corner=.05, K=9, dense=240):
    """The outline of a sticker on the plane n.p = d between lines and circles. parts: ('line', m, e, border): m.p <= e; ('in', c, r, border): inside the circle about c;
    ('out', c, r, border): outside it. Points are spread over each side of the outline, away from its corners."""
    n = np.asarray(n, float); fs = []; curves = []
    for kind, a, b, w in parts:
        a = np.asarray(a, float)
        if kind == 'cut':   # where a sticker runs on over a round edge: a bound without an outline
            fs.append(lambda p, a=a, b=b: p @ a - b); curves.append((np.zeros((0, 3)), np.zeros((0, 3)))); continue
        if kind in ('cin', 'cout'):   # inside or outside a cylinder: a = (a point on its axis, the axis)
            q0, ax = a; ax = ax / np.linalg.norm(ax); an = ax @ n; sg = 1 if kind == 'cin' else -1; rad = lambda p, q0=q0, ax=ax: (p - q0) - np.multiply.outer((p - q0) @ ax, ax)
            def f(p, rad=rad, r=b, sg=sg, w=w):
                k = rad(p); l = np.linalg.norm(k, axis=-1); g = np.sqrt(np.maximum(1e-3, 1 - (k @ n / np.maximum(l, 1e-9)) ** 2)); return sg * (l - r) / g + w
            fs.append(f)
            if abs(an) < .05: curves.append((np.zeros((0, 3)), np.zeros((0, 3)))); continue
            u = np.cross(ax, [0, 0, 1.] if abs(ax[2]) < .9 else [1., 0, 0]); u /= np.linalg.norm(u); v = np.cross(ax, u); th = np.linspace(0, 2 * np.pi, 720, endpoint=False)[:, None]; k = np.cos(th) * u + np.sin(th) * v
            p = q0 + b * k; p = p + ((d - p @ n) / an)[:, None] * ax; m = k - (k @ n)[:, None] * n; m /= np.linalg.norm(m, axis=1, keepdims=True); curves.append((p - sg * w * m, sg * m)); continue
        if kind == 'line':
            m = a - np.dot(a, n) * n; l = np.linalg.norm(m)
            if l < 1e-9: fs.append(lambda p, g=np.dot(a, n) * d - b: np.full(p.shape[:-1], g)); curves.append((np.zeros((0, 3)), np.zeros((0, 3)))); continue
            m = m / l; e = (b - np.dot(a, n) * d) / l - w; t = np.cross(n, m); fs.append(lambda p, m=m, e=e: p @ m - e); s = np.linspace(-1.6, 1.6, dense)[:, None]; curves.append((n * d + e * m + s * t, np.tile(m, (dense, 1))))
        else:
            only = None
            if isinstance(kind, tuple): only = kind; kind = 'in'   # a round corner: the circle counts between two directions only
            c = a - np.dot(a, n) * n + n * d; r = b - w if kind == 'in' else b + w; sg = 1 if kind == 'in' else -1; mine = lambda p, c=c, only=only: True if only is None else ((p - c) @ only[0] > 0) & ((p - c) @ only[1] > 0)
            fs.append(lambda p, c=c, r=r, sg=sg, mine=mine: np.where(mine(p), sg * (np.linalg.norm(p - c, axis=-1) - r), -1.))
            u = np.cross(n, [0, 0, 1.] if abs(n[2]) < .9 else [1., 0, 0]); u /= np.linalg.norm(u); v = np.cross(n, u); D = max(dense, int(200 * r)); t = np.linspace(0, 2 * np.pi, D, endpoint=False)[:, None]; k = np.cos(t) * u + np.sin(t) * v; k = np.roll(k, -int(np.argmin(mine(c + k))), 0) if only else k; k = k[mine(c + k)] if only else k; curves.append((c + r * k, sg * k))
    P, N, poly = [], [], []
    for i, (q, m) in enumerate(curves):
        if len(q) == 0: continue
        g = np.max([f(q) for j, f in enumerate(fs) if j != i], 0); ok = g <= 0
        if not ok.any(): continue
        if parts[i][0] in ('in', 'out', 'cin', 'cout') and not ok.all(): k = int(np.argmin(ok)); q, m, g, ok = (np.roll(x, -k, 0) for x in (q, m, g, ok))
        e = np.flatnonzero(np.diff(np.r_[0, ok.astype(int), 0]))
        for a, b in zip(e[::2], e[1::2]):
            # the ends of the run, exactly where the next side begins
            A, B = a, b - 1 + (g[b - 1] / (g[b - 1] - g[b]) if b < len(q) else 0)
            if a > 0: A = a - g[a] / (g[a] - g[a - 1])
            step = np.linalg.norm(np.diff(q[a:b], axis=0), axis=1).mean() if b - a > 1 else np.linalg.norm(q[1] - q[0]); L = (B - A) * step
            if L < 1e-6: continue
            full = np.linspace(A, B, 14); at = lambda s, x: np.stack([np.interp(s, np.arange(len(x)), x[:, k]) for k in range(3)], 1); poly.append(at(full, q))
            if L > 2.05 * corner: s = np.linspace(A + corner / step, B - corner / step, K); P.append(at(s, q)); mm = at(s, m); N.append(mm / np.linalg.norm(mm, axis=1, keepdims=True))
    return (np.concatenate(P) if P else np.zeros((0, 3))), (np.concatenate(N) if N else np.zeros((0, 3))), n, poly
