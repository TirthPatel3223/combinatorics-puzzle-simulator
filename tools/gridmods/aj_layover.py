"""The AJ prisms and pyramids over their photos: the camera is fitted and the picture scored over the whole silhouette.
  npx vite-node tools/gridmods/export.gen.ts aj-tower-triangle-prism,...          the meshes as in the app
  python tools/gridmods/aj_layover.py [--try|--mirror] [photo key|puzzle ...]
The photos (dev-assets/, not in the repository) have busy backgrounds, so the corners of each silhouette were clicked. The
camera is searched from random turns of the model and fitted so that the model's footprint falls on that polygon and its
colours on the photo's. Dice then compares the stickers of the two over everything inside the polygon and everything the
model covers: a part of the puzzle the model misses counts against it, and so does model outside the puzzle. A photo one
turn from solved is tried with every layer at every angle it can turn by, on the model and on its mirror image.
--try lays over each solved photo, besides the model, its mirror image, and for a triangular prism every order of the three
sides' colours of both; --mirror tries the model and its mirror image only. A photo whose shape is whole but whose colours are not is also tried with every sequence of up to four
turns. One process, one thread. Sheets and numbers: fit-out/gridmods/layover/<id>/.
"""
import os, sys, json, copy, time
os.environ.setdefault('OMP_NUM_THREADS', '1')
import numpy as np, cv2
from scipy.optimize import minimize
from scipy.spatial.transform import Rotation as Rn
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import layover as lay
from render import Mesh, rgb

USER, TRI, MUS, DOM, AJ = 'user-photos/', 'master-triangular-prism/photos/', 'master-hex/photos/', 'domino-pyramid/photos/', 'aj-pyramid/photos/'
# key: puzzle, file, the silhouette's corners in the file's pixels (None: the background is white), more that covers the puzzle, white body.
SHOTS = {
  'tower-a1': ('aj-tower-triangle-prism', USER + 'a1-orange-end.png', [(495,126),(660,419),(690,507),(598,521),(300,525),(295,521),(315,408),(369,307)], [], False),
  'tower-a2': ('aj-tower-triangle-prism', USER + 'a2-green-end.png', [(246,70),(268,100),(315,195),(380,300),(418,361),(429,429),(180,437),(68,435),(90,352),(112,284),(196,148)], [], False),
  'domino-blue': ('aj-triangle-domino', USER + 'b4-all-five-faces.png', [(173,82),(320,351),(16,347)], [], True),
  'domino-green': ('aj-triangle-domino', USER + 'b4-all-five-faces.png', [(57,491),(273,491),(273,835),(66,835)], [], True),
  'domino-purple': ('aj-triangle-domino', USER + 'b4-all-five-faces.png', [(387,312),(566,312),(559,601),(393,601)], [], True),
  'domino-orange': ('aj-triangle-domino', USER + 'b4-all-five-faces.png', [(419,43),(525,46),(522,222),(424,221)], [], True),
  'domino-yellow': ('aj-triangle-domino', USER + 'b4-all-five-faces.png', [(478,675),(588,852),(377,852)], [], True),
  'triprism-d1': ('aj-triangular-prism', USER + 'd1-green-end-red-side.png', [(206,39),(300,65),(398,104),(503,139),(580,174),(565,304),(551,369),(364,427),(148,517),(129,487),(52,337),(87,272),(202,69)], [], True),
  'mastertri-1': ('aj-master-triangular-prism', TRI + 'frame-134s.png', [(303,125),(402,271),(384,322),(201,310),(185,254)], [], True),
  # Cells of the video's frame strip: 240 x 180 each.
  'mastertri-2': ('aj-master-triangular-prism', TRI + 'sb-qS3OaobsQLg-0.jpg', [(128,58),(167,103),(172,142),(88,144),(88,127),(100,97)], [], True),
  'mastertri-3': ('aj-master-triangular-prism', TRI + 'sb-qS3OaobsQLg-0.jpg', [(617,400),(680,525),(563,525),(563,493),(577,440)],
                  [[(547,447),(590,460),(590,495),(547,500)], [(683,447),(700,447),(700,500),(683,500)]], True),
  # One turn away from solved: which turn is searched for.
  'triprism-d2': ('aj-triangular-prism', USER + 'd2-green-end-one-turn.png', [(234,17),(263,37),(426,113),(491,130),(513,266),(595,484),(491,511),(404,582),(372,587),(252,495),(133,386),(51,190),(209,157),(203,70)], [], True),
  'domino-b3': ('aj-triangle-domino', USER + 'b3-turned-blue-end.png', [(59,73),(211,60),(411,42),(404,99),(400,159),(385,255),(289,429),(245,389),(174,325),(74,236),(59,151)], [], True),
  'hex-museum1': ('aj-master-hexagonal-prism', MUS + 'museum-02209-01.jpg', None, [], False),
  'hex-museum2': ('aj-master-hexagonal-prism', MUS + 'museum-02209-02.jpg', None, [], False),
  'hex3-c1': ('aj-master-hexagonal-prism-iii', USER + 'c1-yellow-end-up.png', [(190,69),(400,73),(526,179),(509,336),(499,423),(486,543),(481,613),(385,746),(193,737),(116,613),(101,523),(87,416),(69,303),(53,178)], [], True),
  'hex3-c2': ('aj-master-hexagonal-prism-iii', USER + 'c2-long-sides.png', [(233,38),(359,108),(523,185),(650,250),(699,351),(632,519),(493,646),(416,582),(281,491),(196,424),(33,290),(61,211),(81,108)], [], True),
  'hex3-c3': ('aj-master-hexagonal-prism-iii', USER + 'c3-yellow-end-face-on.png', [(224,76),(502,76),(644,322),(508,578),(224,578),(71,322)], [], True),
  'dpyr-sides': ('aj-domino-pyramid', DOM + 'yt-iK6eagGEskw-hq1.jpg', [(286,39),(380,192),(235,274),(136,131)],
                 [[(120,60),(205,82),(200,112),(140,132)], [(130,150),(182,165),(178,198),(130,202)], [(328,198),(390,188),(402,245),(330,245)]], False),
  'dpyr-base': ('aj-domino-pyramid', DOM + 'sb-iK6eagGEskw-0.jpg', [(517,366),(574,366),(574,421),(517,421)], [], False),
  'ajpyr-1': ('aj-pyramid', AJ + 'chewies-1.jpg', [(702,158),(1220,822),(453,1323),(431,622)], [], False),
  'ajpyr-2': ('aj-pyramid', AJ + 'chewies-2.jpg', [(747,128),(1203,712),(777,1404),(331,710)], [], False),
}

