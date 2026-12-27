"""Fits the nine plain Square puzzles (Square-0 to Square-5, Square-Equal, 2x3) to their photos.
python tools/shapemods/squares.py <name>...  -> fit-out/squares/<name>.json, .png   (no name: all, side by side)
Photos: dev-assets/squares9. Frame: +x right (green), +y up (yellow or black), +z front (red); spokes as in square.py."""
import sys, json, os; sys.path.insert(0, 'tools/shapemods')
import numpy as np, cv2
from trace import *; from square import spoke, layers, D
IN = 'dev-assets/squares9/'; OUT = 'fit-out/squares/'; os.makedirs(OUT, exist_ok=True)

def body(x=1., y=1., z=1.): return [('plane', (1, 0, 0), x), ('plane', (-1, 0, 0), x), ('plane', (0, 1, 0), y), ('plane', (0, -1, 0), y), ('plane', (0, 0, 1), z), ('plane', (0, 0, -1), z)]
# The seven corners a photo shows: near top, left top, right top, back top, near bottom, left bottom, right bottom.
SEEN = {'LF': [(-1, 1, 1), (-1, 1, -1), (1, 1, 1), (1, 1, -1), (-1, -1, 1), (-1, -1, -1), (1, -1, 1)], 'FR': [(1, 1, 1), (-1, 1, 1), (1, 1, -1), (-1, 1, -1), (1, -1, 1), (-1, -1, 1), (1, -1, -1)]}

def dark_of(im, how):
    a = im.astype(float); hi, lo = a.max(2), a.min(2)
    if how == 'white': return np.clip((90 - (hi - lo)) / 50, 0, 1)      # white plastic: whatever has no colour
    if how == 'silver': return np.clip((165 - hi) / 60, 0, 1)
    return np.clip(((100 if how == 'grey' else 75) - (hi - lo)) / 40, 0, 1) * np.clip((190 - hi) / 50, 0, 1)
def photo(name, crop, marks, view, how='black', blank=(), dims=(1, 1, 1), f0=1500):
    im = cv2.imread(IN + name); h, w = im.shape[:2]; x0, y0, x1, y1 = crop; im = im[y0:y1, x0:x1]; m = np.ones(im.shape[:2])
    for a, b, c, d in blank: m[b - y0:d - y0, a - x0:c - x0] = 0
    centre = (w / 2 - x0, h / 2 - y0); p = dict(dark=dark_of(im, how), mask=m, image=im, centre=centre, file=name, crop=crop, how=how, blank=blank)
    if how == 'white': bg = outline(im) == 0; p['dark'][bg] = 0
    p['cam'], e = pose_from(np.array(marks, float) - (x0, y0), np.array(SEEN[view]) * np.array(dims), im.shape[1::-1], f0, centre=centre); print(name, 'pose off by %.1f px' % e, flush=True); return p
def outline(im):
    """What is not background, joined to the picture's rim."""
    bg = im.min(2) > 236; n, lab = cv2.connectedComponents(bg.astype(np.uint8)); rim = np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]]); return ~np.isin(lab, rim[rim > 0])
def finish(name, f, names):
    s = f.score(1); f.draw(OUT + name + '.png'); x = dict(zip(names, np.round(f.x0, 4).tolist())); print(name, x, 'dark/sticker dice', np.round(s, 3).tolist(), flush=True)
    json.dump(dict(x=x, photos=[dict(cam=p['cam'].tolist(), **{k: p[k] for k in ('file', 'crop', 'how', 'blank', 'centre')}) for p in f.photos], dice=np.array(s).tolist()), open(OUT + name + '.json', 'w'))
PLAN = ((4, 3), (3, 1.6), (2, .8))
S1 = (15, 75, 105, 165); S2 = (15, 45, 75, 105, 135, 165); S4 = tuple(range(0, 180, 20))
s5 = lambda a, b, c: tuple(q for t in (a, b, c) for q in (t, 90 - t, 90 + t, 180 - t))

