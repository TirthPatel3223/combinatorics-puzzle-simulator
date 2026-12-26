"""Lays the app's final meshes over the photos (after layover.gen.ts): python tools/bandaged/layover.py [part of a name...]
A perspective camera is fitted to every photo, starting from all 24 ways to hold the puzzle. Then each pixel of the photo gets
the colour of the model it is nearest to, as that colour looks on that side in that photo, and the areas are compared colour by
colour. 'wrong' is the same model with its cuts pushed outwards by up to 5% of its size, with its own best camera.
Writes fit-out/bandaged/layover/<n>.png (photo, model, model's edges on the photo) and scores.json."""
import sys, json, os, itertools
import numpy as np, cv2, numba
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot
sys.path.insert(0, 'tools/bandaged'); from photos import P, SAME
from photos_joined import J, view_of, LOOKS; P = P + J
OUT = 'fit-out/bandaged/layover/'; os.makedirs(OUT, exist_ok=True); S = 300

@numba.njit(cache=True)
def raster(q, z, lab, H, W):
    Z = np.zeros((H, W)); L = np.full((H, W), -1, np.int32)
    for t in range(q.shape[0]):
        ax, ay, bx, by, cx, cy = q[t, 0, 0], q[t, 0, 1], q[t, 1, 0], q[t, 1, 1], q[t, 2, 0], q[t, 2, 1]
        D = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
        if D >= -1e-9: continue
        x0, x1 = max(0, int(np.ceil(min(ax, bx, cx)))), min(W - 1, int(np.floor(max(ax, bx, cx)))); y0, y1 = max(0, int(np.ceil(min(ay, by, cy)))), min(H - 1, int(np.floor(max(ay, by, cy))))
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                m = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / D; n = ((y - ay) * (bx - ax) - (x - ax) * (by - ay)) / D
                if m < -1e-6 or n < -1e-6 or m + n > 1 + 1e-6: continue
                d = z[t, 0] + m * (z[t, 1] - z[t, 0]) + n * (z[t, 2] - z[t, 0])
                if d > Z[y, x]: Z[y, x] = d; L[y, x] = lab[t]
    return L

class Mesh:
    def __init__(s, name, wrong=False, swap=None, loose=()):
        J = json.load(open('fit-out/bandaged/mesh' + os.environ.get('SUFFIX', '') + f'/{name}.json')); s.p = (np.array(J['p']).reshape(-1, 3) - J['middle']); s.c = np.array(J['c']); s.colors = J['colors']; s.plastic = J['plastic']; s.paint = J.get('paint'); s.name = name
        if swap: s.c = np.array([swap.get(int(v), int(v)) for v in s.c])  # another specimen of the same puzzle, stickered the other way round
        n = np.cross(s.p[1::3] - s.p[::3], s.p[2::3] - s.p[::3]); ln = np.linalg.norm(n, axis=1); n /= np.maximum(ln, 1e-12)[:, None]; keep = ln > 1e-9
        s.side = np.unique(np.column_stack([np.round(n[keep]).astype(int), np.array(J.get('body', [0] * len(keep)))[keep]]), axis=0, return_inverse=True)  # joined puzzles shade each other, so each has its own lit sides
        s.p = s.p.reshape(-1, 3, 3)[keep].reshape(-1, 3); s.c = s.c[keep]; s.side = s.side[1].ravel()
        if wrong and J.get('centres'):  # joined puzzles: the same bodies, each a fifth too close to the first
            C = np.array(J['centres']); b = np.repeat(np.array(J['body'])[keep], 3); s.p = s.p - .2 * (C - C[0])[b]
        elif wrong: h = np.abs(s.p).max(0); s.p = s.p + .05 * h * np.sin(np.pi * s.p / h)
        s.h = np.abs(s.p).max(); s.loose = []; own = np.array(J.get('piece', [0] * len(keep)))[keep]
        for g in loose: q = J['layers'][g]; u = np.array(q['axis'], float); s.loose.append((np.repeat(np.isin(own, q['pieces']), 3), u / np.linalg.norm(u), np.array(q['centre'], float) - J['middle']))
    def posed(s, angles):
        """The corners with the loose layers turned this far (radians): in some photos a layer is not quite home."""
        p = s.p
        for a, (on, u, o) in zip(angles, s.loose): p = p.copy(); p[on] = Rot.from_rotvec(a * u).apply(p[on] - o) + o
        return p
