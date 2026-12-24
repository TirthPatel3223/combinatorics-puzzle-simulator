"""The layover for Calvin's Super cuboids: no stickers, no black, and photographed inside a clear box with a seal on it.

  python tools/super-cuboids/boxed.py [name filter]

The app's meshes are drawn with their stickers grown over the whole cubie (the app keeps its black borders) and compared colour by colour.
Fitted are the camera and the angles of the layers that were part-turned in the box. Where the model shows plastic without a sticker,
where the seal is and where the box itself is coloured, nothing is compared. The circles are found in the photo by their groove alone.
"""
import itertools, json, os, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import cv2, numpy as np
from scipy.optimize import least_squares, minimize
sys.path.insert(0, os.path.dirname(__file__))
from raster import OUT, load, project, render, rot
from layover import SRC, UP, imread

PLAIN = {'look': {'stickerMargin': .016, 'cornerRadius': .004, 'stickerRadius': .004}}
AX = {'X': 0, 'Y': 1, 'Z': 2}


def classes(bgr):
    """0 none, 1 white, 2 yellow, 3 orange, 4 red, 5 green, 6 blue."""
    h, s, v = cv2.split(cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)); c = np.zeros(h.shape, np.uint8)
    c[(h < 4) | (h > 165)] = 4; c[(h >= 4) & (h < 17)] = 3; c[(h >= 17) & (h < 38)] = 2; c[(h >= 38) & (h < 92)] = 5; c[(h >= 92) & (h <= 165)] = 6
    c[s < 85] = 1; c[v < 45] = 0
    return c


def sampled(bgr, seeds, scale=1.):
    """The class of the nearest sample taken off this very photo: seeds are (class, x, y), lightness counts for less than hue."""
    lab = cv2.cvtColor(bgr.astype(np.float32) / 255, cv2.COLOR_BGR2LAB) * np.array([.35, 1, 1], np.float32); h, w = lab.shape[:2]
    v = np.array([np.median(lab[max(0, y - 5):y + 6, max(0, x - 5):x + 6].reshape(-1, 3), 0) for _, x, y in seeds]); best = np.full((h, w), 1e9, np.float32); c = np.zeros((h, w), np.uint8)
    for (k, _, _), q in zip(seeds, v): d = ((lab - q) ** 2).sum(2); m = d < best; best[m] = d[m]; c[m] = k
    return c


def spin(tris, turns, deg):
    t = tris.copy()
    for turn, d in zip(turns, deg):
        v = np.zeros(3); v[AX[turn['axis']]] = np.radians(d); m = np.isin(t[:, 13], turn['pieces'])
        t[m, :9] = (t[m, :9].reshape(-1, 3) @ rot(v).T).reshape(-1, 9)
    return t


def tally(tris, cam, C, use, size, body=None):
    """Overlap of every colour, as pixel counts."""
    img, kind, ib = render(tris, cam, size, False); R = classes(img); R[kind <= 0] = 0
    # A puzzle with stickers has a plastic colour of its own, and then that is compared too.
    if body == 'white': R[kind == 0] = 1
    ok = use & ((kind != 0) | (body is not None)); inside = kind >= 0; out = {}
    for c in range(1, 7):
        r = (R == c) & ok; p = (C == c) & ok
        if c == 1: p &= inside                       # the grey table counts as white
        if r.sum() > 40: out[c] = (2 * (r & p).sum(), r.sum() + p.sum())
        elif p.sum(): out[c] = (0, (p & inside).sum() + .3 * p.sum())
    return out, img, kind


def total(t): return sum(a for a, _ in t.values()) / max(1, sum(b for _, b in t.values()))


STEP = np.array([.04, .04, .04, .08, .08, 1., .03])


def fit(tris, turns, C, use, cam, deg, n, step, body=None):
    size = (C.shape[1], C.shape[0]); k = len(deg)
    def at(p):
        c = cam + p[:7] * STEP; c[6] = cam[6] * c[5] / cam[5] * (1 + p[6] * .03); return c, np.array(deg) + p[7:] * 6
    def cost(p):
        c, d = at(p)
        return 1. if not 5 < c[5] < 80 else 1 - total(tally(spin(tris, turns, d), c, C, use, size, body)[0])
    r = minimize(cost, np.zeros(7 + k), method='Nelder-Mead', options=dict(maxfev=n, initial_simplex=np.vstack([np.zeros(7 + k), np.eye(7 + k) * step]), adaptive=True, xatol=1e-3, fatol=1e-5))
    return (*at(r.x), 1 - r.fun)


