"""The AJ prisms and pyramids over their photos, with the camera fit and the Dice of layover.py.
  npx vite-node tools/gridmods/export.gen.ts aj-tower-triangle-prism,...          the meshes as in the app
  python tools/gridmods/aj_layover.py [--try] [photo key|puzzle ...]
--try lays over each photo, besides the model, its mirror image, and for a triangular prism every order of the three
sides' colours of both (sheets <key>.<variant>.png): what a wrong handedness or colour order would look like. --quickly: the
model and its mirror image only.
The photos (dev-assets/, not in the repository) have busy backgrounds, so each one's outline was traced by hand: pixels
outside it are left out, and no corner had to be told apart. The camera is searched from random turns of the model, by
outline and colours, and then fitted by layover.run. One process, one thread. Sheets and numbers: fit-out/gridmods/layover/<id>/.
"""
import os, sys, json
os.environ.setdefault('OMP_NUM_THREADS', '1')
import numpy as np, cv2
from scipy.optimize import minimize
from scipy.spatial.transform import Rotation as Rn
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import layover as lay
from render import Mesh, rgb

USER, TRI, MUS, DOM, AJ = 'user-photos/', 'master-triangular-prism/photos/', 'master-hex/photos/', 'domino-pyramid/photos/', 'aj-pyramid/photos/'
# key: puzzle, file, outline in the file's pixels (None: the background is white), more that covers the puzzle, white body.
SHOTS = {
  'tower-a1': ('aj-tower-triangle-prism', USER + 'a1-orange-end.png', [(495,126),(660,419),(690,507),(598,521),(300,525),(295,521),(315,408),(369,307)], [], False),
  'tower-a2': ('aj-tower-triangle-prism', USER + 'a2-green-end.png', [(246,70),(268,100),(315,195),(380,300),(418,361),(429,429),(180,437),(68,435),(90,352),(112,284),(196,148)], [], False),
  'domino-blue': ('aj-triangle-domino', USER + 'b4-all-five-faces.png', [(173,82),(320,351),(16,347)], [], True),
  'domino-green': ('aj-triangle-domino', USER + 'b4-all-five-faces.png', [(57,491),(273,491),(273,835),(66,835)], [], True),
  'domino-purple': ('aj-triangle-domino', USER + 'b4-all-five-faces.png', [(387,312),(566,312),(559,601),(393,601)], [], True),
  'domino-orange': ('aj-triangle-domino', USER + 'b4-all-five-faces.png', [(419,43),(525,46),(522,222),(424,221)], [], True),
  'domino-yellow': ('aj-triangle-domino', USER + 'b4-all-five-faces.png', [(478,675),(588,852),(377,852)], [], True),
  'triprism-d1': ('aj-triangular-prism', USER + 'd1-green-end-red-side.png', [(206,39),(513,160),(580,174),(565,304),(551,369),(364,427),(148,517),(129,487),(52,337),(87,272),(202,69)], [], True),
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
  'hex3-c1': ('aj-master-hexagonal-prism-iii', USER + 'c1-yellow-end-up.png', [(195,70),(403,73),(527,177),(517,314),(488,573),(424,741),(193,734),(93,495),(61,276),(59,173)], [], True),
  'hex3-c2': ('aj-master-hexagonal-prism-iii', USER + 'c2-long-sides.png', [(233,38),(359,108),(523,185),(650,250),(699,351),(632,519),(493,646),(416,582),(281,491),(196,424),(33,290),(61,211),(81,108)], [], True),
  'hex3-c3': ('aj-master-hexagonal-prism-iii', USER + 'c3-yellow-end-face-on.png', [(224,76),(502,76),(644,322),(508,578),(224,578),(71,322)], [], True),
  'dpyr-sides': ('aj-domino-pyramid', DOM + 'yt-iK6eagGEskw-hq1.jpg', [(286,39),(380,192),(235,274),(136,131)],
                 [[(120,60),(205,82),(200,112),(140,132)], [(130,150),(182,165),(178,198),(130,202)], [(328,198),(390,188),(402,245),(330,245)]], False),
  'dpyr-base': ('aj-domino-pyramid', DOM + 'sb-iK6eagGEskw-0.jpg', [(517,366),(574,366),(574,421),(517,421)], [], False),
  'ajpyr-1': ('aj-pyramid', AJ + 'chewies-1.jpg', [(702,158),(1220,822),(453,1323),(431,622)], [], False),
  'ajpyr-2': ('aj-pyramid', AJ + 'chewies-2.jpg', [(745,128),(1062,709),(775,1404),(330,709)], [], False),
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

def blanks(key, im, p, frame):
    """Polygons layover leaves out: all outside the outline (a little widened), and what else covers the puzzle."""
    h, w = im.shape[:2]; mid = p.mean(0); q = mid + (p - mid) * 1.025
    ring = [(-2, -2), (w + 2, -2), (w + 2, h + 2), (-2, h + 2), (-2, -2), *q[::-1], q[::-1][0], (-2, -2)]
    a, k = frame
    return [np.array(ring).round().astype(int).tolist()] + [((np.array(c, float) - a) * k).round().astype(int).tolist() for c in SHOTS[key][3]]

# The cuts of a puzzle whose photo shows one turn, in the mesh's units.
TURNED = {'triprism-d2': ((-1/3, 1/3),) * 3, 'domino-b3': ((0,), (-1/3, 1/3), (-1/3, 1/3))}

def turn(m, cuts, k, layer, angle):
    """A copy of the mesh with one layer of axis k turned."""
    import copy
    out = copy.copy(m); T = m.P.reshape(-1, 3, 3).copy()
    n = np.bincount(m.piece, minlength=1000); mean = np.bincount(m.piece, T[..., k].mean(1), 1000) / np.maximum(n, 1)
    hit = np.searchsorted(cuts[k], mean)[m.piece] == layer
    T[hit] = T[hit] @ Rn.from_rotvec(np.eye(3)[k] * np.radians(angle)).as_matrix().T
    out.P = T.reshape(-1, 3)
    return out

# Colours (by their place in the puzzle's list) a photo does not show, but which the search would read into it: an orange
# photographs like red, a purple like blue, and the pose found then has the wrong face forward.
UNSEEN = {'tower-a1': (2,), 'tower-a2': (2,), 'domino-purple': (4,)}

def start(key, m, im, p, many=1800):
    """A first camera: the best of many turns of the model by outline and colours, then touched up."""
    S = 130; h, w = im.shape[:2]; M = max(h, w); k = S / M
    small = cv2.resize(im, (round(w * k), round(h * k)), interpolation=cv2.INTER_AREA); H, W = small.shape[:2]
    inside = np.zeros((H, W), np.uint8); cv2.fillPoly(inside, [(p * k).round().astype(np.int32)], 1); inside = inside > 0
    lab = lambda a: cv2.cvtColor(np.float32(a) / 255, cv2.COLOR_BGR2LAB)
    names = [m.info['plastic']] + m.info['colors']; ref = lab(np.stack([rgb(c) for c in names])[None])[0]
    for i in UNSEEN.get(key, ()): ref[1 + i] = 1e4
    seen = np.linalg.norm((lab(small)[:, :, None] - ref) * [.45, 1, 1], axis=-1).argmin(-1) + 1   # 1 plastic, 2 + colour
    v = lay.View(m, '', (h, w)); v.Q, v.L, v.O = v.P, v.lab, m.piece
    P = v.P; radius = m.info['radius']; D = 7 * radius
    pn = np.stack([2 * p[:, 0] / M - w / M, h / M - 2 * p[:, 1] / M], 1); t_lo, t_hi = pn.min(0), pn.max(0)
    sub = P[::17]
    def camera(rv):
        q = sub @ Rn.from_rotvec(rv).as_matrix().T - [0, 0, D]; u = q[:, :2] / -q[:, 2:]; lo, hi = u.min(0), u.max(0)
        F = np.sqrt(np.prod((t_hi - t_lo) / (hi - lo))); t = ((t_lo + t_hi) / 2 / F - (lo + hi) / 2) * D
        return np.array([*rv, t[0], t[1], D, np.log(F)])
    def score(c):
        R = Rn.from_rotvec(c[:3]).as_matrix(); eye = -np.array([c[3], c[4], -c[5]]) @ R
        v.keep = np.nonzero((v.n * (eye - v.c)).sum(1) > 0)[0]
        t = v.ids(c, S); r = np.where(t < 0, 0, v.L[t])[:H, :W]; hh, ww = r.shape
        model = r > 0; ins = inside[:hh, :ww]
        iou = (model & ins).sum() / max(1, (model | ins).sum())
        both = (r > 1) & ins
        same = (lay.paint_of(r)[both] == seen[:hh, :ww][both]).mean() if both.any() else 0
        return iou + same - 4 * max(0, .6 - c[5] / D)   # a camera close to the model matches colours it has no right to
    rng = np.random.default_rng(3)
    tries = sorted(((score(camera(rv)), i, rv) for i, rv in enumerate(Rn.random(many, random_state=rng).as_rotvec())), reverse=True)
    kept = []
    for s, _, rv in tries:
        if all((Rn.from_rotvec(rv) * Rn.from_rotvec(o).inv()).magnitude() > .35 for o in kept): kept.append(rv)
        if len(kept) == 6: break
    step = np.array([.12, .12, .12, .15, .15, 1.5, .06])
    best = None
    for rv in kept:
        c = camera(rv)
        f = lambda d: -score(lay.near(c, d * step))
        r = minimize(f, np.zeros(7), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([np.zeros(7), np.eye(7)]), maxiter=220, xatol=.02, fatol=1e-4, adaptive=True))
        if best is None or r.fun < best[0]: best = (r.fun, lay.near(c, r.x * step))
    return best[1], -best[0]