def view(m, c, size, k=1, flat=False):
    """c: rotation vector, middle x y, log distance, log focal length."""
    q = m.posed(c[7:]) @ Rot.from_rotvec(c[:3]).as_matrix().T; f = np.exp(c[6]); z = np.exp(c[5]) - q[:, 2]; x = np.stack([c[3] + f * q[:, 0] / z, c[4] - f * q[:, 1] / z], 1) * k
    return raster(x.reshape(-1, 3, 2), (1 / z).reshape(-1, 3), np.arange(len(m.c)), size[0] * k, size[1] * k)

def hsv(hexes): return cv2.cvtColor(np.uint8([[[int(h[i:i + 2], 16) for i in (5, 3, 1)] for h in hexes]]), cv2.COLOR_BGR2HSV)[0].astype(int)
def names(hs, dark=75, red=6, lime=36):
    """0 black 1 white 2 red 3 orange 4 yellow 5 green 6 blue"""
    h, s, v = hs[..., 0], hs[..., 1], hs[..., 2]; o = np.select([(v < dark), (s < 70), (h < red) | (h > 168), h < 19, h < lime, h < 92], [0, 1, 2, 3, 4, 5], 6); return o

def base(yaw, pitch, roll=0): return Rot.from_euler('zyx', [roll, yaw, pitch], degrees=True) if False else Rot.from_euler('x', pitch, degrees=True) * Rot.from_euler('y', yaw, degrees=True) * Rot.from_euler('z', roll, degrees=True)
TURNS = [Rot.from_matrix(np.array(m)) for m in {tuple(map(tuple, (np.eye(3)[list(p)] * np.array(sg)[:, None]).round().astype(int))) for p in itertools.permutations(range(3)) for sg in itertools.product((1, -1), repeat=3) if np.linalg.det(np.eye(3)[list(p)] * np.array(sg)[:, None]) > 0}]

FINE = {}; META = {}; BEST = {}
def auto_box(im, more):
    """Box round everything coloured or dark, inside more['in'] when other things are in the photo."""
    h, w = im.shape[:2]; x0, y0, x1, y1 = more.get('in', (.004, .004, .996, .996)); q = cv2.cvtColor(cv2.GaussianBlur(im, (0, 0), w / 500), cv2.COLOR_BGR2HSV); m = ((q[..., 1] > more.get('sat', 90)) & (q[..., 2] > 60)) | (q[..., 2] < more.get('low', 90)); keep = np.zeros_like(m); keep[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)] = True
    ys, xs = np.nonzero(m & keep); a, b = np.percentile(xs, [.2, 99.8]), np.percentile(ys, [.2, 99.8]); return a[0] / w, b[0] / h, a[1] / w, b[1] / h
