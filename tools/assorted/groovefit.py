"""Fits a puzzle's proportions and the photos' cameras together: the grooves the numbers predict are laid on the photos' dark lines.

  python -I tools/assorted/groovefit.py <shape> [key=value ...] : start values; needs fit-out/<id>/cameras.json (lay.py) unless `search`
  search=1 tries every way round of the solid for each photo (for puzzles whose axes stand askew).  only=1,3 uses those photos alone.
Prints the numbers and writes fit-out/<id>/grooves.png (photo, and the predicted lines on it) and fitcams.json."""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.stdout.reconfigure(encoding='utf-8')
import numpy as np, cv2
from scipy.spatial.transform import Rotation as Rot
from pose import load, project
U = lambda v: np.asarray(v, float) / np.linalg.norm(v)
D = np.pi / 180; X, Y, Z = np.eye(3); SIX = [Y, -Y, Z, -Z, X, -X]
CORNERS = [U(c) for c in ([1, 1, 1], [-1, 1, 1], [-1, 1, -1], [1, 1, -1], [1, -1, 1], [-1, -1, 1], [-1, -1, -1], [1, -1, -1])]
aim = lambda az, el=0: np.array([np.sin(az * D) * np.cos(el * D), np.sin(el * D), np.cos(az * D) * np.cos(el * D)])

# Surfaces: signed distance and outward normal at points
def plane(n, d=0): n = U(n); return lambda P: (P @ n - d, np.broadcast_to(n, P.shape))
def ball(c, r): c = np.asarray(c, float); return lambda P: ((lambda v, l: (l - r, v / l[:, None]))(P - c, np.linalg.norm(P - c, axis=1)))
def cone(n, half):
    n = U(n); s, c = np.sin(half * D), np.cos(half * D)
    def f(P):
        h = P @ n; v = P - h[:, None] * n; q = np.linalg.norm(v, axis=1); u = v / np.maximum(q, 1e-9)[:, None]; return q * c - h * s, u * c - n * s
    return f
def ring(sides, rims):
    """Layers and the circles inside them: cuts as (surface, where it exists)."""
    return [(s, None) for _, s in sides] + [(cone(n, r), (s, 1)) for (n, s), r in zip(sides, rims) if r]

def octa(depth, rim): return [('p', c, 1) for c in CORNERS], ring([(c, plane(c, depth)) for c in CORNERS], [rim] * 8)
def penta(side, half, end, cross, bend, rim, cap, l1, l2=None):
    ends, sides = [Y, -Y], [aim(0), aim(120), aim(240)]; body = [('b', n * (half - end), end) for n in ends] + [('b', n * (1 - side), side) for n in sides]
    S = [(n, plane(n, l1)) for n in ends] + [(n, ball(n * (cross - bend), bend)) for n in sides]; return body, ring(S, [cap, cap, rim, rim, rim]) + ([(plane(n, l2), None) for n in ends] if l2 else [])
def cube(shift=(0, 0, 0)): return [('p', n, 1 + n @ np.asarray(shift, float)) for n in SIX]
def rimat(r, n, shift=(0, 0, 0)): return np.arctan(r / (1 + n @ np.asarray(shift, float))) / D
TET = [aim(a, np.arcsin(1 / 3) / D) for a in (0, 120, 240)] + [-Y]
def tilted(kind, cut, t, s):
    R = Rot.from_rotvec(np.array(t) * D).as_matrix(); u, f, r = R @ Y, R @ Z, R @ X
    A = [u, f, r] if kind == '2' else [u, -u, f, -f, r, -r]; C = [plane(n, 0 if kind == '2' else cut) for n in A]
    if kind == '233': C = [plane(u, 0)] + C[2:]
    return cube(s), [(c, None) for c in C]
