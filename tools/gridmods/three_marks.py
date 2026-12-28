"""Cameras and sizes of the 3x3 shape mods from points marked on their photos.  python tools/gridmods/three_marks.py [family]
A mark is a pixel of an enlarged cut-out: (its photo's box, the enlargement, the cut-out's corner on the sheet). Every family is
one least-squares problem: one camera for each photo, the sizes shared. Results go to fit-out/gridmods/three.json."""
import json, os, sys
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rn
def turn(az, el, roll=0):
    a, e = np.radians(az), np.radians(el); z = np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)]); x = np.cross((0, 1, 0), z); x /= np.linalg.norm(x); return Rn.from_rotvec([0, 0, np.radians(roll)]) * Rn.from_matrix(np.stack([x, np.cross(z, x), z]))
def see(c, P): p = Rn.from_rotvec(c[:3]).apply(P) + [c[3], c[4], -c[5]]; return p[:, :2] / np.maximum(-p[:, 2], .3)[:, None] * np.exp(c[6])
def solve(photos, x0, points, lo, hi):
    """photos: {name: (box, k, corner, {key: pixel}, first view)}; points(x) -> {key: 3d point}."""
    x = np.array(x0, float); names = list(photos); M = {}
    for n in names:
        b, k, o, marks, v = photos[n]; w, h = b[2] - b[0], b[3] - b[1]; S = max(w, h); q = (np.array(list(marks.values()), float) - o) / k; M[n] = (list(marks), np.stack([q[:, 0] * 2 / S - w / S, h / S - q[:, 1] * 2 / S], 1), S)
    def res(c, n, x): P = points(x); return np.r_[((see(c, np.array([P[k] for k in M[n][0]])) - M[n][1])).ravel(), .01 * (c[6] - 1.6), .3 * max(0, 2.5 - c[5])]
    cams = []
    for n in names:
        best = None
        for az, el, roll in photos[n][4]:
            r = least_squares(res, np.r_[turn(az, el, roll).as_rotvec(), 0, 0, 8., 1.6], args=(n, x), loss='soft_l1', f_scale=.03, max_nfev=300)
            if best is None or r.cost < best.cost: best = r
        cams.append(best.x)
    m = len(x)
    def every(v): return np.concatenate([res(v[m + 7 * i:m + 7 * i + 7], n, v[:m]) for i, n in enumerate(names)])
    r = least_squares(every, np.r_[x, *cams], loss='soft_l1', f_scale=.015, bounds=(np.r_[lo, [-np.inf] * 7 * len(names)], np.r_[hi, [np.inf] * 7 * len(names)]), max_nfev=400); x = r.x[:m]; out = {}
    for i, n in enumerate(names):
        c = r.x[m + 7 * i:m + 7 * i + 7]; P = points(x); e = np.linalg.norm(see(c, np.array([P[k] for k in M[n][0]])) - M[n][1], axis=1) * 50; j = np.argsort(-e)[:4]; print(f'  {n:10} off by {np.sqrt((e**2).mean()):.2f} % (worst', ', '.join(f'{M[n][0][a]} {e[a]:.1f}' for a in j) + f') f {c[6]:.2f} d {c[5]:.1f}'); out[n] = dict(box=photos[n][0], cam=[round(float(v), 5) for v in c])
    return x, out