def prepare(photo, box, more):
    im = cv2.imread('dev-assets/siamese23/' + photo) if '/' in photo else cv2.imread('dev-assets/bandaged42/' + ('web/ph/' if photo.startswith('st_') else 'photos/') + photo + '.jpg')
    trace = np.array(more['outline'], float) / 1400 * im.shape[1] if more.get('outline') else None
    if trace is not None: box = (*(trace.min(0) / im.shape[1::-1]), *(trace.max(0) / im.shape[1::-1]))
    if box is None: box = auto_box(im, more)
    h, w = im.shape[:2]; x0, y0, x1, y1 = (np.array(box) * (w, h, w, h)); pad = .07 * max(x1 - x0, y1 - y0)
    a, b, c, d = [int(round(v)) for v in (max(0, x0 - pad), max(0, y0 - pad), min(w, x1 + pad), min(h, y1 + pad))]; k = S / max(c - a, d - b); im = im[b:d, a:c]; fine = cv2.resize(im, (2 * round((c - a) * k), 2 * round((d - b) * k)), interpolation=cv2.INTER_AREA if k < .5 else cv2.INTER_CUBIC); im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC); FINE[photo] = fine; META[photo] = (a, b, k, w, h); bx = [(x0 - a) * k, (y0 - b) * k, (x1 - a) * k, (y1 - b) * k]
    m = np.full(im.shape[:2], cv2.GC_PR_FGD, np.uint8); r = [int(v) for v in bx]; m[:max(0, r[1] - 4)] = 0; m[r[3] + 4:] = 0; m[:, :max(0, r[0] - 4)] = 0; m[:, r[2] + 4:] = 0
    if more.get('boxed'): fg = None
    elif trace is not None: fg = cv2.fillPoly(np.zeros(im.shape[:2], np.uint8), [np.int32(np.round((trace - (a, b)) * k))], 1) > 0
    else:
        white = (im.min(2) > 243); n, lab = cv2.connectedComponents(white.astype(np.uint8)); rim = np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]]); m[np.isin(lab, rim[rim > 0])] = 0
        try: cv2.grabCut(im, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
        except cv2.error: pass
        fg = ((m == 1) | (m == 3)).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(fg); fg = lab == 1 + np.argmax(st[1:, 4]); fg = cv2.morphologyEx(fg.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9))) > 0
    if fg is not None and more.get('at') and trace is None:  # white stickers inside black rims belong to the puzzle however white they are
        o, _ = cv2.findContours(fg.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); fg = cv2.drawContours(np.zeros(fg.shape, np.uint8), o, -1, 1, -1) > 0
    if fg is not None and not more.get('hollow'):  # a cube is convex: this gives back white faces that melt into a white background
        o, _ = cv2.findContours(fg.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); fg = cv2.fillConvexPoly(np.zeros(fg.shape, np.uint8), cv2.convexHull(np.vstack(o)), 1) > 0
    ok = np.ones(im.shape[:2], bool)
    for q in more.get('hide', ()): cv2.fillPoly(o := ok.astype(np.uint8), [np.int32([[(u * w - a) * k, (v * h - b) * k] for u, v in q])], 0); ok = o > 0
    return im, fg, ok, bx