def groove(im, tris, cam, faces, use):
    """Strength of the line along circles of different radius, on the faces that have one and are seen well."""
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32); s = im.shape[1] / 700
    line = np.abs(cv2.GaussianBlur(g, (0, 0), 1.2 * s) - cv2.GaussianBlur(g, (0, 0), 3.5 * s)); line = np.minimum(line, 9)
    h, w = g.shape; _, kind, _ = render(tris, cam, (w, h), None) if False else render(tris, cam, (w, h), False); out = {}
    N = {'U': (1, 1), 'D': (1, -1), 'R': (0, 1), 'L': (0, -1), 'F': (2, 1), 'B': (2, -1)}; a = np.linspace(0, 2 * np.pi, 720, endpoint=False)
    zb = {}
    for f in faces:
        ax, sg = N[f]; u, v = [i for i in range(3) if i != ax]; prof = []
        rs = np.arange(1.0, 1.42, .01)
        # Keep to the points of the face that are really in sight: a pixel there must belong to it.
        X = np.zeros((len(rs), len(a), 3)); X[..., ax] = 1.5 * sg; X[..., u] = rs[:, None] * np.cos(a); X[..., v] = rs[:, None] * np.sin(a)
        P, Z = project(cam, X, (w, h)); n = np.zeros(3); n[ax] = sg
        eye = rot(cam[:3]).T @ np.array([-cam[3], -cam[4], cam[5]])
        if n @ (eye - n * 1.5) <= 0: continue
        ij = np.round(P - .5).astype(int); inb = (ij[..., 0] >= 0) & (ij[..., 0] < w) & (ij[..., 1] >= 0) & (ij[..., 1] < h); ij[~inb] = 0
        depth = zbuffer(tris, cam, (w, h)); vis = inb & use[ij[..., 1], ij[..., 0]] & (np.abs(1 / np.maximum(depth[ij[..., 1], ij[..., 0]], 1e-9) - 1 / Z) < .12)
        # Away from the straight cuts, which are lines too.
        c = np.minimum(np.abs(np.abs(X[..., u]) - .5), np.abs(np.abs(X[..., v]) - .5)) > .07; vis &= c
        keep = vis.all(0)
        if keep.sum() < 90: continue
        prof = line[ij[..., 1], ij[..., 0]][:, keep].mean(1); prof = np.convolve(np.pad(prof, 1, 'edge'), [.25, .5, .25], 'valid')
        out[f] = (float(rs[prof.argmax()]), float(prof.max() / np.median(prof)), int(keep.sum()))
    return out


def zbuffer(tris, cam, size):
    ib = render(tris, cam, size, None); V = tris[:, :9].reshape(-1, 3, 3); P, Z = project(cam, V, size); d = np.zeros(ib.shape); y, x = np.nonzero(ib >= 0); i = ib[y, x]
    p = P[i]; q = np.stack([x + .5, y + .5], 1); A = p[:, 1] - p[:, 0]; B = p[:, 2] - p[:, 0]; r = q - p[:, 0]; det = A[:, 0] * B[:, 1] - A[:, 1] * B[:, 0]
    b = (r[:, 0] * B[:, 1] - r[:, 1] * B[:, 0]) / det; c = (A[:, 0] * r[:, 1] - A[:, 1] * r[:, 0]) / det
    d[y, x] = Z[i, 0] * (1 - b - c) + Z[i, 1] * b + Z[i, 2] * c; return d