def cube(tops, bottoms=None):
    """Measurements: half the middle layer, the border beside grooves, how much wider the rim is, then angles."""
    def build(x):
        RIM[0] = x[2]; t = tops(x) if callable(tops) else tops; return body(), layers(x[0], -x[0], t, 75, bottoms), x[1]
    return build
def sq2():
    p = photo('photos/calvins-square-2-0.png', (478, 115, 880, 535), [(708, 248), (487, 189), (866, 178), (649, 131), (697, 518), (487, 447), (853, 431)], 'LF', 'white', [(500, 310, 670, 400)])
    q = photo('more/t-dl2-00.png', (470, 110, 860, 520), [(651 + 13, 232), (478, 187), (846, 182), (658, 127), (655, 505), (474, 423), (833, 432)], 'LF', 'black', [(470, 100, 476, 460), (485, 300, 640, 380), (770, 170, 846, 270)])
    # Two editions of the same puzzle: each photo has its own border.
    for n, r in (('sq2', p), ('sq2-v2', q)): f = Fit(cube(S2), [.28, .06, .01], [r]); f.run(PLAN); finish(n, f, ['h', 'border', 'rim'])
def v1():
    p = photo('photos/calvins-square-3-plus-v1-w-sq2-y-sq1-0.png', (465, 115, 868, 560), [(695, 306), (476, 208), (852, 204), (637, 128), (673, 546), (472, 446), (834, 446)], 'LF', 'black', [(490, 330, 650, 425), (450, 285, 880, 315)])
    f = Fit(cube(S1, S2), [.28, .06, .01], [p]); f.run(PLAN); finish('v1', f, ['h', 'border', 'rim'])
def v2():
    p = photo('photos/calvins-square-3-plus-v2-w-sq1-y-sq2-0.png', (470, 115, 870, 565), [(705, 304), (483, 224), (858, 204), (647, 131), (687, 553), (477, 448), (844, 438)], 'LF', 'black', [(490, 330, 665, 435), (450, 285, 880, 315)])
    f = Fit(cube(S2, S1), [.28, .06, .01], [p]); f.run(PLAN); finish('v2', f, ['h', 'border', 'rim'])
def sq5():
    p = photo('photos/square-5-cube-3-layers-0.png', (200, 45, 700, 555), [(552, 183), (209, 137), (690, 92), (388, 56), (546, 544), (229, 475), (677, 405)], 'FR', 'grey')
    f = Fit(lambda x: (RIM.__setitem__(0, x[2]), body(), layers(x[0], -x[0], s5(*(100 * x[3:6])), 90 - 100 * x[4]), x[1])[1:], [.32, .035, .03, .05, .15, .33], [p]); f.run(PLAN); finish('sq5', f, 'h border rim a b c'.split())
def m5():
    """The mirror version of the Square-5: the same mechanism off the middle of the cube, a second look at its angles."""
    im = cv2.imread(IN + 'more/t-m5-00.png'); print(im.shape)
    x0 = [.3, .025, .03, .05, .15, .33, .9, .9, .87, 0.]; b = lambda x: [('plane', n, d) for n, d in zip([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)], (x[6], 2 - x[6], x[8], 2 - x[8], x[7], 2 - x[7]))]
    p = photo('more/t-m5-00.png', (180, 45, 740, 560), [(366, 128), (192, 85), (705, 92), (420, 60), (370, 542), (205, 430), (700, 468)], 'LF', 'silver')
    p['cam'] = pose_from(np.array([(366, 128), (192, 85), (705, 92), (420, 60), (370, 542), (205, 430), (700, 468)], float) - (180, 45), [(-1.1, .87, .9), (-1.1, .87, -1.1), (.9, .87, .9), (.9, .87, -1.1), (-1.1, -1.13, .9), (-1.1, -1.13, -1.1), (.9, -1.13, .9)], (560, 515), 1500, centre=p['centre'])[0]
    f = Fit(lambda x: (RIM.__setitem__(0, x[2]), b(x), layers(x[0] + x[9], -x[0] + x[9], s5(*(100 * x[3:6])), 90 - 100 * x[4]), x[1])[1:], x0, [p]); f.run(PLAN); finish('m5', f, 'h border rim a b c xr zf yu up'.split())