def fit(m, im, fg, ok, bx, yaw, pitch, more, start=None, OUTLINE=1.5, photo=None):
    size = im.shape[:2]; cls = names(hsv(m.colors)); body = names(hsv([m.plastic]))[0]; own = np.where(m.c >= 0, cls[np.maximum(m.c, 0)], 0 if body == 0 else body); own = np.where(m.c == -3, 0, own)
    ph = names(cv2.cvtColor(cv2.GaussianBlur(im, (0, 0), .8), cv2.COLOR_BGR2HSV).astype(int), more.get('dark', 75), more.get('red', 6), more.get('lime', 36)); K = [k for k in range(7) if k in own]
    def maps(L, sil, w): return [cv2.GaussianBlur(((L == k) & sil).astype(np.float32), (0, 0), w) for k in K] + [cv2.GaussianBlur(sil.astype(np.float32), (0, 0), w) * OUTLINE]
    def target(w): return maps(ph, fg if fg is not None else np.ones(size, bool), w)
    F0 = 3.4 * S * more.get('near', 1); region = None; r0 = None
    if more.get('corners'):  # four corners read off the photo give a first camera and the part of the photo to compare
        a, b, k, W, H = META[photo]; B = np.array([((u * W - a) * k, (v * H - b) * k) for u, v in more['corners']]); A = m.h * np.array([(-1, 1, 1), (-1, 1, -1), (1, 1, 1), (-1, -1, 1)], float)
        def lay(c, q): q = q @ Rot.from_rotvec(c[:3]).as_matrix().T; z = np.exp(c[5]) - q[:, 2]; return np.stack([c[3] + np.exp(c[6]) * q[:, 0] / z, c[4] - np.exp(c[6]) * q[:, 1] / z], 1)
        r0 = min((least_squares(lambda c: np.r_[(lay(c, A) - B).ravel(), 10 * (c[6] - np.log(F0))], np.r_[base(y, 25).as_rotvec(), size[1] / 2, size[0] / 2, np.log(F0 * 3.5 * m.h / size[0]), np.log(F0)]) for y in (20, 45, 65)), key=lambda r: r.cost).x
        C = m.h * np.array(list(itertools.product((1, -1), repeat=3)), float); region = np.zeros(size, np.float32); cv2.fillConvexPoly(region, cv2.convexHull(np.float32(lay(r0, m.h * np.array(list(itertools.product((1, -1), repeat=3)), float)))).astype(np.int32), 1.)
    def res(c, T, w, st):
        t = view(m, c, size); sil = t >= 0; M = maps(np.where(sil, own[np.maximum(t, 0)], -1), sil, w); g = ok.astype(np.float32)
        if region is not None: g = g * region; M, T = M[:-1], T[:-1]
        elif fg is None and more.get('full'): q = np.zeros(size, np.float32); q[int(bx[1]):int(bx[3]), int(bx[0]):int(bx[2])] = 1; g = g * q; M, T = M[:-1], T[:-1]
        elif fg is None: g = g * cv2.GaussianBlur(sil.astype(np.float32), (0, 0), 1); M, T = M[:-1], T[:-1]
        out = [((a - b) * g)[::st, ::st].ravel() for a, b in zip(M, T)]
        if region is not None: out.append(((q := lay(c, C)) - (o := lay(r0, C))[np.argmin(((q[:, None] - o) ** 2).sum(2), 1)]).ravel() * np.sqrt(sum(map(len, out)) * 1.5e-6))
        return np.concatenate(out)
    def optimise(c, ws, n):
        for w in ws:
            T = target(w); st = max(2, int(w)); d = np.array([.012, .012, .012, 1.5, 1.5, .012, .03] + [.03] * (len(c) - 7)) * max(.5, min(2, w / 4)); lam = 1e-2; r = res(c, T, w, st); e = r @ r
            for _ in range(n):
                J = np.stack([(res(c + d * (np.arange(len(c)) == i), T, w, st) - res(c - d * (np.arange(len(c)) == i), T, w, st)) / 2 for i in range(len(c))], 1); A, g = J.T @ J, J.T @ r; better = False
                prior = np.zeros(len(c)); prior[6] = (.0003 if more.get('at') else .002) * len(r) * d[6] ** 2 * 4; A[6, 6] += prior[6]; g[6] += prior[6] * (c[6] - np.log(F0)) / d[6]
                for _ in range(5):
                    s = -np.linalg.solve(A + lam * np.diag(np.diag(A) + 1e-9), g); c2 = c + d * np.clip(s, -6, 6); r2 = res(c2, T, w, st); e2 = r2 @ r2
                    if e2 < e: better = e - e2 > 1e-4 * e; c, r, e = c2, r2, e2; lam *= .3; break
                    lam *= 5
                if not better: break
        return c, e
    def begin(R):
        q = m.p[::5] @ R.as_matrix().T; dist = F0 * max(np.ptp(q[:, 0]) / (bx[2] - bx[0]), np.ptp(q[:, 1]) / (bx[3] - bx[1])); z = dist - q[:, 2]; u, v = F0 * q[:, 0] / z, -F0 * q[:, 1] / z
        k = max(np.ptp(u) / (bx[2] - bx[0]), np.ptp(v) / (bx[3] - bx[1])); dist *= k; return np.r_[R.as_rotvec(), (bx[0] + bx[2]) / 2 - (u.max() + u.min()) / 2 / k, (bx[1] + bx[3]) / 2 - (v.max() + v.min()) / 2 / k, np.log(dist), np.log(F0)]
    if start is None and more.get('points'):  # corners read off the photo by hand, in pixels of a sheet at 0.7
        A = np.array([a for a, _ in more['points']], float); B = np.array([b for _, b in more['points']], float) / 1.4
        def off(c): q = A @ Rot.from_rotvec(c[:3]).as_matrix().T; z = np.exp(c[5]) - q[:, 2]; return np.r_[c[3] + np.exp(c[6]) * q[:, 0] / z - B[:, 0], c[4] - np.exp(c[6]) * q[:, 1] / z - B[:, 1], 3 * (c[6] - np.log(F0))]
        fits = [least_squares(off, np.r_[(Rot.from_euler('x', p, degrees=True) * Rot.from_euler('y', y, degrees=True) * Rot.from_euler('z', 45, degrees=True)).as_rotvec(), size[1] / 2, size[0] / 2, np.log(F0 * 8 / size[0]), np.log(F0)]) for y in (-25, 25) for p in (-10, 10)]
        best = min(fits, key=lambda r: r.cost); print('corner points off by', np.round(np.abs(best.fun[:-1]).max(), 1), 'px'); start = best.x
    if start is None and more.get('corners'):
        T = target(5); tries = []
        N = dict(U=(0, 1, 0), D=(0, -1, 0), R=(1, 0, 0), L=(-1, 0, 0), F=(0, 0, 1), B=(0, 0, -1)); h = more.get('hold')
        for t in TURNS:
            if h and (t.apply(N[h[0]])[1] < .9 or t.apply(N[h[1]])[0] > -.9): continue
            c = r0.copy(); c[:3] = (Rot.from_rotvec(r0[:3]) * t).as_rotvec(); r = res(c, T, 5, 5); tries.append((r @ r, c))
        tries.sort(key=lambda q: q[0]); start = min((optimise(c, (6,), 8) for _, c in tries[:3]), key=lambda q: q[1])[0]
    def refine(c):
        """Fits again with the photo sorted by the colours it has where the model lies now, not by fixed limits of hue."""
        nonlocal own, ph, K, OUTLINE
        lb = cv2.cvtColor(cv2.GaussianBlur(im, (0, 0), .6), cv2.COLOR_BGR2LAB).astype(np.float32); lb[..., 0] *= .6; own = np.where(m.c == -3, -1, m.c); body = fg if fg is not None else np.ones(size, bool)
        c = np.r_[c, np.zeros(7 + len(m.loose) - len(c))]
        for w in ((6, 3), (3, 1.5), (2, 1.2)):
            t = view(m, c, size); lab = np.where(t >= 0, own[np.maximum(t, 0)], -9); side = np.where(t >= 0, m.side[np.maximum(t, 0)], 0); keys = []; mids = []
            for col in np.unique(lab[lab > -9]):
                for sd in (np.unique(side[lab == col]) if col >= 0 else [None]):
                    a = (lab == col) & ok & body & (True if sd is None else side == sd)
                    if a.sum() < .006 * (lab > -9).sum(): continue
                    e = cv2.erode(a.astype(np.uint8), np.ones((3, 3))) > 0; keys.append(col); mids.append(np.median(lb[e if e.sum() > 20 else a], 0))
            ph = np.array(keys)[np.argmin(((lb[:, :, None] - np.array(mids)) ** 2).sum(3), 2)]; K = sorted(set(keys)); c = optimise(c, w, 15)[0]
        return c
    if start is not None: return refine(optimise(start, (3, 1.5), 10)[0]) if more.get('at') else optimise(start, (3, 1.5), 10)[0]
    if more.get('tri'): R0 = [Rot.from_matrix(np.stack([np.cross(u, f), u, f])) for f in [np.array([1, 1, 0]) / 2 ** .5] for u in [np.array([1, -1, 0]) / 2 ** .5, np.array([-1, 1, 0]) / 2 ** .5]]; cand = [base(yaw, pitch) * a * b for a in R0 for b in TURNS]
    elif more.get('tetra'): cand = [base(yaw, pitch)]
    elif more.get('at'): V = view_of(*more['at']); cand = [base(a, b, 0) * Rot.from_euler('z', c, degrees=True) * V for a in (-14, 0, 14) for b in (-12, 0, 12) for c in (-10, 0, 10)]
    elif more.get('search'): cand = [base(a, b, r) * t for t in TURNS for r in (0, 90) for a in (0, 15, 30, 45) for b in (-10, 5, 20, 35)]
    elif more.get('plain'): cand = [base(yaw + d, pitch + e, more.get('roll', 0)) for d in (-12, -4, 4, 12) for e in (-10, 0, 10)]
    elif more.get('yaws'): cand = [base(a, pitch, more.get('roll', 0)) * t for t in TURNS for a in more['yaws']]
    else: cand = [base(yaw + dy, pitch + dp, more.get('roll', 0)) * b for b in TURNS for dy in (-8, 8) for dp in (0,)]
    if more.get('hold'):  # the faces on top and on the left of the photo
        N = dict(U=(0, 1, 0), D=(0, -1, 0), R=(1, 0, 0), L=(-1, 0, 0), F=(0, 0, 1), B=(0, 0, -1)); t, l = more['hold']; cand.sort(key=lambda R: -(R.apply(N[t])[1] + R.apply(N[l]) @ [-.7, 0, .7])); cand = cand[:2]
    if more.get('front'): cand = [R for R in cand if R.apply(dict(U=(0, 1, 0), F=(0, 0, 1))[more['front']])[2] > .7]
    ws = more.get('ws', (6,)); T = target(max(5, ws[0])); sc = sorted(((lambda r: r @ r)(res(begin(R), T, max(5, ws[0]), 5)), i) for i, R in enumerate(cand)); best = None
    for _, i in sc[:more.get('tries', 4)]:
        c, e = optimise(begin(cand[i]), ws, 8)
        if best is None or e < best[1]: best = (c, e)
    c = optimise(best[0], (6, 4, 2) if more.get('at') else (4, 2, 1.2), 15 if more.get('at') else 12)[0]; return refine(c) if more.get('at') else c