def run(job):
    cv2.setNumThreads(1); x0, y0, x1, y1 = job['roi']; im = imread(SRC + job['photo'])[y0:y1, x0:x1]; h, w = im.shape[:2]
    use = np.ones((h, w), np.uint8)
    if 'outline' in job: use[:] = 0; cv2.fillPoly(use, [np.array(job['outline'], np.int32) - [x0, y0]], 1); use = cv2.dilate(use, np.ones((7, 7), np.uint8))
    for e in job.get('skip', []):
        if len(e) == 5: cv2.ellipse(use, ((e[0] - x0, e[1] - y0), (2 * e[2], 2 * e[3]), e[4]), 0, -1)
        else: cv2.fillPoly(use, [np.array(e, np.int32).reshape(-1, 2) - [x0, y0]], 0)
    turns = json.load(open(f"{OUT}/{job['name']}.json")); guess = [d for _, d in job['partial']]
    small = load(job['name'] + '-fit'); g = cv2.GaussianBlur(im, (0, 0), 1.2)
    C0 = sampled(g, [('kwyorgb'.index(k), x - x0, y - y0) for k, x, y in job['seeds']]) if 'seeds' in job else classes(g)
    full = use > 0
    if job.get('body') == 'black':
        # Black lines: darker than half way between the darkest and the lightest thing within a cubie's width.
        v = cv2.cvtColor(g, cv2.COLOR_BGR2LAB)[..., 0].astype(np.float32); n = np.ones((61, 61), np.uint8); lo, hi = cv2.blur(cv2.erode(v, n), (61, 61)), cv2.blur(cv2.dilate(v, n), (61, 61)); C0[v < lo + np.where(C0 == 5, *job.get('half', (.28, .45))) * (hi - lo)] = 0  # the green side is behind the haze of the box
    def at(width):
        z = (width, round(h * width / w)); return cv2.resize(C0, z, interpolation=0), cv2.resize(use, z, interpolation=0) > 0
    body = job.get('body'); X = np.array(job['points'], float); px = (X[:, 3:] - [x0, y0]) / w
    # A first camera from corners read off the photo by hand, good to a few pixels. The colours decide the rest.
    def off(c): return np.r_[((project(c, X[:, :3], (1000, 1000 * h / w))[0] / 1000 - px) * 1000).ravel(), np.log(c[5] / 16) * 25]
    best = []
    f0 = 16 * np.linalg.norm(px - px.mean(0)) / np.linalg.norm(X[:, :3] - X[:, :3].mean(0)); m0 = (px.mean(0) - [.5, h / w / 2]) * 16 / f0
    for a in range(-180, 180, 30):
        q = cv2.Rodrigues(rot(np.array([np.radians(30), 0, 0])) @ rot(np.array([0, np.radians(a), 0])) @ UP[job.get('up', 'U')])[0].ravel()
        try: best.append(least_squares(off, np.r_[q, m0[0], -m0[1], 16, f0], x_scale=[.1, .1, .1, .3, .3, 3, .3], max_nfev=120, bounds=([-19] * 5 + [6, .2], [19] * 5 + [60, 29])))
        except ValueError: pass
    # Seen from far off, a box and its hollow opposite look alike, so the colours choose among the good ones.
    best.sort(key=lambda t: t.cost); cams = []
    for t in best:
        if t.cost < 30 * best[0].cost + 200 and all(np.abs(rot(t.x[:3]) - rot(c.x[:3])).max() > .15 for c in cams): cams.append(t)
    C, U = at(150); sz = (C.shape[1], C.shape[0]); T = spin(small, turns, [g[0] if isinstance(g, (list, tuple)) else g for g in guess])
    pick = max(cams, key=lambda t: total(tally(T, t.x, C, U, sz, body)[0])); cam = pick.x; first = float(np.sqrt(np.mean(off(cam)[:-1] ** 2)) * w / 1000)
    # A part-turned layer may have been turned either way: try all given starts on a small picture.
    ways = [fit(small, turns, C, U, cam, list(g), 130 if guess else 1, .5, body) for g in itertools.product(*[g if isinstance(g, (list, tuple)) else (g,) for g in guess])]
    cam, deg, s = max(ways, key=lambda t: t[2])
    for width, n, st in ((200, 220, .6), (min(w, 420), 240, .35), (min(w, 420), 160, .2), (min(w, 420), 140, .1)): C, U = at(width); cam, deg, s = fit(small, turns, C, U, cam, deg, n, st, body)
    tris = spin(load(job['name']), turns, deg); t, img, kind = tally(tris, cam, C0, full, (w, h), body)
    names = ['', 'white', 'yellow', 'orange', 'red', 'green', 'blue']; sc = {names[c]: a / b for c, (a, b) in t.items() if b > .02 * sum(q for _, q in t.values())}
    bad = None
    if os.path.exists(f"{OUT}/{job['name']}-bad-fit.bin"):
        C, U = at(min(w, 420)); b = load(job['name'] + '-bad-fit'); tb = json.load(open(f"{OUT}/{job['name']}-bad.json")); bad = fit(b, tb, C, U, cam, [0] * len(tb), 200, .7, body)[2]
    gr = groove(im, tris, cam, job['circles'], full)
    line = im.copy(); R = np.zeros((h, w), np.uint8); shade = render(tris, cam, (w, h))[0]
    for c in range(1, 7): cs, _ = cv2.findContours(((classes(img) == c) & (kind > 0)).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); cv2.drawContours(line, cs, -1, (255, 0, 255), 1)
    grey = im.copy(); grey[~full] = (170, 170, 170)
    cv2.imwrite(f"{OUT}/{job['name']}-layover.png", np.hstack([grey, shade, cv2.addWeighted(im, .5, shade, .5, 0), line]))
    return job['name'], total(t), sc, bad, gr, [round(float(d)) for d in deg], cam, first


