"""Lays the app's final sticker outlines over photos of the real puzzles.
  sh tools/icosa/gen.sh layover <ids>            writes fit-out/icosa/mesh/<id>.json
  python tools/icosa/layover.py [photo key ...]  -> fit-out/<id>/<key>.png and fit-out/icosa/layover.json
Only the camera is fitted here. The right model and a wrong one (every cut moved by 0.05) both get their own best camera
and are held against the same reading of the photo: a pixel counts as sticker if it is nearer in colour to the sticker
beside it than to the plastic (for puzzles without stickers: to the groove of the same face). Stickers too close in
colour to the plastic are left out for both. Dice is taken over faces seen at less than 60 degrees; `all` over all.
  python tools/icosa/layover.py --search <key>   finds the camera of a photo in FILES from scratch"""
import sys, os, json, glob; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from concurrent.futures import ProcessPoolExecutor
from scipy.optimize import minimize
from scipy.spatial.transform import Rotation as Rot
USE = {'mf8-icosaminx': ['icosaminx2', 'icosaminx3'], 'mf8-icosamate': ['icosamate1', 'icosamate4'], 'mf8-regular-astrominx': ['astrominx1', 'astrominx2', 'astrominx3'],
 'evgeniy-icosahedron-standard': ['dogic3', 'dogic5', 'dogic11'], 'yuxin-20-axis-soccer-cube': ['soccer1', 'soccer2'], 'mf8-eitans-star': ['eitan1', 'eitan5', 'eitan6'],
 'mf8-radiolarian': ['radiolarian1', 'radiolarian3', 'radiolarian4', 'radiolarian5'], 'mf8-oskars-icosaix': ['icosaix5', 'icosaix6'], 'yuxin-petal-icosahedron': ['leaf1', 'leaf2'],
 'yuxin-petal-icosahedron-ultimate': ['petalplus8', 'petalplus10'], 'shengshou-3-layer-helicopter-icosahedron': ['heli3-4', 'heli3-7'], 'shengshou-5-layer-helicopter-icosahedron': ['heli5-3', 'heli5-6'],
 'aj-clover-icosahedron-12-color': ['clover9', 'clover13'], 'xj-curvy-face-turning-rhombic-triacontahedron-plus': ['xj1', 'xjplain1'], 'verypuzzle-clover-icosahedron-d1': ['d1-1', 'd1-2', 'd1-10'],
 'verypuzzle-classical-tuttminx': ['tutt3', 'tutt5', 'tutt6'], 'verypuzzle-speed-tuttminx': ['speedc'], 'verypuzzle-wandering-tuttminx': ['wander2'], 'verypuzzle-lovebird': ['love1'],
 'verypuzzle-void-tuttminx': ['voidtutt1'], 'verypuzzle-truncated-icosidodecahedron': ['tid1'], 'verypuzzle-void-truncated-icosidodecahedron': ['voidtid1'], 'zepuzzles-hexecontaminx': ['hexe2']}
# photos without a pose from fit.py: file, crop, brightness that tells stickers from plastic (negative: white plastic)
M = 'dev-assets/icosa26/museum/'
W1 = 'dev-assets/icosa26/photos/witeden-icosahedral-mixup-02.jpg'
FILES = {'witeden-black': (W1, (105, 130, 452, 500), 85), 'witeden-clear': (W1, (460, 130, 795, 500), -45), 'love1': (M+'5649-01.jpg', None, 85), 'love6': (M+'5649-06.jpg', None, 85), 'love8': (M+'5649-08.jpg', None, -60), 'wander1': (M+'7315-01.jpg', None, 85), 'astrominx3': (M+'6677-03.jpg', None, 70),
 'voidtutt4': (M+'3689-04.jpg', None, 85), 'voidtid3': (M+'5583-03.jpg', None, 85), 'voidtid2': (M+'5583-02.jpg', None, 85), 'tid2': (M+'6762-02.jpg', (0, 80, 184, 285), 70), 'wander2': (M+'7315-02.jpg', None, 85), 'hexe4': ('dev-assets/icosa26/photos/zepuzzles-hexecontaminx-04.jpg', (60, 320, 480, 760), 70)}