G5 = np.sqrt(5); DODE = [U(v) for v in [(0, a, b * (1 + G5) / 2) for a in (1, -1) for b in (1, -1)] + [(a, b * (1 + G5) / 2, 0) for a in (1, -1) for b in (1, -1)] + [(b * (1 + G5) / 2, 0, a) for a in (1, -1) for b in (1, -1)]]
def dodeca(rim):
    # as in src/assorted/families/hollow.ts: one side up, one in front
    up = U([0, 1, 0]); return dodeca_axes, ring([(n, plane(n, 1 / G5)) for _, n, _ in dodeca_axes], [rim] * 12)
_f = [Y, -Y] + [np.array([np.sin(a * D) * 2 / G5, 1 / G5, np.cos(a * D) * 2 / G5]) for a in range(0, 360, 72)] + [-np.array([np.sin(a * D) * 2 / G5, 1 / G5, np.cos(a * D) * 2 / G5]) for a in range(0, 360, 72)]
dodeca_axes = [('p', n, 1) for n in _f]
def unicorn(cut, off, r): return cube(), ring([(n, plane(n, cut)) for n in SIX], [rimat(r, X)] * 6) + [(plane(c, off / np.sqrt(3)), None) for c in (CORNERS[0], CORNERS[2], CORNERS[5], CORNERS[7])]
def grilles(face, centre, radius, r): return cube(), ring([(n, plane(n, face)) for n in SIX], [rimat(r, X)] * 6) + [(ball(c * centre * np.sqrt(3), radius), None) for c in CORNERS]
def double(cut, inner, outer): L = [(n, plane(n, cut)) for n in SIX]; return cube(), ring(L, [rimat(inner, X)] * 6) + ring(L, [rimat(outer, X)] * 6)[6:]
def mirror(cut, r, s): L = [(n, plane(n, cut)) for n in SIX]; return cube(s), ring(L, [rimat(r, n, s) for n in SIX])
def tower(depth, rim, s, bend): return [('p', n, 1 + n @ np.array(s)) if not bend else ('b', n * (1 - 1 / bend), 1 / bend) for n in TET], ring([(n, plane(n, depth)) for n in TET], [rim] * 4)

def rhomdo(depth, rim):
    J = json.load(open('fit-out/assorted/rhomdo.json')); A = [U(n) for n in J['n']]; S = [plane(n, depth) for n in A]
    # Two layers must both hold: one surface that is beyond both.
    both = lambda i, j: lambda P: (np.minimum(S[i](P)[0], S[j](P)[0]), None)
    return [('p', n, 1) for n in A], ring(list(zip(A, S)), [rim] * 12) + [(plane(n, depth), (both(*w), 1)) for n, w in J['s']]

