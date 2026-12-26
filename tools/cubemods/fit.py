"""Fits a cube puzzle's cuts to photos: python tools/cubemods/fit.py name photo-arg... (as faces.py takes them, poses from cams.json)

Where a cut meets a visible face there is a groove in the photo. The cameras (from the outline) and the cut's numbers are
moved until the lines lie on the grooves: every point of a line should be dark, points beside it should not.
q=1,2 holds the numbers and only places the cameras; o=name writes to another name. Prints the numbers from all photos together and from each alone; writes fit-out/cubemods/fit-<name>.json and .png.
"""
import sys, json, os; sys.path.insert(0, 'tools/cubemods')
import numpy as np, cv2, itertools
from scipy.optimize import least_squares, minimize
from scipy.spatial.transform import Rotation as R
from concurrent.futures import ProcessPoolExecutor
from pose import load, project
N = lambda *v: np.array(v, float) / np.linalg.norm(v)
pl = lambda n, d=0.: (lambda p: p @ N(*n) - d)
ball = lambda c, r: (lambda p: np.linalg.norm(p - np.array(c, float), axis=-1) - r)
def lathe(a, xs, ys):
    a = N(*a)
    def f(p):
        h = p @ a; rho = np.sqrt(np.maximum(0, (p * p).sum(-1) - h * h)); return h - np.interp(rho, xs, ys)
    return f
FACES = [N(0, 1, 0), N(0, -1, 0), N(0, 0, 1), N(0, 0, -1), N(1, 0, 0), N(-1, 0, 0)]
FOUR = [(-1, 1, 1), (1, 1, -1), (1, -1, 1), (-1, -1, -1)]; EIGHT = list(itertools.product((1, -1), repeat=3))
EDGES = [v for v in itertools.product((1, 0, -1), repeat=3) if sum(map(abs, v)) == 2]
SK = [(1, 1, 1), (1, 1, -1), (1, -1, 1), (-1, 1, 1)]; AX = [(1, 0, 0), (0, 1, 0), (0, 0, 1)]
near = lambda f, n, z: (f, lambda p: p @ n > z)
def six(q):
    b = ball((0, 0, 0), np.hypot(1, q[0])); return [(b, None)] + [(pl(v, 1 / 3 ** .5), lambda p, b=b: b(p) > 0) for v in FOUR]
def fission(q):
    out = [(pl(v), None) for v in SK]
    for e in EDGES:
        e = np.array(e, float); w = 1. * (e == 0); inside = lambda p, e=e, w=w: (p @ (e + w) > 1 - 1e-6) & (p @ (e - w) > 1 - 1e-6)
        out.append((pl(e, (1 + q[0]) / 2 ** .5), inside)); out += [(pl(e + s * w, 1 / 3 ** .5), lambda p, e=e, s=s, w=w: (p @ (e - s * w) > 1 - 1e-6) & (p @ e > 1 + q[0])) for s in (1, -1)]
    return out
def crucis(q, skew=True):
    xs = [0, 1, 1.07, 1.18, 1.3, 1.4142, 2]; k = q; ys = [k[0], k[0], *(k[0] + (k[2] - k[0]) * ((x - 1) / .4142) ** k[1] for x in xs[2:6]), k[2]]
    return [(lathe(n, xs, ys), None) for n in FACES] + ([(pl(v), None) for v in SK] if skew else [])
def meilong(q):
    xs = np.linspace(1, 2 ** .5, 24); return [(lathe(n, np.r_[0, xs], np.r_[q[0], q[0] + (1 - q[0]) * (1 - np.sqrt(np.maximum(0, 2 - xs ** 2))) ** q[1]]), None) for n in FACES]
def sheng(q): return [(pl(n, q[0]), None) for n in FACES] + [(ball(np.array(v) * q[1], np.hypot(2 ** .5 * (q[1] - q[0]), 1 - q[1])), None) for v in EIGHT]
clover = lambda q: [(ball(np.array(e) * q[0], q[1]), None) for e in EDGES]
SEVEN = np.array([N(*v) for v in ((1, 0, 0), (0, 1, 0), (0, 0, 1), *SK)])
def ghost(q):
    q = np.r_[q, np.zeros(7 - len(q))]; M = R.from_rotvec(q[:3]); c = q[4:7]; A = M.apply(SEVEN); g = A[0]; B = R.from_rotvec(q[3] * g).apply(A); f = lambda n: (lambda p: (p - c) @ n)
    return [(f(g), None)] + [(f(n), lambda p: (p - c) @ g < 0) for n in A[1:]] + [(f(n), lambda p: (p - c) @ g > 0) for n in B[1:]]