USE['verypuzzle-lovebird'] = ['love1', 'love6', 'love8']; USE['verypuzzle-wandering-tuttminx'] += ['wander1']; USE['verypuzzle-void-tuttminx'] += ['voidtutt2', 'voidtutt4']
USE['verypuzzle-void-truncated-icosidodecahedron'] += ['voidtid2', 'voidtid3']; USE['verypuzzle-truncated-icosidodecahedron'] += ['tid2']; USE['zepuzzles-hexecontaminx'] += ['hexe4']
USE['icosahedral-mixup'] = ['witeden-black', 'witeden-clear']
# VeryPuzzle's balls and the two-layer Tuttminx: their poses come from ball.py (`ball.py start <photo>`)
for i, ks in {'verypuzzle-rhombic-tuttminx': '63-0 63-1 63-2 63-5', 'verypuzzle-rhombic-tuttminx-f1': '65-0 65-2 65-5', 'verypuzzle-rhombic-tuttminx-f2': '85-0 85-2 85-1', 'verypuzzle-rhombic-tuttminx-66': '71-0 71-1',
              'verypuzzle-giga-rhombic-tuttminx': '75-0 75-1', 'verypuzzle-tuttminx-f2': '89-0 89-1', 'verypuzzle-gigatuttminx': '61-0'}.items():
    USE[i] = ['vp' + k for k in ks.split()]; FILES.update({'vp' + k: (f'fit-out/rhombic/plain/vp{k}.png', None, 85) for k in ks.split()})
# The Big Stingray and its relatives: poses from stingray.py and seven.py (`stingray.py start <photo>`)
for i, ks in {'big-stingray': '81-1 81-2', 'big-stingray-f1': '82-1 82-2', 'big-stingray-f2': '83-1 83-2 83-3', 'rhombic-triacontahedron-f1': '64-1 64-2', 'icosahedron-chaotic': '67-1 67-2', 'icosahedron-77': '68-2 68-4 68-5'}.items():
    USE['verypuzzle-' + i] = ['vp' + k for k in ks.split()]; FILES.update({'vp' + k: (f'fit-out/stingray/plain/vp{k}.png', None, 85) for k in ks.split()})
PLAIN = ('shengshou', 'yuxin-petal')          # no stickers: a groove is a shade of its own face
OF = {k: i for i, ks in USE.items() for k in ks}
unit = lambda v: v / np.linalg.norm(v)
def frame(a, b): a = unit(a); c = unit(np.cross(a, b)); return np.stack([a, np.cross(c, a), c], 1)
def flat_flower(a, P, on, N=360):
    """A flower gear as outlines: its black silhouette and its coloured parts, each at its own height."""
    u = unit(np.cross(a, [.3, .5, .81])); w = np.cross(a, u); h = P @ a; xy = np.stack([P @ u, P @ w], 1); L = np.abs(xy).max() * 1.05; px = ((xy / L + 1) * N / 2 * 16).astype(np.int32).reshape(-1, 3, 2); hh = h.reshape(-1, 3).max(1); lab = np.zeros((N, N), np.uint8); H = np.zeros((N, N), np.float32)
    for k in np.argsort(hh): cv2.fillConvexPoly(lab, px[k], 2 if on[k] else 1, cv2.LINE_8, 4); cv2.fillConvexPoly(H, px[k], float(hh[k]), cv2.LINE_8, 4)
    out = []
    for q, mask in ((0, lab > 0), (1, lab == 2)):
        n, comp = cv2.connectedComponents(mask.astype(np.uint8))
        for i in range(1, n):
            c, _ = cv2.findContours((comp == i).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); c = cv2.approxPolyDP(max(c, key=len), .7, True)[:, 0]
            if len(c) > 2: z = float(np.median(H[comp == i])); v = ((c + .5) / N * 2 - 1) * L; out.append((q, z, a * z + v[:, :1] * u + v[:, 1:] * w))
    return a, sorted(out, key=lambda o: (o[0], o[1]))