# id: (start values, builder). Names as in the app's *_SIZES; shift and turn as x, y, z.
T3 = dict(tx=0, ty=0, tz=0, sx=0, sy=0, sz=0)
def tl(kind): return lambda v: tilted(kind, v.get('cut', 0), (v['tx'], v['ty'], v['tz']), (v['sx'], v['sy'], v['sz']))
PENT = dict(side=1.95, half=.905, end=60, cross=.374, bend=1.713, rim=36, cap=38, l1=.3025)
SHAPES = {
    'mf8-crazy-octahedron-i': (dict(depth=1 / 3, rim=25), lambda v: octa(**v)), 'mf8-crazy-octahedron-ii': (dict(depth=.38, rim=25), lambda v: octa(**v)), 'mf8-crazy-octahedron-iii': (dict(depth=.29, rim=25), lambda v: octa(**v)),
    **{f'dayan-mf8-crazy-octahedron-plus-{k}': (dict(depth=.46, rim=32), lambda v: octa(**v)) for k in ('mars', 'venus')},
    **{f'mf8-crazy-pentahedron-{k}': (PENT, lambda v: penta(**v)) for k in ('uranus', 'earth', 'mars')}, 'mf8-crazy-5-layer-pentahedron': (dict(side=1.94, half=1.081, end=33, cross=.3805, bend=1.713, rim=40, cap=0, l1=.9175, l2=.303), lambda v: penta(**v)),
    'mf8-crazy-rhomdo-plus': (dict(depth=.683, rim=26), lambda v: rhomdo(**v)),
    'mf8-crazy-pyraminx-crystal': (dict(rim=25.5), lambda v: dodeca(**v)), 'mf8-crazy-unicorn-cube': (dict(cut=.42, off=1.42, r=.72), lambda v: unicorn(**v)), 'mf8-crazy-grilles-i': (dict(face=.5, centre=1.12, radius=1.2857, r=.7), lambda v: grilles(**v)),
    'mf8-double-crazy-cube': (dict(cut=1 / 3, inner=.6, outer=.78), lambda v: double(**v)),
    'lee-crazy-mirror-2x2': (dict(r=.4, sx=.2, sy=.2, sz=.2), lambda v: (lambda B: (B[0], B[1][:1] + B[1][2:3] + B[1][4:5] + [(c, None) for c, w in B[1][6:]]))(mirror(0, v['r'], (v['sx'], v['sy'], v['sz'])))),
    'shengshou-crazy-mirror-3x3': (dict(cut=.31, r=.5, sx=.2, sy=.1, sz=.2), lambda v: mirror(v['cut'], v['r'], (v['sx'], v['sy'], v['sz']))),
    'shengshou-crazy-tower': (dict(depth=.06, rim=30, sx=0, sy=0, sz=0), lambda v: tower(v['depth'], v['rim'], (v['sx'], v['sy'], v['sz']), 0)), 'shengshou-crazy-magic-tower': (dict(depth=.06, rim=30, bend=.2), lambda v: tower(v['depth'], v['rim'], None, v['bend'])),
    'moyu-crazy-fisher-cube': (dict(cut=.31, **{**T3, 'tx': 5, 'ty': 45, 'tz': 5}), tl('3')), 'moyu-crazy-windmill-cube': (dict(cut=.31, **{**T3, 'tx': 12, 'ty': 12, 'tz': 12}), tl('3')),
    'lee-crazy-fisher-2x2': (dict(**{**T3, 'tx': 15, 'ty': 45, 'tz': 15}), tl('2')), 'lee-crazy-windmill-2x2': (dict(**{**T3, 'tx': 15, 'ty': 15, 'tz': 15}), tl('2')),
    'zepuzzles-crazy-fisher-2x3x3-tiled': (dict(cut=.31, **{**T3, 'tx': 10, 'ty': 45, 'tz': 10}), tl('233')),
}
SCALE = dict(side=.05, half=.02, end=5, cross=.02, bend=.05, rim=1, cap=1, depth=.01, tx=2, ty=2, tz=2, bend_=.02)
_i = np.arange(9000) + .5; _p = np.arccos(1 - 2 * _i / 9000); _t = np.pi * (1 + G5) * _i; RAYS = np.c_[np.cos(_t) * np.sin(_p), np.sin(_t) * np.sin(_p), np.cos(_p)]

def outside(body, rays=RAYS):
    """Where the rays leave the body, the face there, and its normal."""
    T = []
    for k, a, b in body:
        if k == 'p': m = rays @ a; T.append(np.where(m > 1e-6, b / np.maximum(m, 1e-6), 1e9))
        else: a = np.asarray(a); q = rays @ a; T.append(q + np.sqrt(np.maximum(0, q * q - a @ a + b * b)))
    T = np.array(T); f = T.argmin(0); P = rays * T.min(0)[:, None]; N = np.zeros_like(P)
    for i, (k, a, b) in enumerate(body): m = f == i; N[m] = a if k == 'p' else (P[m] - a) / b
    return P, N, f