JOBS = []


def job(name, id, photo, roi, circles, alg='', partial=(), **k): JOBS.append(dict(name=name, id=id, photo=photo if '/' in photo else f'photos/calvins-3x3x5-{photo}-1.jpg', roi=roi, circles=circles, alg=alg, partial=list(partial), **k))


# The control: another member of the family, or the same one without its turns, in the right colours.
CU, IC = '3x3x5-super-cuboid', '3x3x4-super-icube'
job('c-cuboid', CU, 'super-cuboid', (60, 40, 620, 780), 'FR', bad=IC, skip=[(511, 328, 90, 106, 0), (60, 500, 370, 770, 370, 780, 60, 780), (330, 780, 620, 590, 620, 780)],
    points=[(1.5, 2.5, 1.5, 343, 297), (-1.5, 2.5, 1.5, 93, 165), (1.5, 2.5, -1.5, 584, 154), (1.5, -2.5, 1.5, 352, 724)])
job('c-icube', IC, 'super-i-cube', (50, 30, 610, 640), 'FR', bad=CU, skip=[(513, 288, 86, 104, 0), (50, 500, 330, 660, 50, 640), (300, 640, 610, 500, 610, 640)],
    points=[(1.5, 2.5, 1.5, 314, 304), (-1.5, 2.5, 1.5, 78, 158), (1.5, 2.5, -1.5, 560, 154), (1.5, -1.5, 1.5, 319, 636)])
SEMI = [(1.5, .5, .5, 400, 457), (1.5, -.5, .5, 406, 551), (1.5, -1.5, .5, 410, 644), (1.5, .5, -.5, 489, 411), (1.5, -.5, -.5, 493, 500), (1.5, -1.5, -.5, 496, 593),
        (.5, -.5, 1.5, 234, 551), (.5, -1.5, 1.5, 242, 642), (-.5, .5, 1.5, 149, 406), (-.5, -.5, 1.5, 158, 517)]
job('c-semi-black', '3x3x5-super-semi', 'semi-super-cuboid-adjacent-circles', (30, 60, 620, 830), 'FR', bad='3x3x5-super-semi', thin=1.02, body='black', points=SEMI,
    seeds=[('o', 320, 85), ('o', 305, 160), ('o', 310, 242), ('o', 133, 172), ('g', 102, 209), ('g', 245, 290), ('g', 139, 458), ('g', 267, 490), ('w', 337, 312), ('w', 426, 247), ('w', 345, 471), ('w', 447, 483), ('w', 457, 545), ('w', 535, 490), ('w', 357, 632)],
    skip=[(491, 337, 100, 100, 0), (170, 480, 205, 425, 255, 432, 285, 480, 240, 520, 205, 525), (30, 500, 90, 520, 326, 731, 326, 830, 30, 830), (326, 690, 395, 645, 609, 550, 620, 830, 326, 830)])
job('c-semi-white', '3x3x5-super-semi', 'semi-super-cuboid-adjacent-circles', (670, 60, 1250, 830), 'FR', bad='3x3x5-super-semi', thin=1.02, body='white',
    points=[(-1.5, 1.5, 1.5, 699, 282), (1.5, 1.5, 1.5, 945, 386), (1.5, -1.5, 1.5, 949, 679), (-1.5, -1.5, 1.5, 710, 556)],
    skip=[(1140, 340, 100, 100, 0), (670, 500, 740, 535, 965, 735, 965, 830, 670, 830), (960, 690, 1030, 650, 1245, 545, 1250, 830, 960, 830)])