class Mesh:
    def __init__(s, d, axes):
        import geom; w = min(range(12), key=lambda i: abs(geom.V[i] @ geom.V[0] - 5 ** -.5)); A = np.array(axes); j = min(range(12), key=lambda i: abs(A[i] @ A[0] - 5 ** -.5))
        r = [np.linalg.norm(l, axis=1) for x in d['stickers'] for l in x['loops'] if l]; lo, hi = min(map(min, r)), max(map(max, r)); s.ball = lo > .99 * hi; size = hi if s.ball else 1.      # the poses are for balls of radius 1
        M = frame(geom.V[0], geom.V[w]) @ frame(A[0], A[j]).T / size; T = lambda p: np.asarray(p, float) @ M.T      # from the app's frame into the photo tools'
        s.n = T([f['n'] for f in d['faces']]) * size; s.d = np.array([f['d'] for f in d['faces']]) / size; s.mid = s.n * s.d[:, None]; s.corners = [T(f['corners']) for f in d['faces']]
        s.st = [(x['face'], x['family'], [T(l) for l in x['loops']]) for x in d['stickers'] if x['loops']]; s.pts = np.concatenate([l for _, _, L in s.st for l in L]); s.at = np.cumsum([0] + [len(l) for _, _, L in s.st for l in L])
        s.R = max(np.linalg.norm(c, axis=1).max() for c in s.corners); s.tall = []
        if d['cap']:   # caps on the corners, in the way of what lies behind them
            c = d['cap']
            for p in T(d['corners']):
                a = unit(p); u = unit(np.cross(a, [.3, .5, .81])); w = np.cross(a, u); t = np.linspace(0, 2 * np.pi, 40, endpoint=False)[:, None]; ring = lambda r, h: p + a * h + r * (np.cos(t) * u + np.sin(t) * w)
                s.tall.append((p + a * c['height'], np.concatenate([ring(c['r'], c['height']), ring(c['r'], c['height'] - .036)]), ring(c['stem'], 0), None))
        s.at0 = np.array([np.concatenate(L).mean(0) for _, _, L in s.st]) if s.ball else None
        s.grip = d['grip']; s.open = d.get('open', False); s.id = ''; s.paint = d.get('paint', False)
        s.flower = [flat_flower(T([f['a']])[0], T(np.array([t['p'] for t in f['tri']]).reshape(-1, 3)), np.array([t['on'] for t in f['tri']])) for f in d['flowers']]