def score(m, c, im, fg, ok, photo, k=2):
    size = im.shape[:2]; t = view(m, c, size, k); lab = np.where(t >= 0, m.c[np.maximum(t, 0)], -9); side = np.where(t >= 0, m.side[np.maximum(t, 0)], 0); lab[lab == -3] = -1
    big = FINE[photo]; big = big if big.shape[:2] == lab.shape else cv2.resize(big, lab.shape[::-1]); lb = cv2.cvtColor(big, cv2.COLOR_BGR2LAB).astype(np.float32); lb[..., 0] *= .6
    F = cv2.resize((fg if fg is not None else t[::k, ::k] >= 0).astype(np.uint8), (size[1] * k, size[0] * k), interpolation=cv2.INTER_NEAREST) > 0; G = cv2.resize(ok.astype(np.uint8), (size[1] * k, size[0] * k), interpolation=cv2.INTER_NEAREST) > 0
    keys = []; mids = []
    for col in np.unique(lab[lab > -9]):
        for sd in (np.unique(side[lab == col]) if col >= 0 else [None]):
            a = (lab == col) & G & (True if sd is None else side == sd); 
            if a.sum() < .012 * (lab > -9).sum(): continue
            e = cv2.erode(a.astype(np.uint8), np.ones((5, 5))) > 0; a = e if e.sum() > 30 else a; keys.append(col); mids.append(np.median(lb[a], 0))
    if m.paint: mids = [np.float32([12, 128, 128]) if q == -1 else v for q, v in zip(keys, mids)]  # its seams are not black plastic but shade
    one = lambda v: SAME.get(m.name, {}).get(int(v), int(v)); keys = [one(v) for v in keys]; lab = np.vectorize(one)(lab)
    keys = np.array(keys); mids = np.array(mids); near = keys[np.argmin(((lb[:, :, None] - mids) ** 2).sum(3), 2)]; near[~F] = -9
    A = (lab >= 0) & G; B = (near >= 0) & G; hit = (A & B & (lab == near)).sum(); d = 2 * hit / (A.sum() + B.sum()); sil = 2 * ((lab > -9) & F & G).sum() / (((lab > -9) & G).sum() + (F & G).sum())
    pal = np.array([[int(h[i:i + 2], 16) for i in (5, 3, 1)] for h in m.colors + [m.plastic]], np.uint8); pic = np.full((*t.shape, 3), 255, np.uint8); on = lab > -9; pic[on] = pal[lab[on]]
    idx = np.where(on, lab * 100 + side, -999); edge = (idx != np.roll(idx, 1, 0)) | (idx != np.roll(idx, 1, 1)); over = big.copy(); over[edge] = (255, 0, 255); blend = cv2.addWeighted(big, .5, pic, .5, 0); panels = [big, pic, blend, over]
    if os.environ.get('DIAG'):  # green: same colour, red: only in the model, blue: only in the photo, yellow: another colour
        e = np.full((*t.shape, 3), 235, np.uint8); e[on] = 60; e[A & B & (lab == near)] = (90, 170, 60); e[A & ~B] = (60, 60, 230); e[B & ~A] = (230, 120, 40); e[A & B & (lab != near)] = (0, 220, 240); panels = [big, pic, e]
    return d, sil, np.hstack(panels)