def away(P, N, body, cuts, f):
    """Distance along the outside to the nearest groove, and to the nearest edge of the body."""
    d = np.full(len(P), 9.)
    for s, w in cuts:
        g, n = s(P); q = np.abs(g) / np.sqrt(np.maximum(.02, 1 - (n * N).sum(1) ** 2))
        if w: q = np.where(w[0](P)[0] * w[1] > -.01, q, 9)
        d = np.minimum(d, q)
    e = np.full(len(P), 9.)
    for i, (k, a, b) in enumerate(body):
        g = P @ a - b if k == 'p' else np.linalg.norm(P - a, axis=1) - b; n = np.broadcast_to(a, P.shape) if k == 'p' else (P - a) / np.linalg.norm(P - a, axis=1)[:, None]
        e = np.where(f == i, e, np.minimum(e, np.abs(g) / np.sqrt(np.maximum(.02, 1 - (n * N).sum(1) ** 2))))
    return d, e

def lines(im, mono, w):
    u = max(im.shape[:2]) / 100
    if mono: from lay import grooves; H = grooves(im, w); H = np.clip(H / np.percentile(H, 97), 0, 1).astype(np.float32)
    else: v = cv2.medianBlur(im, 3).max(2).astype(np.float32); lit = np.percentile(v[v < 250], 80); H = 1 - np.clip((v - 60) / max(20, min(150, .6 * lit) - 60), 0, 1)
    return [cv2.GaussianBlur(H.astype(np.float32), (0, 0), s * u) for s in (2.2, 1., .4)]
look = lambda A, xy: cv2.remap(A, xy[:, 0].astype(np.float32).reshape(-1, 1), xy[:, 1].astype(np.float32).reshape(-1, 1), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).ravel()

class Photo:
    def __init__(s, arg, cam):
        f, _, fl = arg.partition('!'); f, _, b = f.partition('@'); s.arg, s.mono = arg, 'mono' in fl; s.im = load(f, [float(x) for x in b.split(',')] if b else None); s.h, s.w = s.im.shape[:2]; s.L = lines(s.im, s.mono, s.w); s.cam = np.array(cam); s.edge = None
        if 'hull=' in fl: s.edge = ((np.array([[float(c) for c in q.split(',')] for q in fl.split('hull=')[1].split('!')[0].split(';')]) * [s.w, s.h]) @ RIM.T).max(0)
    def miss(s, cam, wide, geo, l):
        P, N, d, e = geo; R = Rot.from_rotvec(cam[:3]); q = R.apply(P); n = R.apply(N); eye = np.array([0, 0, np.exp(cam[5])]) - q; on = (eye * n).sum(1) / np.linalg.norm(eye, axis=1)
        xy = project(cam, P, s.w, s.h); u = max(s.h, s.w) / 100 / (np.exp(cam[6]) * s.w / np.exp(cam[5])); soft = np.hypot((2.2, 1., .4)[l] * u, .012)
        g = lambda z: 1 / (1 + np.exp(np.clip((z - wide) / soft * 1.7, -30, 30)))
        want = g(d) if s.mono else np.maximum(g(d), g(e)); k = np.clip(on * 2 - .3, 0, 1) * (1 if not s.mono else np.clip(e / .08, 0, 1)); return (want - look(s.L[l], xy)) * np.sqrt(k / max(k.sum(), 1)) * 40