# key: for each colour the photo shows (its place in the puzzle's list), a point of the file that has it. The fit is
# held to these: a face's colour learned from the picture alone could be any colour, and then a wrong pose scores as well.
SEEN = {
  'tower-a1': {0: (410, 289), 1: (612, 376), 4: (495, 446)},
  'tower-a2': {0: (325, 235), 1: (151, 269), 3: (234, 360)},
  'domino-blue': {4: (203, 253)},
  'domino-green': {0: (132, 595)},
  'domino-purple': {2: (508, 347)},
  'domino-orange': {1: (464, 79)},
  'domino-yellow': {3: (449, 771)},
  'triprism-d1': {0: (181, 378), 3: (192, 186)},
  'triprism-d2': {0: (277, 52), 2: (98, 256), 3: (283, 211)},
  'domino-b3': {0: (157, 246), 1: (304, 307), 2: (82, 122), 3: (306, 153), 4: (134, 92)},
  'hex3-c1': {0: (277, 475), 1: (476, 365), 5: (118, 565), 6: (283, 147)},
  'hex3-c2': {2: (90, 272), 3: (241, 80), 7: (559, 467)},
  'hex3-c3': {6: (394, 271)},
  'hex-museum1': {0: (169, 250), 1: (48, 172), 5: (265, 250), 7: (128, 46)},
  'hex-museum2': {2: (58, 177), 3: (211, 247), 4: (287, 212), 6: (130, 120)},
  'mastertri-1': {2: (225, 295), 3: (245, 199)},
  'mastertri-2': {0: (104, 110), 1: (146, 98), 4: (126, 134)},
  'mastertri-3': {2: (600, 430), 3: (622, 494)},
  'dpyr-sides': {0: (286, 231), 1: (314, 135), 2: (224, 106), 3: (196, 197)},
  'dpyr-base': {4: (529, 386)},
  'ajpyr-1': {0: (733, 370), 1: (550, 485)},
  'ajpyr-2': {2: (412, 698), 3: (1162, 685)},
}