def variant(puzzle, name):
    """"right", or "mirror" and three digits for the order of the first three colours, as in "mirror-210"."""
    m = Mesh(puzzle, 'right')
    if name.startswith('mirror'):
        mid = np.array(m.info['middle']); T = (2 * mid - m.P).reshape(-1, 3, 3)[:, [0, 2, 1]]; m.P = T.reshape(-1, 3)
    order = name.partition('-')[2]
    if order:
        old = m.lab; m.lab = old.copy()
        for i, j in enumerate(order): m.lab[old == 2 + i] = 2 + int(j)
    return m

lay.raster(np.zeros((3, 3)), np.zeros(1, np.int64), 4, 4)
asked = [a for a in sys.argv[1:] if not a.startswith('--')]
ORDERS = ('', '-021', '-102', '-210', '-120', '-201')

def variants(puzzle):
    if '--try' not in sys.argv: return ('right',)
    if 'hexagonal' in puzzle or 'pyramid' in puzzle or '--quickly' in sys.argv: return ('right', 'mirror')
    return tuple((side + order) or 'right' for side in ('', 'mirror') for order in ORDERS)

for key, (puzzle, file, outline, _, white) in SHOTS.items():
    if asked and key not in asked and puzzle not in asked: continue
    im, p, frame = load(key)
    lay.raw = lambda _k, im=im: (im, None)
    os.makedirs(f'fit-out/gridmods/layover/{puzzle}', exist_ok=True)
    for name in variants(puzzle):
        m = variant(puzzle, name)
        note = ''
        if key in TURNED:
            cuts = TURNED[key]
            every = [(k, layer, a) for k in range(3) for layer in range(len(cuts[k]) + 1) for a in (90, 180, 270)]
            best = max(every, key=lambda t: start(key, turn(m, cuts, *t), im, p, 500)[1])
            m = turn(m, cuts, *best); note = f' turn axis {best[0]} layer {best[1]} by {best[2]}'
        cam, found = start(key, m, im, p)
        lay.USE = {key: {'puzzle': puzzle, 'cam': [float(x) for x in cam], 'blank': blanks(key, im, p, frame), 'clean': True, 'light': white}}
        lay.Mesh = lambda *_, m=m: m
        _, _, res, pic = lay.run((key, 'right', False))
        cv2.imwrite(f'fit-out/gridmods/layover/{puzzle}/{key}.{name}.png', pic)
        json.dump(res, open(f'fit-out/gridmods/layover/{puzzle}/{key}{"" if name == "right" else "." + name}.json', 'w'), indent=1)
        print(f"{key:14} {puzzle:30} {name:10} dice {res['dice']}  faces {res['faces']}  start {found:.3f}  {res['s']} s{note}", flush=True)