P = {  # name: cuts of the numbers, first guess, sort of photo
 'six': (six, [.62]), 'shattered': (lambda q: [(ball((0, 0, 0), np.hypot(1, q[0])), None)] + [(pl(v, q[1]), None) for v in FOUR], [.7, .577]),
 'ivy': (lambda q: [(ball(np.array(v) * q[0], q[1]), None) for v in FOUR], [1., 2.]), 'maple': (lambda q: [(ball(np.array(v) * q[0], q[1]), None) for v in FOUR] + [(pl(v), None) for v in AX], [1., 1.93]),
 'hyperv': (lambda q: [(pl(v, q[0]), None) for v in FOUR] + [(pl(v), None) for v in AX], [.3]), 'superz': (lambda q: [(pl(v), None) for v in SK + AX], []),
 'clover': (clover, [1., 1.]), 'cloverplus': (lambda q: clover(q) + [(pl(v), None) for v in AX], [1., 1.]),
 'lee': (lambda q: clover(q) + [(pl(v), None) for v in AX] + [(ball(n, q[2]), lambda p, n=n, q=q: sum((np.linalg.norm(p - np.array(e) * q[0], axis=-1) < q[1]).astype(int) for e in EDGES) > 1) for n in FACES], [1., 1., .4]),
 'crucis': (crucis, [.17, 1.5, 0.]), 'crucismix': (lambda q: crucis(q, False), [.17, 1.5, 0.]), 'meilong': (meilong, [.05, 1.]), 'diansheng': (sheng, [.34, 1.]), 'fission': (fission, [.53]),
 'ghost': (ghost, [-1.999, .9294, .4928, .396, .1203, .0095, .1441]),
 'rexo': (lambda q: [(ball(np.array(v) * q[0], q[1]), lambda p, q=q: np.sort(np.abs(p), -1)[..., 1] ** 2 + np.sort(np.abs(p), -1)[..., 0] ** 2 < q[2] ** 2) for v in EIGHT], [.876, 1.402, .7, .0]),
}
G = np.linspace(-.97, .97, 98); VIS = [('z', N(0, 0, 1), N(1, 0, 0), N(0, 1, 0)), ('x', N(1, 0, 0), N(0, 0, -1), N(0, 1, 0)), ('y', N(0, 1, 0), N(1, 0, 0), N(0, 0, -1))]
def lines(name, q, M, most=700):
    """Points where the cuts meet the three faces towards the eye, with a direction square to the line."""
    out, side = [], []; h = 1 - (q[3] if name == 'rexo' else 0)
    for _, o, u, v in VIS:
        X, Y = np.meshgrid(G, G); p = o * h + X[..., None] * u + Y[..., None] * v; pm = p @ M
        for f, when in P[name][0](q):
            g = f(pm); on = when(pm) if when else np.ones(g.shape, bool)
            for ax in (0, 1):
                a, b = (g[:-1], g[1:]) if ax == 0 else (g[:, :-1], g[:, 1:]); r, c = np.where((a > 0) != (b > 0)); t = a[r, c] / (a[r, c] - b[r, c]); r2, c2 = (r + 1, c) if ax == 0 else (r, c + 1); keep = on[r, c] & on[r2, c2]; r, c, r2, c2, t = r[keep], c[keep], r2[keep], c2[keep], t[keep]
                if not len(r): continue
                gx = np.gradient(g, G[1] - G[0], axis=1)[r, c]; gy = np.gradient(g, G[1] - G[0], axis=0)[r, c]; l = np.hypot(gx, gy) + 1e-9; w = np.abs(gy if ax == 0 else gx) / l > .7
                out.append((p[r, c] + t[:, None] * (p[r2, c2] - p[r, c]))[w]); side.append(((gx / l)[:, None] * u + (gy / l)[:, None] * v)[w])
    if not out: return np.zeros((0, 3)), np.zeros((0, 3))
    out, side = np.concatenate(out), np.concatenate(side); i = np.linspace(0, len(out) - 1, min(most, len(out))).astype(int); return out[i], side[i]
def dark_of(im, plain):
    L = im.max(2).astype(np.float32); unit = max(im.shape) / 100.
    if not plain: d = np.clip((105 - cv2.GaussianBlur(L, (0, 0), 1)) / 60, 0, 1)
    else:
        g = cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2LAB), (0, 0), 1).astype(np.float32); k = np.ones((int(unit * 1.6) | 1,) * 2); h = sum(np.maximum(cv2.morphologyEx(g[..., c], cv2.MORPH_BLACKHAT, k), .5 * cv2.morphologyEx(g[..., c], cv2.MORPH_TOPHAT, k)) for c in range(3)); d = np.clip(h / max(8, np.percentile(h, 95)), 0, 1)
    return [cv2.GaussianBlur(d.astype(np.float32), (0, 0), unit * s) for s in (1.6, .8, .45)]