job('c-crossoid', '3x3x5-super-crossoid', 'super-crossoid', (170, 60, 850, 880), 'F', partial=[('U', (30, 50)), ('D', -30)], bad='3x3x5-super-crossoid', palette='crossoid', skip=[(675, 451, 150, 92, 0)],
    seeds=[('r', 220, 440), ('r', 240, 660), ('r', 420, 680), ('r', 700, 600), ('r', 640, 310), ('y', 330, 220), ('y', 560, 230), ('y', 210, 300), ('y', 620, 180), ('b', 330, 330), ('b', 280, 250), ('g', 590, 740), ('g', 600, 800), ('r', 520, 780), ('b', 415, 430), ('y', 770, 370)],
    points=[(-2.5, 1.5, 1.5, 176, 415), (2.5, 1.5, 1.5, 812, 421), (-2.5, -1.5, 1.5, 184, 726), (2.5, -1.5, 1.5, 808, 719), (-2.5, 1.5, -1.5, 213, 221), (2.5, 1.5, -1.5, 805, 226)],
    outline=[(178, 415), (209, 222), (248, 222), (248, 179), (555, 89), (755, 251), (805, 225), (815, 420), (810, 722), (697, 730), (574, 851), (222, 743), (184, 728)])
job('c-temple', '3x3x5-super-temple', 'super-temple-cube', (150, 60, 830, 880), 'F', partial=[('U', (30, 50)), ('D', -30)], bad='3x3x5-super-temple', palette='crossoid', skip=[(652, 466, 150, 90, 0)],
    seeds=[('r', 220, 440), ('r', 240, 660), ('r', 420, 680), ('r', 700, 600), ('r', 640, 310), ('y', 330, 220), ('y', 560, 230), ('y', 210, 300), ('y', 620, 180), ('b', 330, 320), ('b', 262, 240), ('b', 390, 420), ('g', 570, 735), ('g', 580, 800), ('r', 500, 780), ('y', 760, 370)],
    points=[(-2.5, 1.5, 1.5, 171, 421), (2.5, 1.5, 1.5, 800, 421), (-2.5, -1.5, 1.5, 186, 725), (2.5, -1.5, 1.5, 791, 719), (-2.5, 1.5, -1.5, 200, 226), (2.5, 1.5, -1.5, 779, 223)],
    outline=[(171, 421), (200, 226), (238, 226), (238, 188), (526, 81), (740, 251), (779, 223), (800, 421), (791, 722), (665, 730), (559, 851), (200, 743), (186, 728)])
job('c-l', '3x3x5-super-l-cube', 'super-l-cube', (230, 110, 830, 860), 'B', '2U2 D2', [('R', (-55, 125)), ('Lo', (-30, -50))], up='R', bad='3x3x5-super-l-cube', palette='l-cube', skip=[(631, 440, 152, 90, 0)],
    seeds=[('o', 360, 500), ('o', 380, 680), ('o', 580, 660), ('o', 750, 670), ('o', 740, 560), ('o', 590, 560), ('o', 610, 600), ('o', 740, 480), ('o', 330, 730), ('o', 500, 760), ('o', 290, 700), ('o', 650, 250), ('r', 470, 460), ('r', 480, 630), ('r', 320, 280), ('r', 400, 340), ('y', 430, 250), ('y', 580, 190), ('y', 380, 220), ('w', 340, 400), ('w', 560, 330), ('w', 740, 240), ('g', 570, 750), ('g', 570, 800)],
    points=[(1.5, -1.5, -1.5, 305, 415), (-1.5, -1.5, -1.5, 311, 713), (-1.5, 2.5, -1.5, 786, 700), (1.5, 2.5, -1.5, 796, 415), (1.5, 2.5, 1.5, 754, 209)],
    outline=[(303, 412), (290, 339), (288, 236), (605, 136), (658, 183), (680, 215), (754, 209), (784, 319), (800, 412), (787, 700), (674, 704), (558, 838), (452, 803), (356, 773), (253, 750), (252, 654), (309, 611)])