def load(key):
    """The photo cut to the puzzle, its outline there, and where the cut begins."""
    _, file, outline, *_ = SHOTS[key]
    im = cv2.imdecode(np.fromfile('dev-assets/' + file, np.uint8), cv2.IMREAD_COLOR)
    if outline is None:
        m = (np.abs(im.astype(int) - 255).max(2) > 22).astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5)))
        c = max(cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0], key=cv2.contourArea)
        outline = cv2.approxPolyDP(c, 1.5, True)[:, 0]
    p = np.array(outline, float)
    lo, hi = p.min(0), p.max(0); pad = .06 * (hi - lo).max()
    a = np.maximum(np.floor(lo - pad), 0).astype(int); b = np.minimum(np.ceil(hi + pad), [im.shape[1], im.shape[0]]).astype(int)
    im, p = im[a[1]:b[1], a[0]:b[0]], p - a
    if max(im.shape[:2]) < 300:   # tiny video frames
        k = 300 / max(im.shape[:2]); im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC); p, a = p * k, a.astype(float); return im, p, (a, k)
    return im, p, (a.astype(float), 1)

# Photos whose shape is whole but whose colours are not: also every sequence of up to this many turns.
SEQUENCES = {'domino-b3': 4}

def sequences(key, m, im, p, frame, light, deep=4, keep=12):
    """The states up to `deep` turns from solved that the picture is most like, seen by the solved puzzle's camera:
    (agreement, turns, mesh) of the best."""
    cuts, angles = TURNED[key]; _, cam, v, palette = fit(key, m, im, p, frame, light)
    ph = Photo(key, im, p, frame, 150); q = ph.classes(learned(seen_by(v, cam, ph.S), ph, palette, light))
    def value(mm):
        w = lay.View(mm, '', im.shape[:2]); w.Q, w.L, w.O = w.P, w.lab, mm.piece
        return agreement(seen_by(w, cam, ph.S), q, ph)
    met = {np.round(m.P, 2).tobytes()}; level = [((), m)]; best = [(value(m), (), m)]
    for depth in range(1, deep + 1):
        nxt = []
        for turns, mm in level:
            for t in legal(key):
                if turns and turns[-1][:2] == t[:2]: continue
                out = turn(mm, cuts, *t); h = np.round(out.P, 2).tobytes()
                if h in met: continue
                met.add(h); nxt.append((turns + (t,), out))
                val = value(out)
                if len(best) < keep or val > best[-1][0]: best = sorted(best + [(val, turns + (t,), out)], key=lambda x: -x[0])[:keep]
        level = nxt
        print(f'  {depth} turns: {len(level)} states, best {best[0][0]:.3f} at {best[0][1]}', flush=True)
    return best

# A photo one turn from solved: the cuts in the mesh's units, and for each axis the angles its layers can turn by.
QUARTERS, HALF = (90, 180, 270), (180,)
TURNED = {'triprism-d2': (((-1/3, 1/3),) * 3, (QUARTERS,) * 3),
          'domino-b3': (((0,), (-1/3, 1/3), (-1/3, 1/3)), (QUARTERS, HALF, HALF))}

def turn(m, cuts, k, layer, angle):
    """A copy of the mesh with one layer of axis k turned."""
    out = copy.copy(m); T = m.P.reshape(-1, 3, 3).copy()
    n = np.bincount(m.piece, minlength=1000); mean = np.bincount(m.piece, T[..., k].mean(1), 1000) / np.maximum(n, 1)
    hit = np.searchsorted(cuts[k], mean)[m.piece] == layer
    T[hit] = T[hit] @ Rn.from_rotvec(np.eye(3)[k] * np.radians(angle)).as_matrix().T
    out.P = T.reshape(-1, 3)
    return out

WEIGHT = np.array([.6, 1, 1])
STEP = np.array([.12, .12, .12, .15, .15, 1.5, .06])
CLOSE = .3   # the nearest a camera may come, as a share of the distance the search starts from
DRIFT = 18   # how far (Lab, lightness weighted down) a face's colour may be read from the sampled one

def sampled(key, m):
    """The plastic and the colours the photo shows, in Lab, by their class (1 plastic, 2 + colour)."""
    im = cv2.imdecode(np.fromfile('dev-assets/' + SHOTS[key][1], np.uint8), cv2.IMREAD_COLOR)
    lab = lambda a: cv2.cvtColor(np.float32(a)[None, None] / 255, cv2.COLOR_BGR2LAB)[0, 0]
    r = 3 if im.shape[1] > 300 else 2
    return {1: lab(rgb(m.info['plastic'])), **{2 + i: lab(np.median(im[y-r:y+r+1, x-r:x+r+1].reshape(-1, 3), 0)) for i, (x, y) in SEEN[key].items()}}