BOX = np.array(list(itertools.product((1., -1.), repeat=3)))[[0, 1, 2, 4, 5, 6, 3]]
def look(D, xy): return cv2.remap(D, xy[:, 0].astype(np.float32).reshape(-1, 1), xy[:, 1].astype(np.float32).reshape(-1, 1), cv2.INTER_LINEAR, borderValue=0).ravel()
def refine(name, q, M, cam, D, w, h, level, cam0, n=12):
    pts, sd = lines(name, q, M); beside = .1
    def res(c):
        a = look(D[level], project(c, pts, w, h)); b = np.maximum(look(D[level], project(c, pts + beside * sd, w, h)), look(D[level], project(c, pts - beside * sd, w, h)))
        if name == 'rexo': return np.r_[(1 - a), .35 * b, 2 * (project(c, BOX, w, h) - project(cam0, BOX, w, h)).ravel(), .3 * (c - cam0)[5:]]
        return np.r_[(1 - a), .35 * b, (c - cam0) * [6, 6, 6, 30, 30, 1, 3] * (12 if name in ('ghost', 'rexo') else 1)]
    if len(pts) < 20: return cam, 9.
    r = least_squares(res, cam, max_nfev=n, x_scale=[.02, .02, .02, .01, .01, .1, .1], diff_step=1e-4) if n else None; c = r.x if n else cam; e = res(c)[:2 * len(pts)]; return c, float(np.sqrt((e ** 2).sum() / len(pts)))
def photo(a, plain):
    J = json.load(open('fit-out/cubemods/cams.json')); q = J[a.split('@')[0]]['arg'].split('@'); im = load(q[0], [float(x) for x in q[1].split(',')] if len(q) > 1 and q[1] else None); return im, np.array(J[q[0]]['cam']), dark_of(im, plain)
GROUP = [m for m in (np.array([[s[i] if j == p[i] else 0 for j in range(3)] for i in range(3)], float) for p in itertools.permutations(range(3)) for s in itertools.product((1, -1), repeat=3)) if np.linalg.det(m) > 0]
def fix(name, q):
    f = P[name][0]; P[name] = (lambda _: f(q), [])
def solve(job):
    """All photos together."""
    name, args, plain, held = job; held is None or fix(name, held); q0 = np.array(P[name][1], float); F = []
    for a in args:
        im, cam, D = photo(a, plain); h, w = im.shape[:2]; best = min(((*refine(name, q0, M, cam, D, w, h, 0, cam, 5), M) for M in (GROUP if name in ('six', 'shattered', 'ivy', 'maple', 'hyperv', 'ghost') else GROUP[:1])), key=lambda x: x[1]); F.append([im, cam, D, best[0], best[2]])
    def total(q, level, n):
        s = 0
        for f in F: h, w = f[0].shape[:2]; c, e = refine(name, q, f[4], f[3], f[2], w, h, level, f[1], n); s += e; f[3] = c if n else f[3]
        return s / len(F)
    q = q0
    for level, step in ((0, .03), (1, .02), (2, .01)) if name == 'ghost' else ((0, .06), (1, .03), (2, .015)):
        total(q, level, 15)
        for _ in range(2):
            if len(q): q = minimize(total, q, args=(level, 0), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([q] + [q + step * np.eye(len(q))[i] * max(1, abs(q[i])) for i in range(len(q))]), maxfev=40 * len(q), xatol=2e-4, fatol=1e-5)).x
            total(q, level, 8)
    return q, total(q, 2, 6), F
def main(name, args, plain=False, held=None, out_as=None):
    jobs = [(name, args, plain, held)] + ([(name, [a], plain, held) for a in args] if len(args) > 1 and held is None else []); held is None or fix(name, held)
    with ProcessPoolExecutor(4) as ex: rs = list(ex.map(solve, jobs))
    q, e, F = rs[0]; txt = [f'{name}: together {np.round(q, 4).tolist()} cost {e:.3f}; alone ' + ' | '.join(f'{np.round(r[0], 3).tolist()} {r[1]:.3f}' for r in rs[1:])]; tiles = []; out = dict(q=q.tolist(), cams={})
    for a, (im, cam0, D, c, M) in zip(args, F):
        h, w = im.shape[:2]; o = im.copy(); pts, _ = lines(name, q, M, 6000); xy = project(c, pts, w, h).round().astype(int)
        for x, y in xy:
            if 0 <= x < w and 0 <= y < h: o[y, x] = (255, 0, 255)
        k = 620 / max(h, w); o = cv2.resize(o, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); t = np.full((620, 620, 3), 255, np.uint8); t[:o.shape[0], :o.shape[1]] = o; tiles.append(t); out['cams'][a] = dict(cam=c.tolist(), M=M.tolist())
    json.dump(out, open(f'fit-out/cubemods/fit-{out_as or name}{"-plain" if plain else ""}.json', 'w')); cv2.imwrite(f'fit-out/cubemods/fit-{out_as or name}{"-plain" if plain else ""}.png', np.hstack(tiles)); print('\n'.join(txt))
if __name__ == '__main__':
    plain = '-p' in sys.argv; a = [x for x in sys.argv[1:] if x != '-p' and x[:2] not in ('q=', 'o=')]; o = dict(x.split('=') for x in sys.argv[1:] if x[:2] in ('q=', 'o=')); main(a[0], a[1:], plain, [float(x) for x in o['q'].split(',') if x] if 'q' in o else None, o.get('o'))