def fit(build, v, names, photos, levels=(0, 1, 2), n=12, free=True, thin=1):
    """Gauss-Newton with damping; a photo's own numbers touch only its own differences."""
    names = [k for k in names if free]; sc = np.array([SCALE.get(k, .02) for k in names]); m = len(names); rays = RAYS[::thin]; v = dict(v)
    def geo(q): body, cuts = build(q); P, N, f = outside(body, rays); return (P - mid(q), N, *away(P, N, body, cuts, f))
    G0 = geo(v); w0 = [p.cam.copy() for p in photos]
    for p in photos:
        if p.edge is None: p.edge = (project(p.cam, G0[0], p.w, p.h) @ RIM.T).max(0)
    huber = lambda r: np.where(np.abs(r) < .5, 1, np.sqrt(.5 / np.maximum(np.abs(r), .5)))
    # A camera's distance hardly shows: it and the width stay near what they were.
    def res(p, c, G, l, i): return np.r_[p.miss(c[:7], c[7], G, l), .5 * ((project(c[:7], G[0], p.w, p.h) @ RIM.T).max(0) - p.edge) / max(p.w, p.h) * 100 * 2, 1.5 * (c[5] - w0[i][5]) / .1, .3 * (c[7] - (.008 if p.mono else .03)) / .01]
    total = lambda rs: sum(float(np.where(np.abs(r) < .5, r * r, np.abs(r) - .25).sum()) for r in rs); CW = np.r_[CS, .01]
    for l in levels:
        x = np.array([v[k] for k in names]); C = [np.r_[p.cam, p.wide] for p in photos]; G = geo(v); R = [res(p, c, G, l, i) for i, (p, c) in enumerate(zip(photos, C))]; lam = 1e-2; cost = total(R)
        for _ in range(n):
            M = m + 8 * len(photos); H = np.zeros((M, M)); g = np.zeros(M); GS = [geo({**v, **{names[j]: x[j] + .1 * sc[j]}}) for j in range(m)]
            for i, (p, c) in enumerate(zip(photos, C)):
                J = np.stack([(res(p, c, GS[j], l, i) - R[i]) / .1 for j in range(m)] + [(res(p, c + np.eye(8)[j] * CW * .1, G, l, i) - R[i]) / .1 for j in range(8)], 1); w = huber(R[i]); J = J * w[:, None]; r = R[i] * w; ix = np.r_[np.arange(m), m + 8 * i + np.arange(8)]; H[np.ix_(ix, ix)] += J.T @ J; g[ix] += J.T @ r
            for _ in range(5):
                d = -np.linalg.solve(H + lam * np.diag(np.diag(H) + 1e-3), g); d = np.clip(d, -6, 6); x2 = x + d[:m] * sc; C2 = [c + d[m + 8 * i:m + 8 * i + 8] * CW for i, c in enumerate(C)]; v2 = {**v, **{k: float(q) for k, q in zip(names, x2)}}; G2 = geo(v2); R2 = [res(p, c, G2, l, i) for i, (p, c) in enumerate(zip(photos, C2))]; c2 = total(R2)
                if c2 < cost: break
                lam *= 6
            if c2 >= cost: break
            gain = cost - c2; x, C, v, G, R, cost, lam = x2, C2, v2, G2, R2, c2, lam / 4
            if gain < 1e-3 * cost: break
        for p, c in zip(photos, C): p.cam, p.wide = c[:7], c[7]
    return v, cost
mid = lambda v: np.array([v.get('sx', 0), v.get('sy', 0), v.get('sz', 0)])   # the body's middle, seen from where the axes meet; cameras look at the body's
_a = np.arange(36) * np.pi / 18; RIM = np.c_[np.cos(_a), np.sin(_a)]
TETS = [Rot.align_vectors([TET[i] for i in q], TET)[0].as_matrix() for q in ((0, 1, 2, 3), (1, 2, 0, 3), (2, 0, 1, 3), (1, 0, 3, 2), (0, 3, 1, 2), (3, 1, 0, 2), (2, 1, 3, 0), (3, 0, 2, 1), (0, 2, 3, 1), (1, 3, 2, 0), (2, 3, 0, 1), (3, 2, 1, 0))]
CS = np.array([.02, .02, .02, .01, .01, .1, .1])

