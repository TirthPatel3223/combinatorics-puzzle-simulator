"""First cameras of the ten 3x3 solids for layover.py, from body corners read off enlarged photos.  python tools/gridmods/solids_seed.py [puzzle ...]
The photos lie in dev-assets/solids10/photos; crops.py there made the enlargements (760 px on the longer side). Sizes that the corners
themselves tell (where the saucer is cut, how high the prism is, how the pillow bulges) are solved for too and printed.
Writes photos.json and layover.json."""
import ast, json, os, re, sys
import numpy as np
from scipy.optimize import least_squares, fsolve
from scipy.spatial.transform import Rotation as Rn
HERE = os.path.dirname(os.path.abspath(__file__)); D = 'dev-assets/solids10'
BOX = ast.literal_eval(re.search(r'^B=(\{.*?\})$', open(f'{D}/crops.py').read(), re.S | re.M).group(1))
X, Y, Z = np.eye(3); UP = np.ones(3) / 3 ** .5; V = lambda *a: np.array(a, float)
def ring(front, h, a):
    """A corner of the saucer: at height h, a degrees round from the middle of the front face."""
    f = front - UP * (front @ UP); f /= np.linalg.norm(f); r = (1 - abs(h) / 3 ** .5) / (2 / 3) ** .5 / np.cos(np.pi / 6); return UP * h + r * (np.cos(np.radians(a)) * f + np.sin(np.radians(a)) * np.cross(UP, f))
def lens(p):
    """The six faces of the pillow by name, and the corner where three of them meet."""
    c, s = np.cos(np.radians(p[0])), np.sin(np.radians(p[0])); n = {}
    for k, a in (('z', Z), ('x', X), ('y', Y)): h = a - UP * (a @ UP); n[k] = c * UP - s * h / np.linalg.norm(h); n[k.upper()] = -n[k]
    return lambda *w: fsolve(lambda q: [np.linalg.norm(q - n[k] * (p[1] - p[2])) - p[2] for k in w], sum(n[k] for k in w) * .8)
def cut14(q):
    """Corners of a truncated octahedron whose hexagons lie at 1 and squares at s, seen on an edge between two hexagons."""
    def rule(p): s = p[0]; r = 3 ** .5 - s; return list(zip([V(r, 0, s), V(s, 0, r), V(0, -r, s), V(0, -s, r), V(r, -s, 0), V(s, -r, 0), V(0, r, s), V(0, s, r), V(r, s, 0), V(s, r, 0), V(-r, 0, s), V(s, 0, -r)], q))
    return rule
o = .5; C = 1 / 3; E, H = .343, 1.04
CUBE = lambda *q: list(zip([V(-1, 1, -1), V(-1, 1, 1), V(1, 1, -1), V(1, 1, 1), V(1, -1, 1), V(-1, -1, 1), V(1, -1, -1)], q))
TIP = lambda z, y, x, dy, dx, a, b, c, d: [(Z, z), (Y, y), (X, x), (-Y, dy), (-X, dx), (V(o, o, o), a), (V(o, -o, o), b), (V(-o, -o, o), c), (V(-o, o, o), d)]
SAUCER = lambda f, tl, tr, el, er, fl, fr, *b: lambda p: [(ring(f, p[0], -30), tl), (ring(f, p[0], 30), tr), (ring(f, 0, -30), el), (ring(f, 0, 30), er), (ring(f, 0, -90), fl), (ring(f, 0, 90), fr)] + [(ring(f, -p[0], a), q) for a, q in zip((-30, 30), b)]
def eight(p):
    e, h = p; T = [(-e, 1), (e, 1), (1, e), (1, -e), (e, -1), (-e, -1), (-1, -e), (-1, e)]; q = [(30, 1010), (185, 1085), (450, 1090), (575, 1000), (525, 868), (378, 803), (150, 812), (15, 890)]
    return [(V(x, h, z), k) for (x, z), k in zip(T, q)] + [(V(e, -h, 1), (190, 1545)), (V(1, -h, e), (430, 1540)), (V(-e, -h, 1), (38, 1460)), (V(1, -h, -e), (548, 1430))]