def project(P, c): X = P @ Rot.from_rotvec(c[:3]).as_matrix().T; ox, oy, D = -c[7] * c[6], -c[8] * c[6], c[6]; k = D / (D - X[:, 2]); return np.stack([c[3] + c[5] * (ox + (X[:, 0] - ox) * k), c[4] - c[5] * (oy + (X[:, 1] - oy) * k)], 1)
def eye(c): return np.array([-c[7] * c[6], -c[8] * c[6], c[6]]) @ Rot.from_rotvec(c[:3]).as_matrix()
I8 = lambda p: np.round(np.clip(np.nan_to_num(p), -4000, 6000) * 16).astype(np.int32)
def render(m, c, shape, faces=False):
    """Number of the sticker + 1 of every pixel, plastic 0; with `faces` also the face and its cosine."""
    e = eye(c); v = e - m.mid; f = np.einsum('ij,ij->i', m.n, v) / np.linalg.norm(v, axis=1); out = np.zeros(shape, np.int32); p = project(m.pts, c); q = 0
    todo = list(range(len(m.st)))
    if m.paint: far = np.array([np.linalg.norm(e - k.mean(0)) for k in m.corners]); todo.sort(key=lambda i: -far[m.st[i][0]])      # not convex: the nearer faces over the farther ones
    first = np.cumsum([0] + [len(L) for _, _, L in m.st]); front = (m.at0 @ e > 1.02) if m.ball else None
    for i in todo:
        face, _, L = m.st[i]; q = first[i]
        if m.paint and f[face] > 0: cv2.fillConvexPoly(out, cv2.convexHull(I8(project(m.corners[face], c))), 0, cv2.LINE_8, 4)
        ls = [I8(p[m.at[q + k]:m.at[q + k + 1]]) for k in range(len(L))]; q += len(L)
        if front[i] if m.ball else f[face] > .02:
            if len(ls) > 1 and m.tall: ls = ls[:1]
            if len(ls) > 1 and m.grip:   # a star standing on the face: its walls in black, its top in the face's colour
                big = max(range(len(ls)), key=lambda k: abs(cv2.contourArea(ls[k]))); cv2.fillPoly(out, [ls[big]], i + 1, cv2.LINE_8, 4)
                k = 1 - big; T = m.pts[m.at[q - len(L) + k]:m.at[q - len(L) + k + 1]]; mid = T.mean(0); T0 = mid + (T - mid) * 1.045; B = T0 - m.n[face] * m.grip; a, b = I8(project(T0, c)), I8(project(B, c))
                for j in range(len(a)): cv2.fillConvexPoly(out, np.array([a[j - 1], a[j], b[j], b[j - 1]]), 0, cv2.LINE_8, 4)
                cv2.fillPoly(out, [a], 0, cv2.LINE_8, 4); cv2.fillPoly(out, [ls[k]], i + 1, cv2.LINE_8, 4); continue
            cv2.fillPoly(out, ls, i + 1, cv2.LINE_8, 4)
    if m.tall:
        items = [(np.linalg.norm(e - x[0]), 0, x) for x in m.tall if (e - x[0]) @ x[0] > -.3] + [(np.linalg.norm(e - a * 1.1), 1, (a, P)) for a, P in m.flower if (e - a) @ a > 0]
        for _, kind, x in sorted(items, key=lambda x: -x[0]):
            if kind:
                for q, _, P in x[1]: cv2.fillPoly(out, [I8(project(P, c))], 5000 if q else 0, cv2.LINE_8, 4)
            else:
                rim = project(x[1], c); base = project(x[2], c); half = len(rim) // 2; cv2.fillConvexPoly(out, cv2.convexHull(I8(np.concatenate([base, rim[half:] * .5 + rim[half:].mean(0) * .5]))), 0, cv2.LINE_8, 4); cv2.fillConvexPoly(out, cv2.convexHull(I8(rim)), 0, cv2.LINE_8, 4)
                top = rim[:half]; cv2.fillConvexPoly(out, I8(top.mean(0) + (top - top.mean(0)) * (1 - .018 / .089)), 6000, cv2.LINE_8, 4)
    if not faces: return out
    fm = np.zeros(shape, np.int32)
    seen = np.nonzero(f > 0)[0]
    if m.paint: seen = sorted(seen, key=lambda i: -far[i])
    for i in seen: cv2.fillConvexPoly(fm, cv2.convexHull(I8(project(m.corners[i], c))), int(i) + 1, cv2.LINE_8, 4)
    return out, fm, f