class Photo:
    """The cut photo at one size: its colours in Lab, the silhouette, and what nothing else covers."""
    def __init__(s, key, im, p, frame, S):
        h, w = im.shape[:2]; k = S / max(h, w)
        s.bgr = cv2.resize(im, (round(w * k), round(h * k)), interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_LINEAR)
        s.L = cv2.cvtColor(s.bgr.astype(np.float32) / 255, cv2.COLOR_BGR2LAB); s.S = S
        inside = np.zeros(s.L.shape[:2], np.uint8); cv2.fillPoly(inside, [(p * k).round().astype(np.int32)], 1); s.inside = inside > 0
        valid = np.ones(s.L.shape[:2], np.uint8); a, kk = frame
        for c in SHOTS[key][3]: cv2.fillPoly(valid, [((np.array(c, float) - a) * kk * k).round().astype(np.int32)], 0)
        s.valid = valid > 0

    def classes(s, col):
        """Every pixel of the silhouette as the nearest of these colours: 1 plastic, 2 + colour; 0 outside."""
        keys = sorted(col); D = np.stack([np.linalg.norm((s.L - col[c]) * WEIGHT, axis=-1) for c in keys], -1)
        return np.where(s.inside, np.array(keys)[D.argmin(-1)], 0)

def seen_by(v, c, S):
    """What a camera sees of the model: 0 nothing, 1 plastic, 2 + colour."""
    R = Rn.from_rotvec(c[:3]).as_matrix(); eye = -np.array([c[3], c[4], -c[5]]) @ R
    v.keep = np.nonzero((v.n * (eye - v.c)).sum(1) > 0)[0]
    t = v.ids(c, S)
    return lay.paint_of(np.where(t < 0, 0, v.L[t]))

def agreement(r, q, ph):
    """How well footprint and silhouette cover each other, plus how much of the two together is the same colour."""
    model, puzzle = (r > 0) & ph.valid, ph.inside & ph.valid; both = model | puzzle
    return (model & puzzle).sum() / max(1, both.sum()) + ((r == q) & both).sum() / max(1, both.sum())

def refine(v, c, ph, q, far, size=1., its=250):
    step = STEP * size
    def f(d):
        # A camera inside the puzzle is not drawn at all: its huge triangles take seconds a picture.
        cam = lay.near(c, d * step)
        return -agreement(seen_by(v, cam, ph.S), q, ph) if cam[5] >= CLOSE * far else 1 + CLOSE - cam[5] / far
    r = minimize(f, np.zeros(7), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([np.zeros(7), np.eye(7)]), maxiter=its, xatol=.02, fatol=1e-5, adaptive=True))
    return -r.fun, lay.near(c, r.x * step)

def learned(r, ph, palette, light):
    """The colours of the faces and the plastic as this photo has them, read where the model says each is."""
    col = dict(palette)
    for c in np.unique(r):
        m = (r == c) & ph.inside & ph.valid
        if c >= 2: m = lay.er(m)
        if c < 1 or m.sum() < 30: continue
        px = ph.L[m]
        if c == 1:
            at = np.percentile(px[:, 0], 60 if light else 40); px = px[px[:, 0] >= at] if light else px[px[:, 0] <= at]
        if int(c) in palette and np.linalg.norm((np.median(px, 0) - palette[int(c)]) * WEIGHT) < DRIFT: col[int(c)] = np.median(px, 0)
    return col

def seats(P):
    """The turns that leave the body where it is (P: the mesh about the body's middle): every way it can sit."""
    axis = np.ones(3) / np.sqrt(3); across = np.array([1, -1, 0]) / np.sqrt(2)
    tries = [Rn.from_matrix(o) for o in group(((0, 90), (1, 90), (2, 90)))]
    for k in range(12):
        spin = Rn.from_rotvec(axis * k * np.pi / 6)
        tries += [spin, spin * Rn.from_rotvec(across * np.pi)]
    n = np.random.default_rng(5).normal(size=(200, 3)); n /= np.linalg.norm(n, axis=1, keepdims=True)
    reach = (P[::3] @ n.T).max(0); out = []
    for t in tries:
        if np.abs((P[::3] @ (n @ t.as_matrix().T).T).max(0) - reach).max() < .06 and all((t * o.inv()).magnitude() > .1 for o in out): out.append(t)
    return out