COR = np.array([[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, -1, -1]], float)
box7 = lambda q: {f'c{i}': p for i, p in enumerate(q) if p}
F = {}
# ------------------------------------------------------------------------------------------------------ boxes
def mirror():
    def pts(x):
        a = {f'c{i}': p for i, p in enumerate(COR)}
        for i in (0, 1):
            X, Y, Z = x[i], x[2 + i], x[4 + i]; a |= {f'ny{i}': (1, Y, 1), f'ly{i}': (-1, Y, 1), f'tx{i}': (X, 1, 1), f'bx{i}': (X, -1, 1), f'tz{i}': (1, 1, Z), f'bz{i}': (1, -1, Z)}
        return a
    s = 5.625; V = [(35, 25, 0), (50, 20, 0)]; k = ['ny1', 'ny0', 'ly1', 'ly0', 'tx0', 'tx1', 'bx0', 'bx1', 'tz1', 'tz0', 'bz1', 'bz0']
    P = {'mirror1': ([5, 235, 165, 390], s, (0, 0), box7([(495, 88), (75, 200), (452, 312), (880, 200), (95, 755), (455, 875), (885, 745)]) | dict(zip(k, [(455, 408), (455, 608), (78, 293), (85, 475), (203, 245), (333, 282), (216, 795), (342, 838), (545, 288), (700, 248), (562, 835), (706, 800)])), V),
         'mirror4': ([440, 235, 600, 390], s, (900, 0), box7([(1340, 88), (955, 205), (1388, 318), (1765, 200), (960, 750), (1390, 875), (1758, 740)]) | dict(zip(k, [(1385, 400), (1385, 608), (955, 292), (955, 480), (1105, 250), (1253, 287), (1100, 800), (1247, 845), (1480, 290), (1605, 250), (1475, 845), (1600, 800)])), V),
         'mirror6': ([730, 235, 890, 390], s, (0, 900), box7([(430, 975), (50, 1080), (480, 1212), (858, 1100), (35, 1610), (445, 1770), (830, 1648)]) | dict(zip(k, [(470, 1300), (458, 1490), (45, 1165), (40, 1345), (200, 1130), (345, 1172), (180, 1670), (318, 1722), (565, 1190), (697, 1145), (535, 1735), (670, 1697)])), V)}
    return P, [-.3, .3, -.1, .5, -.3, .3], pts, [-1] * 6, [1] * 6
def plainbox():
    V = [(35, 25, 0), (50, 25, 0), (20, 30, 0)]; s = 900 / 190; g = 900 / 460
    P = {'axis1': ([35, 215, 215, 405], s, (900, 900), box7([(1322, 960), (962, 1110), (1325, 1255), (1700, 1095), (965, 1615), (1330, 1755), (1700, 1590)]), V), 'axis3': ([360, 215, 540, 405], s, (0, 0), box7([(480, 78), (62, 195), (325, 345), (795, 240), (52, 690), (345, 872), (790, 745)]), V), 'axis5': ([685, 225, 870, 415], s, (900, 0), box7([(1300, 70), (965, 218), (1385, 360), (1730, 205), (945, 715), (1380, 880), (1700, 695)]), V),
         'fisher1': ([435, 25, 850, 500], 900 / 475, (0, 900), box7([(420, 938), (27, 1140), (372, 1358), (768, 1152), (40, 1520), (370, 1778), (745, 1565)]), V), 'fisher2': ([435, 40, 865, 500], g, (900, 900), box7([(1320, 925), (930, 1125), (1300, 1362), (1692, 1140), (945, 1530), (1290, 1788), (1668, 1560)]), V), 'fisher3': ([35, 20, 375, 435], 900 / 415, (0, 0), box7([(95, 38), (45, 388), (692, 388), (700, 38), (88, 862), (692, 862), None]), [(0, 45, 0), (5, 35, 0)]),
         'wind1': ([430, 30, 839, 490], g, (900, 0), box7([(1310, 30), (930, 240), (1290, 485), (1660, 268), (940, 610), (1275, 880), (1635, 640)]), V), 'wind2': ([440, 45, 865, 510], 900 / 465, (0, 900), box7([(400, 930), (30, 1140), (390, 1378), (760, 1175), (50, 1530), (375, 1780), (730, 1540)]), V), 'wind3': ([0, 0, 405, 460], g, (900, 900), box7([(1275, 938), (930, 1180), (1285, 1385), (1645, 1140), (975, 1530), (1320, 1775), (1660, 1505)]), V)}
    return P, [0], lambda x: {f'c{i}': p for i, p in enumerate(COR)}, [-1], [1]
