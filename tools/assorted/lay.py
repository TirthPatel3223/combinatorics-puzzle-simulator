"""Lays the app's FINAL meshes over photos: python tools/assorted/lay.py [id...]  (after layover.gen.ts)

photos.json lists every puzzle's photos ("file" or "file@x0,y0,x1,y1" for a crop, with "!mono" for a stickerless one and "!turn"
for one whose colours are not to be trusted, "!pale" for coloured stickers on white plastic, "!hull=x,y;x,y" for an outline given
by hand as shares of the picture, "!round" for a ball, "!cam=" and seven numbers to start from a camera found by fitray.py or fitparts.py, (or FIT=1 before the command: groovefit.py's cameras), "!after=U R:5" for moves made or layers standing some degrees off on the photo). The camera (7 numbers) is found from nothing: many directions are tried against the
photo's outline, the best ones refined, and the one is kept whose stickers lie on the photo's. Only the camera moves, never the model.
Writes fit-out/<id>/layover.png (photo, model, model's lines on the photo) and scores.json. Dice against the photo:
  outline   the puzzle against the background (hulls)
  stickers  coloured against black inside the outline, and the same for every family of pieces alone
  faces     every visible face by its colour (stickerless ones)
  lines     share of the lines that have one in the other picture within 2 px
`wrong` is the same puzzle with every cut moved by 0.05 of a half edge, under the same camera."""
import sys, json, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.stdout.reconfigure(encoding="utf-8")
import numpy as np, cv2
from concurrent.futures import ProcessPoolExecutor
from scipy.optimize import least_squares
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Rot
from pose import load, project, outline
from layover import render, dice
B = 'dev-assets/misc41/'
CUBE = [g.as_matrix() for g in Rot.create_group('O')]
N = 72; T = np.arange(N) * 2 * np.pi / N; U = np.c_[np.cos(T), np.sin(T)]
OUT = 'fit-out/assorted'

def points(mesh, n=5000, out=False):
    """Points of the outside with normals and paint, and the vertices that can lie on the outline."""
    rng = np.random.default_rng(1); T3, C = [], []
    for b in mesh:
        if b['i']: p = np.array(b['p']).reshape(-1, 3); t = np.array(b['i']).reshape(-1, 3); T3.append(p[t]); C.append(np.array(b['c'])[t[:, 0]])
    T3, C = np.concatenate(T3), np.concatenate(C); X = np.cross(T3[:, 1] - T3[:, 0], T3[:, 2] - T3[:, 0]); a = np.linalg.norm(X, axis=1); X = X / np.maximum(a, 1e-12)[:, None]
    hull = np.unique(T3.reshape(-1, 3).round(3), axis=0); far = np.unique(np.concatenate([(hull @ Rot.random(150, random_state=k).apply([0, 0, 1]).T).argmax(0) for k in range(8)]))
    use = np.ones(len(T3), bool)
    if out:
        # What lies deep inside may be hidden from the camera: only what is near the hull tells where the thing is.
        from scipy.spatial import ConvexHull
        E = np.unique(ConvexHull(hull[far]).equations.round(4), axis=0); m = T3.mean(1); use = (m @ E[:, :3].T + E[:, 3]).max(1) > -.04 * np.linalg.norm(hull, axis=1).max()
    out = {}
    for on in (True, False):
        w = a * ((C >= 0) == on) * use; w = w if w.sum() else a; i = rng.choice(len(T3), n, p=w / w.sum()); u = np.sort(rng.random((n, 2)), 1); out[on] = (T3[i, 0] * u[:, :1] + T3[i, 1] * (u[:, 1:] - u[:, :1]) + T3[i, 2] * (1 - u[:, 1:]), X[i], C[i])
    return out, hull[far]