def group(generators):
    """The rotations these generate (axis, degrees), the identity first."""
    gens = [np.round(Rn.from_rotvec(np.eye(3)[k] * np.radians(a)).as_matrix()) for k, a in generators]
    out = [np.eye(3)]
    for g in out:
        for h in gens:
            if not any((h @ g == o).all() for o in out): out.append(h @ g)
    return out

def fit(key, m, im, p, frame, light, many=1500, keep=8, full=True):
    """The camera: (agreement, camera, view, colours)."""
    ph = Photo(key, im, p, frame, 150); H, W = ph.L.shape[:2]; h, w = im.shape[:2]; M = max(h, w)
    palette = sampled(key, m)
    q = ph.classes(palette)
    v = lay.View(m, '', (h, w)); v.Q, v.L, v.O = v.P, v.lab, m.piece
    far = 7 * m.info['radius']
    pn = np.stack([2 * p[:, 0] / M - w / M, h / M - 2 * p[:, 1] / M], 1); t_lo, t_hi = pn.min(0), pn.max(0)
    sub = v.P[::17]
    def camera(rv):
        at = sub @ Rn.from_rotvec(rv).as_matrix().T - [0, 0, far]; u = at[:, :2] / -at[:, 2:]; lo, hi = u.min(0), u.max(0)
        F = np.sqrt(np.prod((t_hi - t_lo) / (hi - lo))); t = ((t_lo + t_hi) / 2 / F - (lo + hi) / 2) * far
        return np.array([*rv, t[0], t[1], far, np.log(F)])
    rng = np.random.default_rng(3)
    first = ph if full else Photo(key, im, p, frame, 90); first_q = first.classes(palette)
    tries = sorted(((agreement(seen_by(v, camera(rv), first.S), first_q, first), i, rv)
                    for i, rv in enumerate(Rn.random(many, random_state=rng).as_rotvec())), reverse=True)
    kept = []
    for _, _, rv in tries:
        if all((Rn.from_rotvec(rv) * Rn.from_rotvec(o).inv()).magnitude() > .35 for o in kept): kept.append(rv)
        if len(kept) == keep: break
    cams = sorted((refine(v, camera(rv), ph, q, far) for rv in kept), key=lambda t: -t[0])
    if not full: return (*cams[0], v, palette)
    # The same silhouette in every other seat: each from a fresh copy of the best camera found.
    first_best = cams[0][1].copy(); sits = seats(v.P)
    for t in sits[1:]:
        c = first_best.copy(); c[:3] = (Rn.from_rotvec(first_best[:3]) * t).as_rotvec()
        cams.append(refine(v, c, ph, q, far, .5, 150))
    cams.sort(key=lambda t: -t[0])
    best = None
    for val, c in cams[:4]:
        for _ in range(2):
            col = learned(seen_by(v, c, ph.S), ph, palette, light)
            val, c = refine(v, c, ph, ph.classes(col), far, .6)
        if best is None or val > best[0]: best = (val, c)
    big = Photo(key, im, p, frame, 320); c = best[1]
    col = learned(seen_by(v, c, big.S), big, palette, light)
    for size in (.6, .3, .15):
        val, c = refine(v, c, big, big.classes(learned(seen_by(v, c, big.S), big, palette, light)), far, size, 400)
    return val, c, v, palette

def score(key, v, c, im, p, frame, palette, light):
    """Dice over the whole silhouette, how well footprint and silhouette agree, and the sheet."""
    ph = Photo(key, im, p, frame, 640); r = seen_by(v, c, ph.S); col = learned(r, ph, palette, light); q = ph.classes(col)
    A, B = (q > 1) & ph.valid, (r > 1) & ph.valid; same = A & B & (q == r)
    model, puzzle = (r > 0) & ph.valid, ph.inside & ph.valid
    res = dict(dice=round(float(2 * same.sum() / max(1, A.sum() + B.sum())), 3), outline=round(float((model & puzzle).sum() / max(1, (model | puzzle).sum())), 3),
               faces=len([k for k in np.unique(r) if k > 1 and (r == k).sum() > 200]), cam=[round(float(x), 5) for x in c])
    edge = lambda a: cv2.morphologyEx(a.astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((2, 2), np.uint8)) > 0
    over = ph.bgr.copy(); over[edge(r > 1) | edge(r > 0)] = (255, 0, 255); over[edge(ph.inside)] = (0, 255, 0)
    diff = np.zeros_like(ph.bgr); diff[same] = 200; diff[A & ~B] = (0, 0, 255); diff[B & ~A] = (255, 120, 0); diff[A & B & (q != r)] = (0, 200, 255)
    return res, np.hstack([ph.bgr, over, diff])