OLD = {r.get('key', f"{r['photo']}|{r['name']}|0"): r for r in json.load(open(OUT + 'scores.json'))} if os.path.exists(OUT + 'scores.json') else {}
def cuts(m, c, im, k=2):
    """How much darker the photo is along the model's cuts than next to them, in grey levels."""
    size = im.shape[:2]; t = view(m, c, size, k); lab = np.where(t >= 0, m.c[np.maximum(t, 0)], -9); seam = (lab < 0) & (lab > -9); g = cv2.cvtColor(cv2.resize(im, (size[1] * k, size[0] * k), interpolation=cv2.INTER_CUBIC), cv2.COLOR_BGR2GRAY)
    inner = cv2.erode((lab > -9).astype(np.uint8), np.ones((13, 13))) > 0; dark = cv2.morphologyEx(g, cv2.MORPH_BLACKHAT, np.ones((15, 15))).astype(float); return dark[seam & inner].mean() - dark[~seam & inner].mean() if (seam & inner).any() else 0.
def one(n):
    name, photo, box, yaw, pitch, *more = P[n]; FAST = os.environ.get('SUFFIX') or os.environ.get('HOLD'); more = more[0] if more else {}; key = f"{photo}|{name}|{int(bool(more.get('corners')))}"
    if more.get('at') and 'near' not in more:  # a photo taken from close by looks different: also try with a shorter lens
        both = [fit_one(n, dict(more, near=k)) for k in ((1,) if FAST else more.get('lens', (1, .45)))]; return max(both, key=lambda r: r['right'])
    return fit_one(n, more)