job('c-t', '3x3x5-super-t-cube', 'super-t-cube', (180, 170, 850, 890), 'F', 'F2 B2', [('Uo', (-60, -80, -100, -120)), ('D', 0)], up='D', bad='3x3x5-super-t-cube', palette='t-cube', skip=[(669, 475, 152, 90, 0)],
    seeds=[('b', 250, 480), ('b', 260, 600), ('b', 400, 720), ('b', 760, 620), ('b', 640, 600), ('b', 780, 520), ('b', 640, 760), ('b', 700, 740), ('r', 260, 390), ('r', 520, 380), ('r', 250, 260), ('r', 770, 260), ('r', 800, 370), ('r', 400, 400), ('r', 640, 340), ('o', 400, 220), ('b', 620, 700), ('y', 545, 830), ('o', 520, 280), ('o', 260, 320), ('o', 780, 320), ('o', 640, 220), ('y', 510, 790), ('y', 320, 770), ('y', 690, 300), ('w', 335, 300)],
    points=[(2.5, -1.5, 1.5, 192, 438), (2.5, 1.5, 1.5, 208, 744), (-2.5, 1.5, 1.5, 829, 750), (-2.5, -1.5, 1.5, 842, 447), (2.5, -1.5, -1.5, 226, 238), (-2.5, -1.5, -1.5, 827, 244)],
    outline=[(192, 440), (211, 241), (320, 237), (331, 188), (711, 193), (715, 241), (827, 241), (844, 440), (831, 750), (642, 751), (593, 885), (487, 860), (396, 817), (287, 784), (280, 748), (206, 745)])
job('c-trio', '3x3x5-super-trio', 'super-trio-cube', (180, 120, 860, 890), 'UR', '2B2 F2', [('U', (30, 55, -30, -55)), ('R', (14, -14))], bad='3x3x5-super-trio', palette='trio', skip=[(644, 513, 146, 90, 0)],
    seeds=[('o', 380, 200), ('o', 480, 300), ('o', 330, 480), ('o', 400, 500), ('w', 520, 390), ('w', 300, 580), ('w', 300, 660), ('w', 340, 770), ('w', 420, 620), ('w', 400, 740), ('r', 260, 380), ('r', 640, 250), ('r', 700, 350), ('r', 470, 470), ('r', 440, 740), ('y', 230, 460), ('y', 240, 650), ('y', 600, 650), ('y', 600, 740), ('y', 510, 730), ('y', 480, 800), ('y', 470, 600), ('y', 265, 740), ('b', 700, 700), ('b', 740, 640), ('b', 760, 420), ('b', 600, 820), ('b', 700, 260), ('b', 690, 760)],
    points=[(1.5, 1.5, 1.5, 204, 425), (1.5, -2.5, 1.5, 256, 783), (1.5, -1.5, -2.5, 669, 807), (1.5, -0.5, -2.5, 665, 707), (1.5, -1.5, -1.5, 557, 778), (1.5, -2.5, -0.5, 454, 845), (1.5, -2.5, -1.5, 554, 872), (-1.5, 1.5, -2.5, 799, 307)],
    outline=[(204, 421), (321, 268), (306, 164), (410, 143), (503, 243), (699, 193), (731, 279), (799, 307), (796, 457), (724, 743), (669, 809), (610, 865), (556, 871), (454, 846), (454, 814), (417, 827), (319, 814), (299, 786), (260, 782)])

# Not Calvin's, but the same kind of fit: few stickers or a blurred picture.
THICK = {'look': {'cornerRadius': .13, 'stickerMargin': .1, 'stickerRadius': .11}}
job('z114-a', '1x1x4', 'photos/ziina-1x1x4-1.png', (290, 40, 490, 560), '', body='dark', bad='1x1x4', badlook=THICK, palette='ziina',
    points=[(-0.5, 2, -0.5, 317, 101), (-0.5, 2, 0.5, 420, 116), (0.5, 2, 0.5, 459, 80), (-0.5, -2, -0.5, 318, 518), (-0.5, -2, 0.5, 421, 534), (0.5, -2, 0.5, 458, 494)])