def sq4():
    """Its photos show the middle turned against the outer layers: marked corners and cuts of all three layers, seen by one camera."""
    from scipy.optimize import least_squares
    turn = lambda q, a: np.stack([q[:, 0] * np.cos(a) + q[:, 2] * np.sin(a), q[:, 1], -q[:, 0] * np.sin(a) + q[:, 2] * np.cos(a)], 1); out = {}
    t10, t30, t20, t40 = (np.tan(k * D) for k in (10, 30, 20, 40))
    # (x, y in the photo, model point as a function of h, layer): the plastic's corners, and cuts along the top edges.
    def marks(tl, tn, tr, tb, ln, ll, lr, bn, bl, br, un, ul, ur, red, green):
        P = [(tl, lambda h: (-1, 1, 1), 0), (tn, lambda h: (1, 1, 1), 0), (tr, lambda h: (1, 1, -1), 0), (tb, lambda h: (-1, 1, -1), 0), (ln, lambda h: (1, h, 1), 0), (ll, lambda h: (-1, h, 1), 0), (lr, lambda h: (1, h, -1), 0),
             (bn, lambda h: (1, -1, 1), 0), (bl, lambda h: (-1, -1, 1), 0), (br, lambda h: (1, -1, -1), 0), (un, lambda h: (1, -h, 1), 0), (ul, lambda h: (-1, -h, 1), 0), (ur, lambda h: (1, -h, -1), 0)]
        P += [(q, lambda h, x=x: (x, 1, 1), 0) for q, x in zip(red, (-t30, -t10, t10, t30))] + [(q, lambda h, z=z: (1, 1, z), 0) for q, z in zip(green, (t40, t20, 0, -t20, -t40))]; return P
    shots = {'black': ('photos/ylogic-square-4-tiled-0.png', marks((158, 152), (393, 316), (639, 168), (399, 46), (390, 412), (172, 240), (620, 253), (387, 559), (197, 390), (587, 403), (395, 493), (186, 322), (600, 332), [(196, 180), (243, 209), (292, 242), (345, 281)], [(418, 300), (477, 264), (526, 234), (568, 210), (613, 184)])),
             'clear': ('photos/ylogic-square-4-tiled-1.png', marks((155, 152), (406, 313), (650, 152), (390, 46), (402, 404), (176, 241), (629, 243), (407, 562), (192, 390), (604, 398), (418, 487), (191, 330), (616, 328), [(200, 180), (247, 208), (296, 240), (350, 276)], [(432, 296), (490, 257), (540, 223), (583, 196), (626, 168)]))}
    for name, (file, P) in shots.items():
        im = cv2.imread(IN + file); hh, ww = im.shape[:2]; xy = np.array([q for q, _, _ in P], float); pts = lambda h: np.array([f(h) for _, f, _ in P], float)
        c, e = pose_from(xy, pts(.28), (ww, hh), 1500); r = least_squares(lambda v: np.r_[(View(v[1:], (ww, hh), 10 ** 6).project(pts(v[0])) - xy).ravel(), (v[7] / 1500 - 1) * 3], np.r_[.28, c], loss='soft_l1', f_scale=3, x_scale=np.r_[.02, .02, .02, .02, .02, .02, .1, 100])
        miss = np.linalg.norm(View(r.x[1:], (ww, hh), 10 ** 6).project(pts(r.x[0])) - xy, axis=1); print('sq4', name, 'h %.4f' % r.x[0], 'miss px: mean %.1f' % miss.mean(), np.round(miss, 1).tolist(), flush=True); out[name] = dict(h=r.x[0], cam=r.x[1:].tolist(), miss=float(miss.mean()), file=file, crop=[0, 0, ww, hh], how=dict(black='black', clear='white')[name], blank=[], centre=[ww / 2, hh / 2])
    json.dump(out, open(OUT + 'sq4.json', 'w'))