def photo_mask(img, lab, fm, m, scale):
    """Which pixels of the photo are sticker: between the colour of the nearest sticker and that of the plastic."""
    Y = img.astype(np.float32); on = lab > 0; core = cv2.erode(on.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0; gap = (cv2.dilate(on.astype(np.uint8), np.ones((3, 3), np.uint8)) == 0) & (fm > 0)
    if gap.sum() < 200: gap = ~on & (fm > 0)
    C2 = np.median(Y[gap], 0); plain = m.id.startswith(PLAIN)
    if plain:
        t = np.tile(C2, (fm.max() + 1, 1)); thin = ~on & (fm > 0)
        for i in range(1, len(t)):
            z = Y[thin & (fm == i)]
            if len(z) > 40: g = z.sum(1); t[i] = z[g <= np.quantile(g, .35)].mean(0)      # the bottom of the groove, not its lit shoulders
        C2 = t[fm]
    dist, near = cv2.distanceTransformWithLabels((~on).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); tab = np.zeros(near.max() + 1, np.int32); tab[near[on]] = lab[on]; region = tab[near]
    C1 = np.zeros((lab.max() + 1, 3), np.float32); use = core if core.sum() > 500 else on; ids = lab[use]; order = np.argsort(ids, kind='stable'); ids = ids[order]; col = Y[use][order]; cut = np.searchsorted(ids, np.arange(lab.max() + 2)); big = np.zeros(len(C1), bool)
    for i in np.unique(ids): C1[i] = np.median(col[cut[i]:cut[i + 1]], 0); big[i] = cut[i + 1] - cut[i] > 4
    a = C1[region] - C2; con = np.linalg.norm(a, axis=2); d = ((Y - C2) * a).sum(2) / (con ** 2 + 1e-3); ok = (con > (18 if plain else 45)) & big[region] & (fm > 0)
    if m.open: ok &= dist < .045 * scale      # what shows through the openings is not the puzzle's surface
    return (d > .5), ok, region
def dice(a, b): return 2 * np.count_nonzero(a & b) / max(1, np.count_nonzero(a) + np.count_nonzero(b))
STEP = np.array([.02, .02, .02, 3, 3, 4, 1.5, .03, .03])
def refine(m, img, x, widths=(300, 520), fixed=None):
    for W in widths:
        s = min(1, W / max(img.shape[:2])); im = cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_AREA); px = lambda y: np.r_[y[:3], (y[3:5] + .5) * s - .5, y[5] * s, max(2.4, y[6]), y[7:]]
        for _ in range(2):
            lab, fm, f = render(m, px(x), im.shape[:2], True); A, ok, _ = photo_mask(im, lab, fm, m, x[5] * s) if fixed is None else [cv2.resize(z.astype(np.float32), im.shape[1::-1], interpolation=cv2.INTER_AREA) > .5 for z in fixed] + [0]; see = ok & (np.r_[0, f][fm] > .4); G = lambda b: cv2.GaussianBlur(b.astype(np.float32), (0, 0), 1.2); t = G(A)
            def cost(d): y = x + d * STEP * (300 / W if s < 1 else 1); return float((np.abs(G(render(m, px(y), im.shape[:2]) > 0) - t) * see).sum() / see.sum()) + .02 * max(0, abs(y[7]) - .3) + .02 * max(0, abs(y[8]) - .3) + .02 * max(0, 3 - y[6])
            r = minimize(cost, np.zeros(9), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([np.zeros(9), np.eye(9)]), maxfev=230, adaptive=True)); x = x + r.x * STEP * (300 / W if s < 1 else 1); x[6] = max(2.4, x[6])
    return x
def picture(key):
    if key in FILES:
        f, crop, _ = FILES[key]; img = cv2.imread(f); return img if crop is None else img[crop[1]:crop[3], crop[0]:crop[2]]
    import fit; p, img = fit.load(key); return img
def start(key):
    if os.path.exists(f'fit-out/icosa/start-{key}.json'): return np.array(json.load(open(f'fit-out/icosa/start-{key}.json')))
    r = json.load(open(f'fit-out/icosa/{key}.json')); q = r['q']; return np.r_[Rot.from_quat([*q[1:], q[0]]).as_rotvec(), (r['cam'] + [0, 0])[:6]]
def score(m, img, x, fixed=None):
    s = 900 / max(img.shape[:2]); big = cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_CUBIC if s > 1 else cv2.INTER_AREA); y = np.r_[x[:3], (x[3:5] + .5) * s - .5, x[5] * s, x[6:]]
    lab, fm, f = render(m, y, big.shape[:2], True); A, ok, region = photo_mask(big, lab, fm, m, y[5])
    if fixed is not None: A, ok = fixed
    B = lab > 0; cos = np.r_[0, f][fm]; see = ok & (cos > .5); fam = {}
    names = ['?'] + [q[1] for q in m.st]; idx = np.array([sorted(set(names)).index(q) for q in names]); reg = np.where(region < len(idx), idx[np.minimum(region, len(idx) - 1)], -1)
    for j, q in enumerate(sorted(set(names))):
        z = see & (reg == j)
        if np.count_nonzero(B & z) > 300: fam[q] = round(dice(A & z, B & z), 3)
    ov = big.copy(); cs, _ = cv2.findContours(B.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); cv2.drawContours(ov, cs, -1, (255, 0, 255), 1)
    df = np.full_like(big, 60); df[ok & A & B] = 205; df[ok & A & ~B] = (0, 0, 255); df[ok & B & ~A] = (255, 120, 0); return dict(dice=round(dice(A & see, B & see), 3), all=round(dice(A & ok, B & ok), 3), families=fam, cam=x.tolist()), np.hstack([big, ov, df]), (A, ok)