PIL = (71.9, .55, 1.459)   # solids_pillow.py
def pil(*w): return [(lens(PIL)(*k), q) for k, q in w]
# key: puzzle, crop, where its picture stands on the sheet, corners (or a rule for them and first sizes)
VIEWS = {
 'fanxin-1': ('fanxin-3x3-octahedron', 'fan1', (0, 0), [(Y, (115, 38)), (Z, (733, 28)), (-X, (525, 607)), (-Z, (18, 545))]),
 'fanxin-2': ('fanxin-3x3-octahedron', 'fan2', (780, 0), [(Z, (1327, 293)), (Y, (801, 177)), (X, (1350, 18)), (-X, (1012, 744))]),
 'diamond-1': ('lanlan-3x3-diamond', 'dia1', (0, 780), TIP((285, 1085), (470, 810), (724, 1257), (262, 1518), (20, 1065), (548, 985), (440, 1355), (105, 1240), (200, 905))),
 'diamond-2': ('lanlan-3x3-diamond', 'rd3', (780, 0), [(X, (1402, 180)), (Y, (950, 490)), (V(o, o, o), (1290, 497)), (V(o, o, -o), (1055, 157)), (Z, (1350, 662)), (V(-o, o, o), (1020, 657)), (V(o, -o, o), (1457, 365)), (-Z, (913, 19)), (V(o, -o, -o), (1265, 42))]),
 'diamond-3': ('lanlan-3x3-diamond', 'rd3w', (780, 780), [(Z, (1158, 1003)), (Y, (1163, 790)), (X, (1519, 1137)), (-Y, (1140, 1494)), (-X, (793, 1110))]),
 'rhombic-1': ('lanlan-rhombic-dodecahedron', 'rho1', (0, 780), TIP((572, 1003), (160, 812), (640, 1000), (560, 1512), (72, 1312), (520, 835), (715, 1190), (428, 1330), (205, 970))),
 'rhombic-2': ('lanlan-rhombic-dodecahedron', 'rd4a', (0, 0), TIP((507, 188), (212, 10), (728, 240), (532, 735), (15, 480), (543, 36), (727, 408), (376, 520), (192, 88))),
 'rhombic-3': ('lanlan-rhombic-dodecahedron', 'rho2', (780, 780), [(Z, (972, 1008)), (Y, (1345, 800)), (X, (1480, 1302)), (-Y, (960, 1512)), (V(o, o, o), (1370, 965)), (V(o, -o, o), (1105, 1325)), (V(-o, -o, o), (800, 1175)), (V(-o, o, o), (1003, 830))]),
 'ufo-1': ('diansheng-ufo-cube', 'ufo1', (0, 780), SAUCER(Z, (297, 968), (495, 965), (205, 1352), (590, 1348), (15, 1125), (775, 1115)), (.9,)),
 'ufo-2': ('diansheng-ufo-cube', 'ufo2', (780, 780), SAUCER(-Z, (1085, 960), (1265, 955), (1000, 1272), (1330, 1272), (807, 1078), (1508, 1080)), (.9,)),
 'ufo-3': ('diansheng-ufo-cube', 'ufo3', (0, 0), SAUCER(-Z, (268, 80), (460, 80), (180, 405), (555, 402), (7, 312), (744, 312), (262, 600), (473, 600)), (.9,)),
 'ddr-1': ('lanlan-ddr-pillowed-3x3-rhombohedron', 'ddr6', (780, 780), pil(('zxy', (798, 905)), ('ZXY', (1517, 1095)), ('zxY', (1150, 925)), ('zYX', (1300, 1235)))),
 'ddr-2': ('lanlan-ddr-pillowed-3x3-rhombohedron', 'ddr3', (0, 780), pil(('zxy', (13, 1245)), ('ZXY', (748, 865)), ('zXY', (525, 945)), ('zxY', (190, 890)), ('zyX', (375, 1300)))),
 'ddr-3': ('lanlan-ddr-pillowed-3x3-rhombohedron', 'ddr2', (780, 0), pil(('ZXY', (792, 170)), ('zxy', (1530, 325)), ('ZYx', (1180, 185)), ('Zxy', (1330, 480)))),
 'ddr-4': ('lanlan-ddr-pillowed-3x3-rhombohedron', 'ddr1', (0, 0), pil(('zxy', (8, 150)), ('zxY', (430, 200)), ('zYX', (600, 580)), ('ZXY', (790, 440)))),
 'penrose-1': ('z-penrose-3x3', 'pen1', (0, 0), [(V(-C, C, 1), (137, 325)), (V(-C, -C, 1), (138, 490)), (V(1, C, -C), (622, 345)), (V(C, 1, C), (385, 198)), (V(C, 1, -C), (498, 143)), (V(-C, 1, -C), (385, 88)), (V(-C, 1, C), (270, 143)), (V(1, 1, -1), (729, 150)), (V(-1, -1, 1), (30, 580))]),
 'penrose-2': ('z-penrose-3x3', 'pen4', (780, 780), [(V(-C, C, 1), (960, 1090)), (V(C, C, 1), (1122, 1095)), (V(-C, -C, 1), (958, 1240)), (V(C, -C, 1), (1115, 1250)), (V(-1, -1, 1), (804, 1370)), (V(1, 1, -1), (1410, 835)), (V(-C, 1, C), (980, 885)), (V(C, 1, C), (1175, 900))]),
 'yj-1': ('yj-diamond-cube', 'yj1', (780, 0), CUBE((1120, 25), (800, 180), (1433, 198), (1118, 345), (1117, 738), (808, 540), (1410, 545))),
 'phoenix-1': ('ghost-hand-phoenix-3x3', 'pho1', (1560, 0), CUBE((1890, 20), (1576, 148), (2273, 128), (1958, 243), (1955, 742), (1583, 607), (2260, 592))),
 'qj14a': ('qj-tetrakaidecahedron', 'qj1', (0, 0), cut14([(262, 262), (512, 262), (140, 487), (262, 700), (550, 700), (645, 480), (145, 150), (275, 20), (530, 20), (640, 150), (28, 350), (762, 345)]), (1.155,)),
 'qj14b': ('qj-tetrakaidecahedron', 'qj2', (780, 0), cut14([(1030, 230), (1285, 230), (928, 430), (1030, 612), (1295, 612), (1382, 430), (925, 125), (1015, 18), (1257, 18), (1395, 122), (808, 305), (1487, 303)]), (1.155,)),
 'maru-2': ('maru-octagonal-prism', 'maru3', (0, 0), [(V(E, -H, -E), (468, 450)), (V(E, -H, E), (455, 262)), (V(-E, -H, -E), (250, 455)), (V(1, -H, E), (683, 255)), (V(1, -H, -E), (690, 445)), (V(E, -H, -1), (482, 632)), (V(-E, -H, -1), (250, 640)), (V(-1, -H, E), (5, 262))]),
 'maru-1': ('maru-octagonal-prism', 'maru1', (0, 780), eight, (.4, 1.)),
}
MORE = {'maru-2': {'clean': True, 'blank': [[[0, 0], [310, 0], [310, 19], [0, 19]], [[285, 0], [310, 0], [310, 265], [285, 265]], [[0, 126], [110, 20], [259, 12], [254, 38], [0, 265]], [[0, 0], [75, 0], [0, 80]]]}, 'qj14b': {'light': True}, 'yj-1': {'mesh': 'pattern'}, 'phoenix-1': {'mesh': 'pattern'}, 'diamond-3': {'light': True}, 'rhombic-3': {'light': True}, 'ufo-2': {'light': True}, 'maru-1': {'light': True}}
def solve(pts, at, box, p0):
    w, h = box[2] - box[0], box[3] - box[1]; S = max(w, h); rule = pts if callable(pts) else lambda p: pts; n = len(p0); q = np.array([k for _, k in rule(p0)], float) - at; m = np.stack([q[:, 0] / 380 - w / S, h / S - q[:, 1] / 380], 1); p0 = np.array(p0, float)
    def off(c):
        P = np.array([a for a, _ in rule(p0 * np.exp(c[7:]) if n else p0)]); t = Rn.from_rotvec(c[:3]).apply(P) + [c[3], c[4], -c[5]]; return t[:, :2] / np.maximum(-t[:, 2:], .3) * np.exp(c[6]) - m
    res = lambda c: np.r_[off(c).ravel(), .02 * (c[6] - 1.7), .3 * max(0, 3 - c[5]), .1 * c[7:]]
    best = None; rng = np.random.default_rng(0)
    for i in range(14 if n == 3 else 40):
        r = least_squares(res, np.r_[Rn.random(random_state=i).as_rotvec(), 0, 0, 7, 1.7, np.zeros(n)], max_nfev=60)
        if best is None or r.cost < best.cost: best = r
    best = least_squares(res, best.x, max_nfev=300); return best.x[:7], p0 * np.exp(best.x[7:]), np.linalg.norm(off(best.x), axis=1) * 50
if __name__ == '__main__':
    want = sys.argv[1:]; BOOK = {k: [json.load(open(f'{HERE}/../{k}/{n}.json')) for n in ('photos', 'layover')] for k in ('gridmods', 'remold')}
    for k, (id, crop, at, pts, *p0) in VIEWS.items():
        if want and not any(w in (k, id) for w in want): continue
        f, box = BOX[crop]; P, U = BOOK['remold' if id[:2] == 'qj' else 'gridmods']; c, p, e = solve(pts, at, box, p0[0] if p0 else ()); P[k] = [f'solids10/photos/{f}', list(box)]; U[k] = {'puzzle': id, 'cam': [round(float(x), 5) for x in c], **MORE.get(k, {})}; print(f'{k:10}', 'off by % of the picture', np.round(e, 1), 'far', round(c[5], 1), 'sizes', np.round(p, 3), flush=True)
    for k, (P, U) in BOOK.items():
        at = f'{HERE}/../{k}/'; json.dump(P, open(at + 'photos.json', 'w'), indent=0) if k == 'gridmods' else open(at + 'photos.json', 'w').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in P.items()) + '\n}\n'); open(at + 'layover.json', 'w').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in U.items()) + '\n}\n')