# ---------------------------------------------------------------- stickerless: marked points on grooves and edges
U, Dn, L, F, R, B = 2, 3, 1, 4, 0, 5
edge = lambda f: -1 - f
def marked(name, build, x0, names, photos):
    x, err = fit_marks(build, x0, photos); print(name, dict(zip(names, np.round(x, 4).tolist())), 'mean miss (thousandths)', [round(float(np.abs(e).mean()), 1) for e in err], flush=True)
    json.dump(dict(x=dict(zip(names, x.tolist())), photos=[dict(cam=p['cam'].tolist(), file=p['file'], crop=[0, 0, *p['size']], how='colour', blank=[], centre=p['centre']) for p in photos], miss=[float(np.abs(e).mean()) for e in err]), open(OUT + name + '.json', 'w')); rows = []
    for p in photos:
        im = p['image'].copy(); h, w = im.shape[:2]; b, walls = build(x); face, room, *_ = shoot(View(p['cam'], (w, h), 1, p['centre']), b, walls); im[(face >= 0) & (room < .008)] = (255, 0, 255)
        for q in p['marks']: cv2.circle(im, (int(q[0]), int(q[1])), 3, (0, 0, 0), -1)
        rows.append(cv2.resize(im, (800, int(800 * h / w))))
    cv2.imwrite(OUT + name + '.png', np.vstack(rows))
def shot(name, view, pose, marks, dims=(1, 1, 1), flip=None, f0=1500):
    im = cv2.imread(IN + name); h, w = im.shape[:2]; pts = np.array(SEEN[view]) * np.array(dims)
    if flip is not None: pts = pts @ np.array(flip).T
    c, e = pose_from([q for q in pose if q], [s for s, q in zip(pts, pose) if q], (w, h), f0); print(name, 'pose off by %.1f px' % e, flush=True)
    return dict(cam=c, size=(w, h), centre=(w / 2, h / 2), marks=marks, image=im, f0=f0, file=name)
def sq0():
    build = lambda x: (body(1, x[1], 1), layers(x[0], -x[0], (90 - x[2], 180 - x[2]), 90 - x[2]))
    a = shot('more/scs-sq0-01.png', 'FR', [(499, 110), None, (817, 54), (505, 8), (499, 605), None, (800, 496)], [
        (499, 300, F, edge(R)), (499, 480, F, edge(R)), (814, 130, R, edge(B)), (804, 420, R, edge(B)), (628, 85, R, edge(U)), (560, 98, R, edge(U)), (740, 68, R, edge(U)), (622, 562, R, edge(Dn)), (700, 533, R, edge(Dn)), (400, 90, F, edge(U)), (400, 565, F, edge(Dn)),
        (501, 282, R, 0), (700, 234, R, 0), (810, 210, R, 0), (501, 442, R, 1), (700, 381, R, 1), (805, 352, R, 1), (202, 164 + 10, F, 0), (400, 253, F, 0), (400, 407, F, 1),
        (630, 88, R, 3), (629, 176, R, 3), (621, 480, R, 5), (620, 560, R, 5), (298, 72, F, 2), (301, 160, F, 2), (298, 304, F, 6), (300, 480, F, 4)])
    turn = [[0, 0, -1], [0, -1, 0], [-1, 0, 0]]  # yellow down, the back on the right
    b = shot('more/scs-sq0-00.png', 'FR', [(504, 110), None, (821, 60), None, (501, 605), None, (802, 496)], [
        (501, 300, L, edge(B)), (501, 480, L, edge(B)), (817, 130, B, edge(R)), (806, 420, B, edge(R)), (600, 92, B, edge(Dn)), (716, 77, B, edge(Dn)), (620, 565, B, edge(U)), (400, 90, L, edge(Dn)), (400, 565, L, edge(U)),
        (506, 284, B, 1), (620, 256, B, 1), (813, 210, B, 1), (506, 442, B, 0), (620, 407, B, 0), (808, 352, B, 0), (330, 228, L, 1), (450, 268, L, 1), (450, 426, L, 0),
        (380, 90, L, 5), (380, 200, L, 5), (380, 448, L, 3), (380, 550, L, 3), (716, 80, B, 4), (714, 170, B, 4), (708, 310, B, 6), (704, 480, B, 2), (702, 528, B, 2)], flip=turn)
    marked('sq0', build, [.32, 1.0, 15], ['h', 'height', 'a'], [a, b])