def fit_one(n, more):
    name, photo, box, yaw, pitch, *_ = P[n]; FAST = os.environ.get('SUFFIX') or os.environ.get('HOLD'); key = f"{photo}|{name}|{int(bool(more.get('corners')))}"
    im, fg, ok, bx = prepare(photo, box, more); name += os.environ.get('TRY', ''); m = Mesh(name, False, more.get('swap'), more.get('loose', ())); old = OLD.get(key) if not os.environ.get('FRESH') else None; old = np.array(old['cam']) if old and old.get('v', 0) == more.get('v', 0) else None
    # The camera is not what is being judged: with a stronger and a weaker outline, whichever fits better.
    fits = [old] if FAST and old is not None else ([] if old is None else [old]) + [fit(m, im, fg, ok, bx, yaw, pitch, more, old, o, photo) for o in ((1.5, .15) if more.get('at') else (1.5, .5) if fg is not None else (1.5,))]
    (d, sil, pic), c = max(((score(m, c, im, fg, ok, photo), c) for c in fits), key=lambda q: q[0][0])
    if not FAST and d > BEST.get(n, 0): BEST[n] = d; cv2.imwrite(OUT + ('d' if os.environ.get('DIAG') else '') + f'{n:02d}.png', pic)
    row = dict(n=n, name=name, photo=photo, right=round(float(d), 4), cuts=round(float(cuts(m, c, im)), 1), outline=round(float(sil), 4), wrong=0)
    if FAST or os.environ.get('NOWRONG'): return dict(row, key=key, cam=[round(float(v), 4) for v in c], v=more.get('v', 0))
    w = Mesh(name, True, more.get('swap'), more.get('loose', ())); dw, cw = max(((score(w, cw, im, fg, ok, photo)[0], cw) for cw in (fit(w, im, fg, ok, bx, yaw, pitch, more, c, o, photo) for o in ((1.5, .5) if fg is not None else (1.5,)))), key=lambda q: q[0])
    return dict(row, key=key, wrong=round(float(dw), 4), cuts_wrong=round(float(cuts(w, cw, im)), 1), cam=[round(float(v), 4) for v in c], boxed=bool(more.get('boxed')), v=more.get('v', 0))

if __name__ == '__main__':
    from multiprocessing import Pool
    cv2.setNumThreads(1); todo = [i for i, p in enumerate(P) if (os.environ.get('OLD') or '/' in p[1]) and (not sys.argv[1:] or any(a in p[0] + ' ' + p[1] + (' boxed' if len(p) > 5 and p[5].get('boxed') else '') for a in sys.argv[1:]))]
    with Pool(min(11, max(1, len(todo)))) as pool: rows = pool.map(one, todo, chunksize=1)
    f = OUT + 'scores.json'; old = {r['n']: r for r in json.load(open(f))} if os.path.exists(f) else {}; old.update({r['n']: r for r in rows}); json.dump([old[k] for k in sorted(old)], open(f, 'w')) if not (os.environ.get('SUFFIX') or os.environ.get('HOLD')) else None if os.environ.get('HOLD') else json.dump(rows, open('fit-out/bandaged/border' + os.environ['SUFFIX'] + '.json', 'w'))
    for r in rows: print(f"{r['n']:3d} {r['name'][:34]:34s} {r['photo'][-28:]:28s} dice {r['right']:.3f} wrong {r['wrong']:.3f} outline {r['outline']:.3f}" + (f" cuts {r['cuts']:.0f} wrong {r['cuts_wrong']:.0f}" if 'cuts_wrong' in r else ''))