def variant(puzzle, name):
    """"right", or "mirror" and three digits for the order of the first three colours, as in "mirror-210"."""
    m = Mesh(puzzle, 'right')
    if name.startswith('mirror'):
        # Through the mechanism's middle, which keeps the cuts where they are; the body's middle goes with it.
        m.P = (-m.P).reshape(-1, 3, 3)[:, [0, 2, 1]].reshape(-1, 3); m.info = dict(m.info, middle=[-x for x in m.info['middle']])
    order = name.partition('-')[2]
    if order:
        old = m.lab; m.lab = old.copy()
        for i, j in enumerate(order): m.lab[old == 2 + i] = 2 + int(j)
    return m

lay.raster(np.zeros((3, 3)), np.zeros(1, np.int64), 4, 4)
asked = [a for a in sys.argv[1:] if not a.startswith('--')]
ORDERS = ('', '-021', '-102', '-210', '-120', '-201')

def variants(puzzle):
    if '--mirror' in sys.argv: return ('right', 'mirror')
    if '--try' not in sys.argv: return ('right',)
    if 'hexagonal' in puzzle or 'pyramid' in puzzle: return ('right', 'mirror')
    return tuple((side + order) or 'right' for side in ('', 'mirror') for order in ORDERS)

def legal(key):
    cuts, angles = TURNED[key]
    return [(k, layer, a) for k in range(3) for layer in range(len(cuts[k]) + 1) for a in angles[k]]

for key, (puzzle, file, outline, _, white) in SHOTS.items():
    if asked and key not in asked and puzzle not in asked: continue
    im, p, frame = load(key)
    out = f'fit-out/gridmods/layover/{puzzle}'
    os.makedirs(out, exist_ok=True)
    states = [(name, None) for name in variants(puzzle)]
    if key in TURNED:
        # Every turn of the model and of its mirror image, screened roughly; the best few are fitted in full.
        rough = []
        for name in ('right', 'mirror'):
            for t in legal(key):
                val = fit(key, turn(variant(puzzle, name), TURNED[key][0], *t), im, p, frame, white, 1500, 6, False)[0]
                rough.append((val, name, t))
        rough.sort(reverse=True)
        states = [(name, t) for _, name, t in rough[:5]]
        print(key, 'screened', len(rough), 'states:', '  '.join(f'{n} {t} {v:.3f}' for v, n, t in rough[:8]), flush=True)
    states = [(name, t, turn(variant(puzzle, name), TURNED[key][0], *t) if t else variant(puzzle, name)) for name, t in states]
    if key in SEQUENCES:
        for name in ('right', 'mirror'):
            found = sequences(key, variant(puzzle, name), im, p, frame, white, SEQUENCES[key])
            states += [(name, turns, mesh) for _, turns, mesh in found[:3] if len(turns) > 1]
    results = []
    for name, t, m in states:
        t0 = time.time()
        _, c, v, palette = fit(key, m, im, p, frame, white)
        res, pic = score(key, v, c, im, p, frame, palette, white)
        note = '' if not t else 'turns (axis, layer, degrees): ' + ' '.join(str(x) for x in (t if isinstance(t[0], tuple) else (t,)))
        results.append((res['dice'], name, note, res, pic))
        if not t:
            cv2.imwrite(f'{out}/{key}.{name}.png', pic); json.dump(res, open(f'{out}/{key}.{name}.json', 'w'), indent=1)
        print(f"{key:14} {puzzle:30} {name:10} dice {res['dice']}  outline {res['outline']}  faces {res['faces']}  {time.time() - t0:.0f} s  {note}", flush=True)
    if key in TURNED:
        _, name, note, res, pic = max(results, key=lambda r: r[0])
        cv2.imwrite(f'{out}/{key}.right.png', pic); json.dump(dict(res, state=name + ' ' + note), open(f'{out}/{key}.right.json', 'w'), indent=1)
        print(key, 'best:', name, note, res['dice'], flush=True)
