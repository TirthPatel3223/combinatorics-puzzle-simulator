"""Proportions of flat-faced puzzles with black borders, fitted together with the cameras to several photos at once.

A solid is a function of its proportions that gives faces (unit normals, distances), cuts (cones round an axis: axis, half angle in
radians; or planes: normal, distance) and the border. Every pixel's ray is followed to the solid, and where it lands decides whether it should be
sticker or black. python tools/assorted/fitray.py <solid> [name=value to start from] ; photos and their flags come from photos.json (PHOTOS=0,2 for some of them)."""
import sys, json, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2, itertools
from concurrent.futures import ProcessPoolExecutor
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot
from lay import load, hulls, bright, B, U
from pose import project
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)

DIST = float(os.environ.get('DIST', 7))
def tetra(p):
    """Truncated triakis tetrahedron: 12 pentagons, then 4 hexagons."""
    P = [unit(v) for v in sorted({q for x, y, z in itertools.product((1, -1), repeat=3) if x * y * z > 0 for q in ((p['a'] * x, y, z), (x, p['a'] * y, z), (x, y, p['a'] * z))})]
    H = [unit(v) for v in itertools.product((1, -1), repeat=3) if np.prod(v) < 0]
    return np.array(P + H), np.r_[np.ones(12), np.full(4, p['far'])], [('line', a, (p['pent'], p['pslope'])) for a in P] + ([('fused' if 'fused' in p else 'line', a, (p['hex'], p['hslope'])) for a in H] if 'hex' in p else [])
def tetra_colors(order):
    """One colour for every hexagon and the three pentagons across from it: yellow, then the others in this order."""
    first = [(-1, -1, -1), (-1, 1, 1), (1, -1, 1), (1, 1, -1)]; P, out = tetra(dict(a=3, far=1, pent=1, pslope=1, border=0))[0], []
    for v in P:
        s = np.sign(v); i = abs(v).argmax()
        if abs(v).max() - abs(v).min() > .01: s[i] *= -1
        out.append(order[first.index(tuple(s.astype(int)))])
    return out
def octa(p):
    """Truncated triakis octahedron: 24 pentagons, then 6 octagons."""
    P = [unit(v) for v in sorted({q for x, y, z in itertools.product((1, -1), repeat=3) for q in ((x, y, p['b'] * z), (x, p['b'] * y, z), (p['b'] * x, y, z))})]
    H = [s * np.eye(3)[i] for i in range(3) for s in (1, -1)]
    return np.array(P + H), np.r_[np.ones(24), np.full(6, p['far'])], [('line', a, (p['pent'], p['pslope'])) for a in P] + [('line', a, (p['wheel'], p['wslope'])) for a in H]
Y, G, R_, BL, W, OR = '#f0e000', '#20a040', '#d02030', '#2050c0', '#f0f0f0', '#f07820'
def octa_colors(U_, F, R, D_, B_, L):
    """A pentagon lies between two of the large faces and has the colour of the third one it leans to."""
    side = {(0, 1): R, (0, -1): L, (1, 1): U_, (1, -1): D_, (2, 1): F, (2, -1): B_}; P = octa(dict(b=.4, far=1, pent=1, pslope=1, wheel=1, wslope=1))[0]
    return [side[(int(i), int(np.sign(v[i])))] for v, i in ((v, (abs(v).argmin() if k < 24 else abs(v).argmax())) for k, v in enumerate(P))]
COLORS = {'30': [octa_colors(W, G, R_, Y, BL, OR)], '16': [tetra_colors((Y, G, R_, BL)), tetra_colors((Y, R_, G, BL))], '12': [tetra_colors((Y, G, R_, BL)), tetra_colors((Y, R_, G, BL))]}
SOLIDS = {
    '16': (tetra, dict(a=3., far=.95, pent=.75, pslope=.58, hex=.9, hslope=.45, edge=.05, border=.03), 'dayan-16-axis-hexadecagon'),
    '12': (tetra, dict(a=3., far=.914, pent=.75, pslope=.56, hex=.91, hslope=.39, fused=1, edge=.045, border=.03), 'dayan-12-axis-hexadecagon'),
    '30': (octa, dict(b=.41, far=.89, pent=.481, pslope=1.05, wheel=.757, wslope=.584, edge=.0275, border=.0183), 'dayan-30-axis-hexadecagon'),
}