# ----------------------------------------------------------------------------------------------------- barrels
def barrel():
    """Flat sides at 1; x: half their width, half the height, the upright cuts' heights."""
    def pts(x):
        e, h, v, u = x; a = {}
        for i in range(8):   # clockwise seen from above, from the left end of the front side
            q = Rn.from_rotvec([0, np.radians(90 * (i // 2)), 0]).apply([(-e, 0, 1), (e, 0, 1)][i % 2])
            for k, y in dict(t=h, b=-h, p=v, q=-v).items(): a[f'{k}{i}'] = q + [0, y, 0]
        return a
    # Eight corners of the top; 0-1 is the front side.
    P = {'barrel5': ([80, 20, 660, 710], 900 / 690, (0, 0), dict(t0=(265, 228), t1=(510, 215), b0=(280, 873), b1=(515, 873), t7=(40, 165), b7=(68, 795), t2=(740, 158), b2=(725, 785), p0=(265, 437), p1=(510, 437), q0=(280, 662), q1=(515, 662), p7=(50, 380), q7=(60, 585), p2=(732, 370), q2=(728, 575)), [(0, 25, 0)]),
         'barrel1': ([530, 195, 800, 540], 900 / 345, (0, 900), dict(t6=(40, 1075), t7=(125, 1175), t0=(400, 1230), t1=(598, 1190), t3=(597, 985), t4=(345, 945), t5=(140, 975), b7=(118, 1708), b0=(380, 1772), b1=(570, 1735), b2=(665, 1630), p0=(394, 1407), q0=(385, 1592), p7=(122, 1362), q7=(118, 1545), p1=(585, 1372), q1=(575, 1552)), [(-20, 25, 0), (-30, 30, 0), (20, 25, 0)]),
         'barrel4': ([340, 250, 750, 730], 900 / 480, (900, 900), dict(t6=(925, 1015), t7=(1022, 1097), t0=(1340, 1142), t1=(1558, 1102), t2=(1643, 1015), b7=(1010, 1725), b0=(1310, 1782), b1=(1512, 1737), p7=(1022, 1325), p0=(1338, 1365), p1=(1545, 1318), q7=(1015, 1525), q0=(1322, 1582), q1=(1530, 1530)), [(-20, 25, 0), (-30, 30, 0), (20, 25, 0)])}
    return P, [.41, .86, .3, .4], pts, [.2, .4, .1, 0], [.7, 1.4, .6, 1]
def cylinder():
    def pts(x):
        u, h, v = x; a = {}; al = np.degrees(np.arcsin(u))
        for i, t in enumerate((-al, al, 90 - al, 90 + al)):
            for k, y in dict(t=h, b=-h, p=v, q=-v).items(): a[f'{k}{i}'] = (np.sin(np.radians(t)), y, np.cos(np.radians(t)))
        return a
    P = {'cyl1': ([510, 210, 805, 570], 2.5, (900, 0), dict(t0=(1002, 272), t1=(1172, 325), t2=(1497, 308), b0=(988, 775), b1=(1145, 848), b2=(1462, 835), p0=(998, 435), p1=(1165, 500), p2=(1485, 490), q0=(990, 605), q1=(1150, 672), q2=(1475, 662)), [(35, 25, 0), (20, 25, 0), (50, 25, 0)])}
    return P, [.33, .85, .28], pts, [.2, .4, .1], [.6, 1.3, .6]
# --------------------------------------------------------------------------------------------------- tetrahedron
def morphix():
    def pts(x):
        a = np.sqrt(3); u = x[0]; W = [(a, a, -a), (-a, a, a), (a, -a, a), (-a, -a, -a)]; o = {}   # corners opposite TETRA's faces: -a*n*sqrt3
        W = -np.array([[1, 1, 1], [-1, -1, 1], [1, -1, -1], [-1, 1, -1]]) * a; o = {f'w{i}': W[i] for i in range(4)}
        for i in range(4):
            for j in range(4):
                if i != j: o[f'e{i}{j}'] = W[i] * (1 + u) / 2 + W[j] * (1 - u) / 2   # the cut nearer to corner i
        return o
    P = {'morphix1': ([310, 80, 590, 355], 900 / 280, (0, 0), dict(w0=(420, 25), w3=(22, 570), w2=(412, 865), w1=(825, 600), e02=(416, 325), e20=(415, 528), e03=(263, 240), e30=(170, 375), e32=(155, 675), e23=(247, 742), e01=(585, 247), e10=(682, 395), e12=(675, 690), e21=(570, 755)), [(a, 25, r) for a in range(0, 360, 60) for r in (0, 90, 180, 270)]),
         'morphix2': ([460, 30, 890, 430], 900 / 430, (900, 0), dict(w0=(1428, 15), w3=(908, 655), w2=(1780, 825), e03=(1220, 262), e30=(1100, 420), e02=(1562, 330), e20=(1650, 520), e32=(1225, 722), e23=(1445, 765)), [(a, e, r) for a in range(0, 360, 60) for e in (-30, 30) for r in (0, 90, 180, 270)])}
    return P, [1 / 3], pts, [.1], [.6]
# ---------------------------------------------------------------------------------------------------------- star
def star():
    """Tip radius 1.6; x: notch radius, cut, height of the rim at a tip and at a notch, height of the crossings, the turn."""
    R = 1.6
    def pts(x):
        r, u, ht, hv, hc, w = x; a = {}; w = np.radians(w)
        for k in range(5):
            t = np.radians(90 - 72 * k); s = t - np.pi / 5
            a |= {f't{k}': (R * np.cos(t), R * np.sin(t), ht), f'T{k}': (R * np.cos(t), R * np.sin(t), -ht), f'v{k}': (r * np.cos(s), r * np.sin(s), hv)}
        for n, i, j in (('pp', 1, 1), ('pm', 1, -1), ('mp', -1, 1), ('mm', -1, -1)): a[n] = (i * u * np.cos(w) - j * u * np.sin(w), i * u * np.sin(w) + j * u * np.cos(w), hc)
        return a
    m = .966; V = lambda r: [(a, e, r + q) for a in (-25, 0, 25) for e in (-10, 20, 45) for q in (-15, 15)]
    # A seventh photo (cubein's blue star, upright) spreads its two lower tips wider than any regular star: left out.
    P = {'cstar5': ([50, 40, 750, 740], 1, (850, 40), dict(pp=(1260, 537), pm=(1157, 465), mp=(1343, 432), mm=(1243, 358), t0=(1447, 645), t1=(1057, 733), t2=(880, 385), t3=(1197, 113), t4=(1537, 275), T1=(1012, 660), T2=(862, 330), T3=(1167, 60), T4=(1480, 215), v1=(1058, 558), v4=(1437, 490)), V(-144)),
         'cstar4': ([20, 30, 760, 770], 1000 / 740 * m, (0, 0), dict(pp=(650, 580), pm=(502, 680), mp=(560, 440), mm=(410, 540), t0=(938, 338), t1=(812, 830), t2=(285, 915), t3=(72, 445), t4=(495, 88), T3=(35, 385), T4=(440, 38), v0=(805, 585)), V(-72)),
         'cstar3': ([50, 40, 750, 740], 1000 / 700 * m, (0, 966), dict(pp=(605, 1640), pm=(480, 1550), mp=(705, 1490), mm=(580, 1395), t0=(815, 1760), t1=(322, 1912), t2=(110, 1490), t3=(495, 1068), t4=(912, 1270), T1=(235, 1840), T2=(25, 1425), T3=(395, 1020), T4=(820, 1208), v3=(655, 1250), v4=(808, 1555)), V(-144)),
         'cstar2': ([20, 20, 780, 780], 900 / 760, (900, 900), dict(pp=(1365, 1370), pm=(1520, 1358), mp=(1347, 1518), mm=(1498, 1515), t0=(975, 1345), t1=(1372, 992), t2=(1752, 1215), t3=(1640, 1665), t4=(1175, 1748), T0=(938, 1275), T1=(1305, 945), T4=(1118, 1670), v1=(1525, 1180)), V(72)),
         'star2': ([65, 20, 740, 650], 900 / 675, (0, 900), dict(pp=(510, 1433), pm=(533, 1567), mm=(365, 1590), mp=(343, 1465), t0=(440, 1058), t1=(868, 1288), t2=(703, 1705), t3=(185, 1710), t4=(22, 1338), T0=(445, 935), T1=(850, 1170), T4=(25, 1200), v0=(605, 1283), v1=(695, 1520), v2=(440, 1680)), V(0) + [(0, 40, 0)])}
    return P, [.85, .25, .3, .4, .6, 9], pts, [.4, .1, .05, .05, .1, -20], [1.3, .5, 1, 1, 1.4, 30]
FAMILIES = dict(mirror=mirror, plainbox=plainbox, barrel=barrel, cylinder=cylinder, morphix=morphix, star=star)
if __name__ == '__main__':
    os.makedirs('fit-out/gridmods', exist_ok=True); f = 'fit-out/gridmods/three.json'; out = json.load(open(f)) if os.path.exists(f) else {}
    for n in sys.argv[1:] or FAMILIES:
        P, x0, pts, lo, hi = FAMILIES[n](); print(n); x, c = solve(P, x0, pts, lo, hi); print('  sizes', np.round(x, 4)); out[n] = dict(x=[round(float(v), 5) for v in x], cams=c)
    json.dump(out, open(f, 'w'), indent=0)