def equal():
    build = lambda x: (body(1, x[1], 1), layers(x[0], -x[0], (x[2], 90 - x[2], 90 + x[2], 180 - x[2]), 90 - x[2]))
    c = [(494, 436), (262, 282), (984, 357), (711, 222), (492, 1005), (268, 786), (955, 886)]
    a = shot('photos/kanyon-square-equal-1.png', 'LF', c, [
        (644, 520, F, 3), (643, 440, F, 3), (845, 459, F, 4), (846, 400, F, 4), (634, 882, F, 7), (633, 950, F, 7), (826, 844, F, 8), (639, 713, F, 10), (494, 628, F, 0), (560, 610, F, 0), (750, 575, F, 0), (976, 544, F, 0), (494, 821, F, 1), (560, 801, F, 1), (750, 761, F, 1), (965, 721, F, 1),
        (317, 421, L, 5), (411, 498, L, 2), (321, 759, L, 9), (413, 844, L, 6), (262, 461, L, 0), (350, 520, L, 0), (267, 634, L, 1), (350, 708, L, 1),
        (494, 720, F, edge(L)), (494, 900, F, edge(L)), (263, 380, L, edge(B)), (266, 700, L, edge(B)), (560, 422, F, edge(U)), (900, 370, F, edge(U)), (370, 360, L, edge(U)), (560, 985, F, edge(Dn)), (900, 900, F, edge(Dn)), (380, 890, L, edge(Dn)), (400, 265, U, edge(B)), (850, 288, U, edge(R)), (980, 450, F, edge(R)), (960, 800, F, edge(R))])
    marked('equal', build, [.33, 1.0, 22.5], ['h', 'height', 'a'], [a])
def two3():
    build = lambda x: (body(x[3], x[1], 1), layers(x[0], -x[0], (0, 90 - x[2], 90 + x[2]), 90 - x[2]))
    c = [(277, 433), (75, 222), (749, 247), (518, 75), (287, 752), (113, 535), (702, 565)]
    a = shot('photos/kanyon-2x3-square-1-1.png', 'LF', c, [
        (467, 410, F, 3), (466, 370, F, 3), (579, 370, F, 4), (580, 325, F, 4), (456, 630, F, 6), (455, 670, F, 6), (556, 590, F, 7), (557, 550, F, 7), (462, 520, F, 8), (279, 547, F, 0), (380, 512, F, 0), (640, 403, F, 0), (732, 367, F, 0), (283, 655, F, 1), (380, 620, F, 1), (640, 507, F, 1), (716, 473, F, 1),
        (168, 350, L, 2), (167, 325, L, 2), (186, 590, L, 5), (187, 610, L, 5), (88, 330, L, 0), (200, 453, L, 0), (100, 430, L, 1), (200, 560, L, 1),
        (278, 500, F, edge(L)), (282, 600, F, edge(L)), (80, 270, L, edge(B)), (108, 490, L, edge(B)), (370, 397, F, edge(U)), (660, 285, F, edge(U)), (170, 320, L, edge(U)), (370, 717, F, edge(Dn)), (640, 593, F, edge(Dn)), (200, 650, L, edge(Dn)), (300, 145, U, edge(B)), (630, 158, U, edge(R)), (740, 300, F, edge(R)), (710, 520, F, edge(R)),
        (240, 292, U, 2), (560, 180, U, 2), (446, 305, U, 3), (530, 285, U, 4), (300, 180, U, 4), (382, 160, U, 3)], dims=(1.3, 1, 1))
    marked('two3', build, [.33, 1.0, 17, 1.3], ['h', 'height', 'a', 'width'], [a])
if __name__ == '__main__':
    names = sys.argv[1:] or 'sq2 v1 v2 sq4 sq5 m5 sq0 equal two3'.split()
    if len(names) == 1: globals()[names[0]]()
    else:
        import subprocess
        env = dict(os.environ, OMP_NUM_THREADS='1', OPENBLAS_NUM_THREADS='1'); [r.wait() for r in [subprocess.Popen([sys.executable, __file__, n], env=env) for n in names]]