def corners(N, D):
    out = []
    for i, j, k in itertools.combinations(range(len(N)), 3):
        M = N[[i, j, k]]
        if abs(np.linalg.det(M)) > .02:
            q = np.linalg.solve(M, D[[i, j, k]])
            if (N @ q <= D + 1e-6).all(): out.append(q)
    return np.array(out)

def lands(cam, xy, w, h, N, D):
    """Where the rays through the pixels meet the solid: which do, the points and their faces."""
    R = Rot.from_rotvec(cam[:3]).as_matrix(); f = np.exp(cam[6]) * w; o = R.T @ [0, 0, np.exp(cam[5])]; v = np.c_[(xy[:, 0] - w / 2) / f - cam[3], -(xy[:, 1] - h / 2) / f - cam[4], -np.ones(len(xy))] @ R
    a = v @ N.T; b = D - N @ o; t = b / np.where(abs(a) < 1e-9, 1e-9, a); go = np.where(a < 0, t, -np.inf); out = np.where(a > 0, t, np.inf).min(1); i = go.argmax(1); t0 = go.max(1); hit = t0 < out
    return hit, o + v * t0[:, None], i, out - t0

def clear(q, i, N, D, C):
    """Along the face, from each point to the nearest edge or cut."""
    n = N[i]; best = np.full(len(q), 9.)
    k = n @ N.T; e = (D - q @ N.T) / np.sqrt(np.maximum(1e-4, 1 - k * k)); e[np.arange(len(q)), i] = 9; edge = e.min(1); r = np.linalg.norm(q, axis=1)
    for kind, a, x in C:
        if kind == 'plane': m = np.broadcast_to(a, q.shape); g = q @ a - x
        elif kind in ('line', 'fused'):
            # a straight profile turned round the axis: through the point x[0] radians off the axis at radius 1.1, rising by x[1]
            up = q @ a; out = q - up[:, None] * a; rho = np.linalg.norm(out, axis=1); l = np.hypot(1, x[1]); g = (up - 1.1 * np.cos(x[0]) - x[1] * (rho - 1.1 * np.sin(x[0]))) / l; m = (a - x[1] * out / np.maximum(rho, 1e-9)[:, None]) / l
        else:
            c = q @ a / r; near = np.arccos(np.clip(c, -1, 1)); g = r * np.sin(near - x); s = np.sqrt(np.maximum(1e-9, 1 - c * c)); rad = (q / r[:, None] - c[:, None] * a) / s[:, None]; m = rad * np.cos(x) - a * np.sin(x)
        if kind == 'fused': g = np.where(sum((q @ b - 1.1 * np.cos(y[0]) - y[1] * (np.linalg.norm(q - (q @ b)[:, None] * b, axis=1) - 1.1 * np.sin(y[0])) > 0).astype(int) for j, b, y in C if j == 'line') > 1, g, 9)
        best = np.minimum(best, abs(g) / np.sqrt(np.maximum(1e-2, 1 - (m * n).sum(1) ** 2)))
    return edge, best

def plastic(im):
    """The outline of black plastic with coloured stickers: the largest dark or coloured part, and all others but the shop's mark at the lower right."""
    q = 700 / max(im.shape[:2]); a = cv2.medianBlur(cv2.resize(im, None, fx=q, fy=q, interpolation=cv2.INTER_AREA), 3); h, w = a.shape[:2]; dark = ((a.max(2) < 85) | (a.max(2).astype(int) - a.min(2) > 70)).astype(np.uint8)
    n, lab, st, mid = cv2.connectedComponentsWithStats(dark); big = 1 + st[1:, 4].argmax(); far = max(st[big, 2:4]); keep = [k for k in range(1, n) if k == big or (st[k, 4] > 60 and not (mid[k, 0] > .64 * w and mid[k, 1] > .84 * h) and np.linalg.norm(mid[k] - mid[big]) < .75 * far)]
    y, x = np.where(np.isin(lab, keep)); return (np.c_[x, y] @ U.T).max(0) / q
brd = lambda p: (p['edge'], p['border'])