def draw(build, v, photos, out):
    body, cuts = build(v); rows = []; n = 260000; i = np.arange(n) + .5; p = np.arccos(1 - 2 * i / n); t = np.pi * (1 + G5) * i; P, N, f = outside(body, np.c_[np.cos(t) * np.sin(p), np.sin(t) * np.sin(p), np.cos(p)]); d, e = away(P, N, body, cuts, f)
    for q in photos:
        R = Rot.from_rotvec(q.cam[:3]); on = ((np.array([0, 0, np.exp(q.cam[5])]) - R.apply(P - mid(v))) * R.apply(N)).sum(1) > 0; o = q.im.copy(); xy = project(q.cam, (P - mid(v))[on & (np.minimum(d, e) < .006)], q.w, q.h).round().astype(int); ok = (xy >= 0).all(1) & (xy < [q.w, q.h]).all(1); o[xy[ok, 1], xy[ok, 0]] = (255, 0, 255); row = np.hstack([q.im, o]); rows.append(cv2.resize(row, (1200, int(row.shape[0] * 1200 / row.shape[1])), interpolation=cv2.INTER_AREA))
    cv2.imwrite(out, np.vstack(rows))

if __name__ == '__main__':
    cv2.setNumThreads(1); name = sys.argv[1]; v, build = SHAPES[name]; v = dict(v); o = dict(a.split('=', 1) for a in sys.argv[2:]); fixed = o.pop('fix', '').split(','); only = o.pop('only', ''); search = o.pop('search', ''); corners = o.pop('corner', ''); src = o.pop('from', name); v.update({k: float(x) for k, x in o.items()})
    cams = json.load(open(f'fit-out/{src}/cameras.json')); photos = [Photo(a, c) for a, c in cams.items()]; photos = [photos[int(k)] for k in only.split(',')] if only else photos
    # corner=2:0,0,3=x,y;... : a camera from points of the outside whose places on the photo (shares of it) are given.
    for c in filter(None, corners.split('/')):
        from scipy.optimize import least_squares
        k, _, r = c.partition(':'); p = photos[int(k)]; r = [q.split('=') for q in r.split(';')]; A = np.array([[float(x) for x in a.split(',')] for a, _ in r]); B = np.array([[float(x) for x in b.split(',')] for _, b in r]) * [p.w, p.h]; best = None
        for R in Rot.random(120, random_state=1): q = least_squares(lambda c: np.r_[(project(c, A, p.w, p.h) - B).ravel(), 40 * (c[5] - np.log(14.)), 40 * np.minimum(0, c[5] - 1)], np.r_[R.as_rotvec(), 0, 0, np.log(14.), np.log(14 * .12)], max_nfev=60); best = q if best is None or q.cost < best.cost else best
        p.cam = best.x; print('corners of', k, 'within', round(float(np.sqrt(best.cost * 2 / len(A))), 1), 'px')
    for p in photos: p.wide = .008 if p.mono else .03
    names = [k for k in v if k not in fixed]
    if search:
        # Every way round of the solid on the first photo, each with the numbers free; then the other photos, one by one.
        ways = [g.as_matrix() for g in Rot.create_group('O')] if search == '1' else TETS; done = []
        for p in photos:
            tried = []; c0 = p.cam
            for g in ways:
                p.cam = np.r_[(Rot.from_rotvec(c0[:3]) * Rot.from_matrix(g)).as_rotvec(), c0[3:]]; p.wide = .008 if p.mono else .03
                q, e = fit(build, v, names, [p], (0, 1), 8, free=not done, thin=6); tried.append((e, len(tried), q, p.cam.copy(), p.wide))
            tried.sort(key=lambda t: t[:2]); print(p.arg.split('/')[-1], 'best', [round(t[0], 1) for t in tried[:6]], flush=True); _, _, q, p.cam, p.wide = tried[0]; v = q if not done else v; done.append(p); v, e = fit(build, v, names, done, (1, 2), 8, thin=2)
    v, e = fit(build, v, names, photos, (1, 2) if search else (0, 1, 2)); print(name, {k: round(x, 4) for k, x in v.items()}, 'cost', round(e / len(photos), 1), 'widths', [round(float(p.wide), 3) for p in photos])
    draw(build, v, photos, f'fit-out/{name}/grooves.png'); json.dump({p.arg: p.cam.tolist() for p in photos}, open(f'fit-out/{name}/fitcams.json', 'w'))