def line_up(m, img, x):
    """The 66's pentagon parts stop every 12 degrees, and no photo shows them as the model has them: each turned to the stop that fits best."""
    import geom; s = 500 / max(img.shape[:2]); im = cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_AREA); y = np.r_[x[:3], (x[3:5] + .5) * s - .5, x[5] * s, x[6:]]; first = np.cumsum([0] + [len(L) for _, _, L in m.st])
    for v in geom.V:
        if v @ eye(y) / np.linalg.norm(eye(y)) < .3: continue
        own = [i for i, (_, _, L) in enumerate(m.st) if min((unit(l.mean(0)) @ v for l in L)) > np.cos(np.radians(21)) and max(np.degrees(np.arccos(np.clip(l @ v / np.linalg.norm(l, axis=1), -1, 1))).max() for l in L) < 23.2]
        at = np.concatenate([np.arange(m.at[first[i]], m.at[first[i + 1]]) for i in own]); old = m.pts[at].copy(); best = []
        for k in range(5):
            m.pts[at] = old @ Rot.from_rotvec(v * np.radians(12 * k)).as_matrix().T; lab, fm, f = render(m, y, im.shape[:2], True); A, ok, _ = photo_mask(im, lab, fm, m, y[5]); p = project(v[None], y)[0]; yy, xx = np.mgrid[:im.shape[0], :im.shape[1]]; z = ok & (np.hypot(xx - p[0], yy - p[1]) < .3 * y[5]); best.append(dice(A & z, (lab > 0) & z))
        k = int(np.argmax(best)); m.pts[at] = old @ Rot.from_rotvec(v * np.radians(12 * k)).as_matrix().T
# A round part of these may stand turned by steps that keep its colours right, and some do on the photos: axes, how wide, steps.
TURNED = {'verypuzzle-big-stingray-f1': ('E', 15.5, (0, 90)), 'verypuzzle-big-stingray-f2': ('F', 17.7, (0, 60)), 'verypuzzle-icosahedron-chaotic': ('V', 16, (0, 72, 144, 216, 288)),
          'verypuzzle-icosahedron-77': ('F', 27.6, (0, *range(12, 31, 2), *range(-30, -11, 2)))}      # photo 4 was taken in the middle of a turn
def turn_parts(m, img, x):
    """Each round part turned to the one of its steps that fits best, and which ones that were."""
    import geom; axes, wide, steps = TURNED[m.id]; s = 700 / max(img.shape[:2]); im = cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_AREA); y = np.r_[x[:3], (x[3:5] + .5) * s - .5, x[5] * s, x[6:]]; first = np.cumsum([0] + [len(L) for _, _, L in m.st]); moved = []
    for j, v in enumerate(getattr(geom, axes)):
        if v @ eye(y) / np.linalg.norm(eye(y)) < .45: continue
        own = [i for i, (_, _, L) in enumerate(m.st) if max(np.degrees(np.arccos(np.clip(l @ v / np.linalg.norm(l, axis=1), -1, 1))).max() for l in L) < wide]
        if not own: continue
        at = np.concatenate([np.arange(m.at[first[i]], m.at[first[i + 1]]) for i in own]); old = m.pts[at].copy(); best = []
        for a in steps:
            m.pts[at] = old @ Rot.from_rotvec(v * np.radians(a)).as_matrix().T; lab, fm, f = render(m, y, im.shape[:2], True); A, ok, _ = photo_mask(im, lab, fm, m, y[5]); p = project(v[None], y)[0]; yy, xx = np.mgrid[:im.shape[0], :im.shape[1]]; z = ok & (np.hypot(xx - p[0], yy - p[1]) < np.sin(np.radians(wide)) * y[5]); best.append(dice(A & z, (lab > 0) & z))
        k = int(np.argmax(best)); k = k if best[k] > best[0] + .03 else 0; m.pts[at] = old @ Rot.from_rotvec(v * np.radians(steps[k])).as_matrix().T
        if k: moved.append((axes + str(j), steps[k], round(best[0], 2), round(best[k], 2)))
    print(m.id, 'parts that stand turned:', moved, flush=True)