class Photo:
    def __init__(self, arg, wide=170):
        f, _, flags = arg.partition('!'); f, _, b = f.partition('@'); im = load(B + f, [float(x) for x in b.split(',')] if b else None); k = wide / max(im.shape[:2]); given = flags.split('hull=')[1].split('!')[0] if 'hull=' in flags else None
        s = hulls(im, given)[0][0] if given else plastic(im); im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); self.im = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(float); self.s = s * k; self.h, self.w = im.shape[:2]; self.arg = arg
        v = cv2.max(cv2.max(im[..., 0], im[..., 1]), im[..., 2]).astype(np.float32); lit = np.percentile(v[v < 250], 80); self.L = np.clip((v - 55) / max(20, min(140, .55 * lit) - 55), 0, 1)
        y, x = np.mgrid[:self.h, :self.w]; keep = (np.c_[x.ravel(), y.ravel()] @ U.T <= self.s - 1.2).all(1); self.xy = np.c_[x.ravel(), y.ravel()][keep].astype(float); self.y = self.L.ravel()[keep]; self.lab = self.im.reshape(-1, 3)[keep]; self.size = (self.s + np.roll(self.s, len(U) // 2)).mean() / 2
    def pred(self, cam, S, border, every=1, soft=.03):
        N, D, C = S; xy = self.xy[::every]; hit, q, i, thick = lands(cam, xy, self.w, self.h, N, D); f = np.full(len(xy), -.5)
        if hit.any(): e, c = clear(q[hit], i[hit], N, D, C); f[hit] = np.minimum(e - border[0], c - border[1])
        return np.clip(f / soft + .5, 0, 1), hit
    def res(self, cam, S, V, border, every=1, soft=.03):
        p, hit = self.pred(cam, S, border, every, soft); edge = ((project(cam, V, self.w, self.h) @ U.T).max(0) - self.s) / self.size * 100
        return np.r_[(p - self.y[::every]) / np.sqrt(len(p)) * 6, edge * .02, .05 * (cam[5] - np.log(DIST))]

def start(job):
    """The camera from nothing."""
    arg, S, border, seed, face = job; ph = Photo(arg);
    if face:
        # which of the colours every pixel of a sticker has
        pal = sorted(set(face)); T = cv2.cvtColor(np.array([[[int(c[i:i + 2], 16) for i in (5, 3, 1)] for c in pal]], np.uint8), cv2.COLOR_BGR2LAB).astype(float)[0] * [.4, 1, 1]; kind = ((ph.lab[:, None] * [.4, 1, 1] - T) ** 2).sum(2).argmin(1); own = np.array([pal.index(c) for c in face]); good = ph.y > .6
    def odd(cam, every):
        if not face: return 0
        hit, _, i, _ = lands(cam, ph.xy[::every], ph.w, ph.h, *S[:2]); g = good[::every]; return 12 * ((own[i] != kind[::every]) | ~hit)[g].mean()
    V = corners(*S[:2]); c = np.array([(ph.s[0] - ph.s[len(U) // 2]) / 2, (ph.s[len(U) // 4] - ph.s[3 * len(U) // 4]) / 2]); rad = np.linalg.norm(V, axis=1).mean(); d = DIST; f = ph.size / rad * d / ph.w; best = []
    # VIEW=azimuth,elevation: photos seen from about there, whichever of the cube's 24 ways the colours stand
    turns = Rot.random(4000, random_state=seed)
    if os.environ.get('VIEW'):
        az, el = (float(q) for q in os.environ['VIEW'].split(',')); turns = [Rot.from_euler('yx', [-(az + i), el + j], degrees=True) * g for g in Rot.create_group('O') for i in range(-15, 16, 5) for j in range(-12, 13, 6)]
    for k, R in enumerate(turns):
        cam = np.r_[R.as_rotvec(), (c[0] - ph.w / 2) / (f * ph.w), -(c[1] - ph.h / 2) / (f * ph.w), np.log(d), np.log(f)]; best.append(((ph.res(cam, S, V, border, 7, .12) ** 2).sum() + odd(cam, 11), k, cam))
    out = []
    for e, _, cam in sorted(best, key=lambda t: t[0])[:24]:
        for every, soft, n in ((5, .12, 12), (3, .05, 15)): cam = least_squares(lambda q: ph.res(q, S, V, border, every, soft), cam, max_nfev=n, diff_step=1e-4, x_scale=[.02, .02, .02, .01, .01, .3, .3]).x
        out.append(((ph.res(cam, S, V, border, 2) ** 2).sum() + odd(cam, 3), cam.tolist()))
    return min(out)

def main():
    make, p, name = SOLIDS[sys.argv[1]]; p = {**p, **{k: float(v) for k, v in (a.split('=') for a in sys.argv[2:] if not a.startswith('cams='))}}; args = [a for a in json.load(open('tools/assorted/photos.json'))[name] if 'mono' not in a]; args = [args[int(i)] for i in os.environ['PHOTOS'].split(',')] if os.environ.get('PHOTOS') else args; keys = [k for k in p if k != 'fused']; more = {k: v for k, v in p.items() if k == 'fused'}
    faces = COLORS.get(sys.argv[1], [None])
    known = [a[5:] for a in sys.argv[2:] if a.startswith('cams=')]
    if known: K0 = json.load(open(known[0]))['cams']; got = [(0., K0[a]) for a in args]; faces = [None]
    else:
     with ProcessPoolExecutor(8) as ex: got = list(ex.map(start, [(a, make(p), brd(p), 1, f) for f in faces for a in args]))
    sets = [got[i:i + len(args)] for i in range(0, len(got), len(args))]; k = min(range(len(sets)), key=lambda k: sum(e for e, _ in sets[k])); cams = sets[k]; print('colours', [round(sum(e for e, _ in s), 2) for s in sets]); photos = [Photo(a) for a in args]
    for a, (e, _) in zip(args, cams): print('start', round(e, 3), a[:70])
    x = np.r_[[p[k] for k in keys], np.concatenate([c for _, c in cams])]; K = len(keys)
    def res(x, every=3, soft=.04):
        q = {**more, **dict(zip(keys, x[:K]))}; S = make(q); V = corners(*S[:2]); return np.concatenate([ph.res(x[K + 7 * i:K + 7 * i + 7], S, V, brd(q), every, soft) for i, ph in enumerate(photos)])
    J = np.zeros((1, 1))
    from scipy.sparse import lil_matrix
    for every, soft in ((((4, .16), (4, .09)) if known else ()) + ((3, .05), (2, .03))):
        sizes = [len(ph.res(x[K + 7 * i:K + 7 * i + 7], make(p), corners(*make(p)[:2]), brd(p), every, soft)) for i, ph in enumerate(photos)]; Sp = lil_matrix((sum(sizes), len(x)), dtype=int); Sp[:, :K] = 1; o = 0
        for i, n in enumerate(sizes): Sp[o:o + n, K + 7 * i:K + 7 * i + 7] = 1; o += n
        r = least_squares(res, x, args=(every, soft), jac_sparsity=Sp, diff_step=1e-4, max_nfev=18, x_scale=np.r_[np.full(K, .02), np.tile([.02, .02, .02, .01, .01, .3, .3], len(photos))]); x = r.x
    q = {**more, **dict(zip(keys, x[:K]))}; S = make(q); V = corners(*S[:2]); print({k: round(float(v), 4) for k, v in q.items()}, 'cost', round(r.cost, 4)); rows = []
    for i, ph in enumerate(photos):
        cam = x[K + 7 * i:K + 7 * i + 7]; pr, hit = ph.pred(cam, S, brd(q)); a, b = pr > .5, ph.y > .5; print(f"  dice {2 * (a & b).sum() / (a.sum() + b.sum()):.3f}  {ph.arg[:70]}")
        im = np.zeros((ph.h, ph.w, 3), np.uint8); X = ph.xy.astype(int); im[X[:, 1], X[:, 0]] = np.c_[ph.y * 255, pr * 255, ph.y * 255]; rows.append(cv2.copyMakeBorder(im, 0, 170 - ph.h, 0, 170 - ph.w, cv2.BORDER_CONSTANT))
    cv2.imwrite(f'fit-out/assorted/ray-{sys.argv[1]}.png', cv2.resize(np.hstack(rows), None, fx=3, fy=3, interpolation=cv2.INTER_NEAREST)); json.dump(dict(p=q, cams={a: x[K + 7 * i:K + 7 * i + 7].tolist() for i, a in enumerate(args)}), open(f'fit-out/assorted/ray-{sys.argv[1]}.json', 'w'))

if __name__ == '__main__': main()