def seams(mesh, n=60000):
    """Points of the outside beside a groove: another piece starts within a hair."""
    rng = np.random.default_rng(2); T3, W = [], []
    for k, b in enumerate(mesh):
        if b['i']: p = np.array(b['p']).reshape(-1, 3); t = np.array(b['i']).reshape(-1, 3); q = p[t]; v = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); m = q.mean(1); q = q[(v * m).sum(1) > .55 * np.linalg.norm(v, axis=1) * np.linalg.norm(m, axis=1)]; T3.append(q); W.append(np.full(len(q), k))
    T3, W = np.concatenate(T3), np.concatenate(W); X = np.cross(T3[:, 1] - T3[:, 0], T3[:, 2] - T3[:, 0]); a = np.linalg.norm(X, axis=1); X = X / np.maximum(a, 1e-12)[:, None]
    i = rng.choice(len(T3), n, p=a / a.sum()); u = np.sort(rng.random((n, 2)), 1); P = T3[i, 0] * u[:, :1] + T3[i, 1] * (u[:, 1:] - u[:, :1]) + T3[i, 2] * (1 - u[:, 1:]); W, X = W[i], X[i]; tree = cKDTree(P); Q, Y = [], []
    for j, near in enumerate(tree.query_ball_point(P[:30000], .035)):
        o = [q for q in near if W[q] != W[j]]
        if o: q = min(o, key=lambda q: ((P[q] - P[j]) ** 2).sum()); Q.append((P[q] + P[j]) / 2); Y.append(X[j])
    return np.array(Q), np.array(Y)