job('z114-c', '1x1x4', 'photos/ziina-1x1x4-5.jpg', (425, 665, 1170, 1180), '', "U' 2U' D'", body='dark', bad='1x1x4', badlook=THICK, palette='ziina', up='L',
    skip=[(425, 665, 680, 665, 650, 800, 600, 830, 425, 890)],
    seeds=[('r', 628, 882), ('r', 560, 861), ('r', 506, 888), ('r', 831, 949), ('r', 804, 1044), ('y', 764, 828), ('y', 967, 895), ('y', 953, 990), ('o', 899, 767), ('o', 804, 767), ('o', 1089, 841), ('o', 1075, 922),
           ('w', 682, 1004), ('w', 1001, 719), ('w', 709, 1098), ('b', 520, 949), ('b', 527, 1105), ('k', 899, 699), ('k', 967, 1058), ('k', 831, 1139), ('k', 1035, 1044), ('k', 1136, 1004), ('k', 1001, 1017)],
    points=[(0.5, -2, 0.5, 612, 941), (-0.5, -2, 0.5, 442, 895), (0.5, -2, -0.5, 609, 1158), (-0.5, -2, -0.5, 440, 1104), (0.5, 2, 0.5, 1151, 720), (0.5, 2, -0.5, 1144, 912), (-0.5, 2, 0.5, 988, 677), (0.5, 0, 0.5, 901, 822), (0.5, 0, -0.5, 898, 1020)])
job('tomz-b', '4x4x6-super', 'photos/tomz-super-4x4x6-cuboid-1-1.jpg', (125, 45, 395, 420), '', body='black', half=(.5, .5), bad='4x4x6-super', badlook={'framed': False}, palette='tomz',
    skip=[(120, 40, 199, 60, 212, 372, 120, 420), (205, 374, 230, 355, 265, 352, 282, 370, 400, 362, 400, 425, 205, 425), (373, 40, 400, 40, 400, 425, 373, 425), (358, 114, 92, 66, 0)],
    seeds=[('w', 232, 110), ('w', 296, 219), ('w', 344, 208), ('w', 243, 337), ('b', 210, 107), ('b', 217, 222), ('b', 275, 278), ('r', 232, 85), ('g', 363, 272), ('o', 299, 355)],
    points=[(-2, 2, -1, 259, 131), (-2, 1, -1, 263, 191), (-2, 0, -1, 266, 253), (-2, -1, -1, 269, 312), (-2, 1, 0, 318, 186), (-2, 0, 0, 320, 246), (-2, -1, 0, 324, 302), (-2, 2, -2, 198, 132), (-2, -1, -2, 210, 316), (2, 2, -2, 127, 114), (2, -1, -2, 140, 278)])

if __name__ == '__main__':
    flt = sys.argv[1:]; jobs = [j for j in JOBS if not flt or any(f in j['name'] for f in flt)]; spec = []
    for j in jobs:
        look = {} if 'body' in j else PLAIN; spec.append([j['id'], j['alg'], j['name'], [[t, 0] for t, _ in j['partial']], {**look, **j.get('over', {})}])
        if 'bad' in j: spec.append([j['bad'], j['alg'] if 'badlook' in j else '', j['name'] + '-bad', [], {**look, 'palette': j.get('palette', 'crazybad'), **j.get('badlook', {}), **({'circles': {'style': 'free', 'rho': j['thin'], 'faces': {'F': 1, 'R': 1}}} if 'thin' in j else {})}])
    r = subprocess.run('npx vitest run -c tools/super-cuboids/vitest.config.ts dump', shell=True, env={**os.environ, 'JOBS': json.dumps(spec)}, capture_output=True, text=True, encoding='utf-8')
    if r.returncode: sys.exit(r.stdout[-3000:])
    res = {}
    with ProcessPoolExecutor(min(8, len(jobs))) as ex:
        for name, s, sc, bad, gr, deg, cam, first in ex.map(run, jobs):
            print(f'{name:12s} all {s:.3f} |', ' '.join(f'{k} {v:.3f}' for k, v in sc.items()), '| wrong', bad and round(bad, 3), '| angles', deg, '| circles', ' '.join(f'{f} {r:.2f} (x{q:.1f}, {n})' for f, (r, q, n) in gr.items()), f'| dist {cam[5]:.0f} start {first:.1f}px', flush=True)
            res[name] = dict(score=s, colours=sc, wrong=bad, circles=gr)
    if not flt: json.dump(res, open(f'{OUT}/scores-boxed.json', 'w'), indent=1)