def job(key):
    cv2.setNumThreads(1); id = OF[key]; d = json.load(open(f'fit-out/icosa/mesh/{id}.json')); img = picture(key); x0 = start(key); out = {}; pics = []; fixed = None
    for w in ('right', 'wrong'): m = Mesh(d[w], d['axes']); m.id = id; m.open = id.startswith('verypuzzle-void'); line_up(m, img, x0) if id.endswith('-66') else turn_parts(m, img, x0) if id in TURNED else None; x0 = refine(m, img, x0, fixed=fixed); out[w], pic, fixed = score(m, img, x0, fixed); pics.append(pic)
    os.makedirs(f'fit-out/{id}', exist_ok=True); cv2.imwrite(f'fit-out/{id}/{key}.png', np.vstack(pics)); return key, out
def search(key, seeds=1500):
    """Many poses against 'brighter than the plastic' at a small size, the best refined."""
    cv2.setNumThreads(1); id = OF[key]; d = json.load(open(f'fit-out/icosa/mesh/{id}.json')); m = Mesh(d['right'], d['axes']); m.id = id; m.open = id.startswith('verypuzzle-void'); img = picture(key); dark = FILES[key][2]
    s = 110 / max(img.shape[:2]); im = cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_AREA); body = (im.min(2) < 238).astype(np.uint8); n, l, st, _ = cv2.connectedComponentsWithStats(body); i = 1 + np.argmax(st[1:, 4]); X, Y, W, H = st[i, :4]
    on = im.max(2) > dark if dark > 0 else im.max(2).astype(int) - im.min(2) > -dark; G = lambda b: cv2.GaussianBlur(b.astype(np.float32), (0, 0), 1.3); t = G(on & (im.min(2) < 245)); rng = np.random.default_rng(1); tops = 1.12 if m.tall else 1.
    def px(y): return y
    def cost(y): a = render(m, y, im.shape[:2]); return float(np.abs(G(a > 0) - t).mean())
    c = []
    for r in Rot.random(int(os.environ.get("SEEDS", seeds)), random_state=1).as_rotvec():
        D = rng.uniform(4, 12); y = np.r_[r, X + W / 2, Y + H / 2, max(W, H) / 2 / m.R / tops * np.sqrt(1 - 1 / D ** 2), D, 0, 0]; c.append((cost(y), y))
    c.sort(key=lambda z: z[0]); best = []
    for v, y in c[:14]:
        S = np.array([.12, .12, .12, 2, 2, 2, 1.5, .05, .05]); f = lambda q: cost(np.r_[(y + q * S)[:6], max(2.5, y[6] + q[6] * S[6]), (y + q * S)[7:]]) + .02 * np.maximum(0, np.abs((y + q * S)[7:]) - .3).sum(); r = minimize(f, np.zeros(9), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([np.zeros(9), np.eye(9)]), maxfev=260, adaptive=True)); z = y + r.x * S; z[6] = max(2.5, z[6]); best.append((r.fun, z))
    best.sort(key=lambda z: z[0]); z = best[0][1]; z[3:5] = (z[3:5] + .5) / s - .5; z[5] /= s; json.dump(z.tolist(), open(f'fit-out/icosa/start-{key}.json', 'w')); return key, [round(b[0], 4) for b in best[:4]]
if __name__ == '__main__' and '--search' in sys.argv:
    ks = [a for a in sys.argv[1:] if a[0] != '-']
    with ProcessPoolExecutor(min(8, len(ks))) as ex:
        for r in ex.map(search, ks): print(*r, flush=True)
    sys.exit()
if __name__ == '__main__':
    keys = [k for a in sys.argv[1:] for k in ([a] if a in OF else USE[a])] or list(OF); path = 'fit-out/icosa/layover.json'
    with ProcessPoolExecutor(min(len(keys), int(os.environ.get('JOBS', 6)))) as ex:
        for k, r in ex.map(job, keys):
            a = json.load(open(path)) if os.path.exists(path) else {}; a[k] = dict(id=OF[k], **r); json.dump(a, open(path, 'w'), indent=1)
            print(f"{k:13} {r['right']['dice']:.3f} all {r['right']['all']:.3f} | wrong {r['wrong']['dice']:.3f} | " + ' '.join(f'{q}:{v}' for q, v in r['right']['families'].items()), flush=True)