def grooves(im, w):
    """Thin lines of a stickerless puzzle, darker or lighter than both sides, as strong on white as on blue."""
    G = cv2.cvtColor(im, cv2.COLOR_BGR2LAB); n = max(9, w // 70 | 1); hat = sum(np.maximum(cv2.morphologyEx(G[..., q], cv2.MORPH_BLACKHAT, np.ones((n, n))), .5 * cv2.morphologyEx(G[..., q], cv2.MORPH_TOPHAT, np.ones((n, n)))).astype(np.float32) * (1, .6, .6)[q] for q in range(3)); s = w / 25; return np.minimum(hat / (np.sqrt(cv2.GaussianBlur(hat * hat, (0, 0), s)) + 1.2), 3) / 3

def hulls(im, given=None):
    """Convex outlines the thing on the photo may have, by several ways of telling it from the backdrop."""
    h, w = im.shape[:2]
    if given: H = np.array([[float(c) for c in q.split(',')] for q in given.split(';')]) * [w, h]; return [((H @ U.T).max(0), H)]
    mask, dark = outline(im); white = (im.min(2) < 225).astype(np.uint8); found = []
    for m in (mask, dark, mask | dark, white, outline(im, thr=45)[0]):
        for c in (3, 9):
            m2 = cv2.morphologyEx(cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), cv2.MORPH_CLOSE, np.ones((c, c), np.uint8)); n, lab, st, _ = cv2.connectedComponentsWithStats(m2)
            if n < 2 or st[1:, 4].max() < w * h / 40: continue
            q = max(cv2.findContours((lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea); H = cv2.convexHull(q)[:, 0].astype(float); s = (H @ U.T).max(0)
            if (H.min() <= 1 and H[:, 0].max() >= w - 2): continue
            if all(np.abs(s - o).max() > 2 for o, _ in found): found.append((s, H))
    return found

def silhouettes(shell, s, w, h, want):
    """Cameras whose outline has the support function s, best first."""
    R0 = Rot.random(1500, random_state=3); c = np.array([(s[0] - s[N // 2]) / 2, (s[N // 4] - s[3 * N // 4]) / 2]); size = (s + np.roll(s, N // 2)).mean() / 2; s0 = s - U @ c; rad = np.linalg.norm(shell, axis=1).max(); dist = 5.5 * rad
    Q = np.einsum('rij,pj->rpi', R0.as_matrix(), shell); z = dist - Q[..., 2]; X = np.stack([Q[..., 0] / z, -Q[..., 1] / z], -1); S = (X @ U.T).max(1)
    M = np.stack([np.broadcast_to(U[:, 0], S.shape), np.broadcast_to(U[:, 1], S.shape), S], -1); A = np.einsum('rni,rnj->rij', M, M); b = np.einsum('rni,n->ri', M, s0); k = np.linalg.solve(A + 1e-9 * np.eye(3), b[..., None])[..., 0]; e = np.sqrt(((np.einsum('rni,ri->rn', M, k) - s0) ** 2).mean(1)) / size
    out = []
    for i in np.argsort(e)[:60]:
        f = k[i, 2]; q = np.r_[R0[i].as_rotvec(), (c[0] + k[i, 0] - w / 2) / f, -(c[1] + k[i, 1] - h / 2) / f, np.log(dist), np.log(f / w)]
        def res(v): return np.r_[((project(v, shell, w, h) @ U.T).max(0) - s) / size * 100, 4 * (v[5] - np.log(dist))]
        r = least_squares(res, q, loss='soft_l1', f_scale=.6, max_nfev=12, diff_step=1e-4, x_scale=[.05, .05, .05, .01, .01, .3, .3]); out.append((r.cost, r.x))
    out.sort(key=lambda t: t[0]); keep = []
    for c0, v in out:
        if c0 > out[0][0] * 3 + 6: break
        if all((Rot.from_rotvec(v[:3]) * Rot.from_rotvec(o[:3]).inv()).magnitude() > .06 for _, o in keep): keep.append((c0, v))
    return keep[:want]

def seen(cam, P, X): r = Rot.from_rotvec(cam[:3]); q = r.apply(P); n = r.apply(X); e = np.array([0, 0, np.exp(cam[5])]); return ((e - q) * n).sum(1) > .15 * np.linalg.norm(e - q, axis=1)
def bright(im, pale):
    """High on stickers, low on the plastic between them; on white plastic it is the colour that tells."""
    p = cv2.medianBlur(im, 3)
    if not pale: return p.max(2).astype(np.float32)
    if not isinstance(pale, bool):
        # Plastic of a known colour: how far each spot is from it, shade counting less than hue.
        d = cv2.cvtColor(p, cv2.COLOR_BGR2LAB).astype(np.float32) - cv2.cvtColor(np.array([[[int(pale[i:i + 2], 16) for i in (4, 2, 0)]]], np.uint8), cv2.COLOR_BGR2LAB).astype(np.float32)[0, 0]
        return np.minimum(4 * np.sqrt((.29 * d[:, :, 0]) ** 2 + d[:, :, 1] ** 2 + d[:, :, 2] ** 2), 249)
    return np.minimum(3.2 * (p.max(2).astype(np.float32) - p.min(2)), 249)
def look(A, xy): return cv2.remap(A, xy[:, 0].astype(np.float32).reshape(-1, 1), xy[:, 1].astype(np.float32).reshape(-1, 1), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).reshape(len(xy), -1)

def posed(M, arg):
    """The mesh with its pieces where they are on that photo."""
    at = M.get('poses', {}).get(arg)
    if at:
        for kind in ('right', 'wrong'):
            for b, m in zip(M[kind] or [], at): b['p'] = (np.array(b['p']).reshape(-1, 3) @ np.array(m).reshape(3, 3).T).ravel().tolist()
        M['group'] = []
    if '!ends=' in arg:
        # A stickerless prism whose layers beyond this height are moulded in the colours of its ends (the first two).
        high = float(arg.split('!ends=')[1].split('!')[0])
        for kind in ('right', 'wrong'):
            for b in M[kind] or []:
                y = np.array(b['p']).reshape(-1, 3)[:, 1]; c = np.array(b['c']); k = len(M['colors']) // 2
                if np.abs(y).min() > high - .06: b['c'] = np.where(c >= k, k, 0).__add__(int(y[0] < 0)).tolist()
    return M

def one(job):
    try: return lay(job)
    except Exception as e: return *job, None, f'{type(e).__name__}: {e}'

def lay(job):
    name, arg = job; cv2.setNumThreads(1); f, _, flags = arg.partition('!'); fit = f'fit-out/{name}/fitcams.json'; found = json.load(open(fit)).get(arg) if os.environ.get('FIT') and os.path.exists(fit) else None; flags += '!cam=' + ','.join(map(str, found)) if found and 'cam=' not in flags else ''; f, _, b = f.partition('@'); im = load(f if f.startswith('dev-assets/') else B + f, [float(x) for x in b.split(',')] if b else None); h, w = im.shape[:2]; mono = 'mono' in flags; pale = flags.split('like=')[1].split('!')[0] if 'like=' in flags else 'pale' in flags; turned = 'turn' in flags; given = flags.split('hull=')[1].split('!')[0] if 'hull=' in flags else None
    plain = f'{OUT}/mesh/{name}.plain.json'; own = f'{OUT}/mesh/{name}.stickered.json' if 'stickers' in flags else plain if mono and os.path.exists(plain) else f'{OUT}/mesh/{name}.json'; M = posed(json.load(open(own)), arg); pts, shell = points(M['right'], out='outside' in flags); lab = cv2.cvtColor(cv2.medianBlur(im, 3), cv2.COLOR_BGR2LAB).astype(np.float32); u = max(h, w) / 100
    soft = cv2.GaussianBlur(lab, (0, 0), .35 * u); v = bright(im, pale); lit = np.percentile(v[v < 250], 80) if (v < 250).any() else 200; mask = np.clip((v - 60) / max(20, min(150, .6 * lit) - 60), 0, 1); L = [cv2.GaussianBlur(mask, (0, 0), s * u) for s in (1.4, .6, .3)]
    starts = [(e, c, s) for s, H in hulls(im, given) for e, c in silhouettes(shell, s, w, h, 30)]
    if 'cam=' in flags:
        c = np.array([float(x) for x in flags.split('cam=')[1].split('!')[0].split(',')]); own = (project(c, shell, w, h) @ U.T).max(0); from fitray import plastic; starts = [(0, c, min([s for s, _ in hulls(im, given)] + ([] if mono or pale else [plastic(im)]), key=lambda s: np.abs(s - own).mean()))]
        starts = [(0, np.r_[(Rot.from_rotvec(c[:3]) * Rot.from_matrix(g)).as_rotvec(), c[3:]], starts[0][2]) for g in ([np.eye(3)] if os.environ.get('FIT') == 'own' else CUBE + [np.array(m).reshape(3, 3) for m in M.get('group', [])])]
    if not starts: return name, arg, None, 'no outline'
    # Every way round that has the same outline, as the solid's own rotations or a cube's give them.
    more = []
    for e, c, s in [] if 'cam=' in flags else sorted(starts, key=lambda x: x[0])[:14]:
        for g in CUBE + [np.array(m).reshape(3, 3) for m in M.get('group', [])]:
            q = np.array(c); q[:3] = (Rot.from_rotvec(c[:3]) * Rot.from_matrix(g)).as_rotvec(); size = (s + np.roll(s, N // 2)).mean() / 2; f = np.sum(np.minimum(np.abs((project(q, shell, w, h) @ U.T).max(0) - s) / size * 100, 9)) * .6
            if f < 1.6 * N and all((Rot.from_rotvec(q[:3]) * Rot.from_rotvec(o[1][:3]).inv()).magnitude() > .04 for o in more): more.append((f / 4, q, s))
    starts += more
    low = min(e for e, _, _ in starts); starts = [x for x in starts if x[0] <= low * 4 + 30]; P, X, C = (np.concatenate([pts[True][k], pts[False][k]]) for k in range(3))
    want = cv2.cvtColor(np.array([[[int(c[i:i + 2], 16) for i in (5, 3, 1)] for c in M['colors']]], np.uint8), cv2.COLOR_BGR2LAB).astype(float)[0]
    def looks(cam):
        """How evenly each colour of the model is coloured on the photo, against the spread over all of it."""
        on = seen(cam, P, X); y = look(soft, project(cam, P[on], w, h)); t = C[on]; inside = 0; total = ((y - np.median(y, 0)) ** 2).clip(0, 6000).sum()
        for k in np.unique(t): m = y[t == k]; inside += (np.abs(m - np.median(m, 0)) ** 2).clip(0, 6000).sum()
        # and how near those colours are to the model's own, brightness aside
        g = t >= 0; off = 0 if turned else np.clip(np.linalg.norm(y[g][:, 1:] - want[np.minimum(t[g], len(want) - 1)][:, 1:], axis=1) / 45, 0, 1).mean()
        return inside / max(total, 1) + 1.2 * off
    if mono: SQ = seams(M['right']); H0 = grooves(im, w); HL = [(lambda b: np.clip(b / np.percentile(b, 97), 0, 1).astype(np.float32))(cv2.GaussianBlur(H0, (0, 0), q * u)) for q in (1.6, .7, .3)]
    def sharp(cam):
        a, k = seen(cam, pts[True][0], pts[True][1]), seen(cam, pts[False][0], pts[False][1]); return 1 - look(L[2], project(cam, pts[True][0][a], w, h)).mean() + look(L[2], project(cam, pts[False][0][k], w, h)).mean()
    if 'round' in flags:
        # A ball's outline says nothing about how it is turned: try every way round, then more closely where it looks right.
        s, c = min(((s, c) for e, c, s in starts), key=lambda t: np.abs((project(t[1], shell, w, h) @ U.T).max(0) - t[0]).mean()); turnto = lambda R: np.r_[R.as_rotvec(), c[3:]]
        tried = sorted(((looks(turnto(R)), k, R) for k, R in enumerate(Rot.random(2500, random_state=3))), key=lambda t: t[:2])[:30]
        tried = sorted(((looks(turnto(q)), k, q) for k, q in enumerate(Rot.from_rotvec(d) * R for _, _, R in tried for d in np.vstack([np.zeros(3), np.random.default_rng(5).normal(0, .07, (45, 3))]))), key=lambda t: t[:2])[:60]; starts = [(0, turnto(q), s) for _, _, q in tried]
    # Flat puzzles show no colour from behind.
    starts = [x for x in starts if seen(x[1], pts[True][0], pts[True][1]).any() and seen(x[1], pts[False][0], pts[False][1]).any()]
    ranked = sorted(starts, key=lambda s: looks(s[1]) + .004 * s[0])[:16]; ends = []
    for _, cam, s in ranked:
        cam = np.array(cam)
        if not mono:
            for l, n in ((0, 12), (1, 15), (2, 15)):
                a, k = seen(cam, pts[True][0], pts[True][1]), seen(cam, pts[False][0], pts[False][1]); A, K = pts[True][0][a][:1800], pts[False][0][k][:1800]; c0 = cam.copy(); size = (s + np.roll(s, N // 2)).mean() / 2
                res = lambda c: np.r_[1 - look(L[l], project(c, A, w, h))[:, 0], look(L[l], project(c, K, w, h))[:, 0], .6 * ((project(c, shell, w, h) @ U.T).max(0) - s) / size * 100, 2 * (c[5] - c0[5])]
                cam = least_squares(res, cam, loss='soft_l1', f_scale=.4, max_nfev=n, diff_step=2e-4, x_scale=[.02, .02, .02, .01, .01, .3, .3]).x
        else:
            c0 = cam.copy()
            for step in (.012, .004, .0015):
                for _ in range(2):
                    for i in range(7):
                        d = step * (1, 1, 1, .6, .6, 4, 0)[i]
                        if not d: continue
                        def tried(x): q = cam.copy(); q[i] += x; q[6] += x if i == 5 else 0; return looks(q) + .002 * np.mean((((project(q, shell, w, h) @ U.T).max(0) - s)) ** 2) / u ** 2, q
                        cam = min((tried(x) for x in (0, -d, d)), key=lambda t: t[0])[1]
            size = (s + np.roll(s, N // 2)).mean() / 2; c0 = cam.copy()
            for l, n in ((0, 15), (1, 15), (2, 15)):
                a = seen(cam, *SQ); A = SQ[0][a][:2500]; res = lambda c: np.r_[1.3 * (1 - look(HL[l], project(c, A, w, h))[:, 0]), (.8, .4, .15)[l] * ((project(c, shell, w, h) @ U.T).max(0) - s) / size * 100, 2 * (c[5] - c0[5])]; cam = least_squares(res, cam, loss='soft_l1', f_scale=.4, max_nfev=n + 5 * l, diff_step=2e-4, x_scale=[.02, .02, .02, .01, .01, .3, .3]).x
        ends.append((looks(cam) * (1.5 if mono else .5) + (2 * (1 - look(HL[2], project(cam, SQ[0][seen(cam, *SQ)], w, h)).mean()) if mono else sharp(cam)), cam, s))
    e, cam, s = min(ends, key=lambda t: t[0]); return name, arg, cam.tolist(), score(name, arg, cam, s, im, M, mono, pale)

def score(name, arg, cam, s, im, M, mono, pale):
    h, w = im.shape[:2]; k = 2 if max(h, w) < 700 else 1; kinds = np.array(M['kinds'] + [-1] * 600); r = dict(photo=arg.split('/')[-1]); photo = cv2.medianBlur(im, 3); keep = None
    for kind in ('right', 'wrong'):
        if not M[kind]: continue
        tag, who = render(M[kind], cam, (w, h), k, lambda p: p); tag, who = tag[::k, ::k], who[::k, ::k]; solid = who >= 0
        if kind == 'right':
            ys, xs = np.where(solid); y0, y1, x0, x1 = max(0, ys.min() - 8), min(h, ys.max() + 9), max(0, xs.min() - 8), min(w, xs.max() + 9); hull = np.zeros((h, w), np.uint8); body = np.ones((h, w), bool); cv2.fillConvexPoly(hull, cv2.convexHull(np.argwhere(solid)[:, ::-1].astype(np.int32)), 1); gy, gx = np.mgrid[:h, :w]
            for a in range(N): body &= gx * U[a, 0] + gy * U[a, 1] <= s[a] + .5
            r['outline'] = dice(body, hull > 0)
        on = cv2.erode(solid.astype(np.uint8), np.ones((3, 3))) > 0; edge = np.zeros((h, w), bool); edge[1:] |= (who[1:] != who[:-1]) | (tag[1:] != tag[:-1]); edge[:, 1:] |= (who[:, 1:] != who[:, :-1]) | (tag[:, 1:] != tag[:, :-1])
        if mono:
            fc = np.where(tag >= 0, tag, -9); big = [t for t in np.unique(fc[on]) if t > -9 and (cv2.erode(((fc == t) & on).astype(np.uint8), np.ones((5, 5))) > 0).sum() > 60]; S = cv2.cvtColor(photo, cv2.COLOR_BGR2LAB).astype(float) * [.5, 1, 1]
            mean = np.array([np.median(S[(fc == t) & on], 0) for t in big]); near = np.array(big)[np.argmin(((S[:, :, None] - mean) ** 2).sum(3), 2)]; r[kind + '_faces'] = round(float(np.mean([dice((fc == t) & on, (near == t) & on & (fc > -9)) for t in big])), 3)
            hat = grooves(im, w); share = (cv2.dilate((edge & on).astype(np.uint8), np.ones((3, 3))) > 0)[on].mean(); line = hat > max(.05, np.percentile(hat[on], 100 * (1 - share)))
        else:
            v = bright(im, pale).astype(float); lit = np.median(v[(tag >= 0) & on]); line = v < min(105, .55 * lit + 10); near = tag >= 0; r[kind + '_stickers'] = dice(near & on, ~line & on); edge = tag < 0
            d, lab = cv2.distanceTransformWithLabels((~near).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); idx = np.zeros(lab.max() + 1, int); idx[lab[near]] = kinds[who[near]]; mine = np.where(near, kinds[who], -1); theirs = np.where(~line & on, idx[lab], -1)
            if kind == 'right': r['families'] = {int(q): dice((mine == q) & on, theirs == q) for q in np.unique(mine[near & on]) if ((mine == q) & on).sum() > 150}
        grow = lambda m, n: cv2.dilate((m & on).astype(np.uint8), np.ones((n, n))) > 0; a, b = edge & on, line & on; r[kind + '_lines'] = round(float((a & grow(b, 5)).sum() / max(1, a.sum()) + (b & grow(a, 5)).sum() / max(1, b.sum())) / 2, 3)
        if kind == 'right': keep = (tag, who, edge)
    tag, who, edge = keep; pal = np.array([[int(c[i:i + 2], 16) for i in (5, 3, 1)] for c in M['colors']] + [[150, 150, 200]] * 70); g = np.full_like(im, 255); g[who >= 0] = 25; m = tag >= 0; g[m] = pal[np.minimum(tag[m], len(pal) - 1)]; o = im.copy(); t = tag.copy(); e = (cv2.dilate(t.astype(np.int16), np.ones((2, 2))) != t) | edge & mono; g[edge & mono & (who >= 0)] = 25; o[e & (who >= 0)] = (255, 0, 255)
    row = np.hstack([x[y0:y1, x0:x1] for x in (im, g, o)]); q = 1500 / row.shape[1]; return r, cv2.resize(row, None, fx=q, fy=q, interpolation=cv2.INTER_AREA)

if __name__ == '__main__':
    J = json.load(open('tools/assorted/photos.json')); ids = [i for i in sys.argv[1:] or J if os.path.exists(f'{OUT}/mesh/{i}.json')]; jobs = [(i, a) for i in ids for a in J[i.split('~')[0]]]; got = {}
    with ProcessPoolExecutor(9) as ex:
        for name, arg, cam, r in ex.map(one, jobs):
            if cam is None: print(name, arg, r, flush=True); continue
            got.setdefault(name, []).append((arg, cam, r)); os.makedirs(f'fit-out/{name}', exist_ok=True); json.dump({a: c for a, c, _ in got[name]}, open(f'fit-out/{name}/cameras.json', 'w')); print(name, arg.split('/')[-1], *[f'{k} {v}' for k, v in r[0].items() if k not in ('photo', 'families')], flush=True)
    for name, rows in got.items():
        os.makedirs(f'fit-out/{name}', exist_ok=True); cv2.imwrite(f'fit-out/{name}/layover.png', np.vstack([r[1] for _, _, r in rows])); json.dump([r[0] for _, _, r in rows], open(f'fit-out/{name}/scores.json', 'w'), indent=1); json.dump({a: c for a, c, _ in rows}, open(f'fit-out/{name}/cameras.json', 'w'))
