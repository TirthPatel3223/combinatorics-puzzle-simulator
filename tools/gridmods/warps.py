"""Cuts and cameras of the 3x3s in warps.ts, fitted to grooves and corners marked by hand on the photos.
  python tools/gridmods/warps.py [--store]     --store writes the cameras to photos.json and layover.json
A mark is (point of the model, pixel); a point is (x, y, z) where 'a'/'b' stand for the cut on the minus / plus side of an axis,
and -1 / 1 for the outside. Camera as in layover.py."""
import json, os, sys
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rn
HERE = os.path.dirname(os.path.abspath(__file__))
def turn(az, el): a, e = np.radians(az), np.radians(el); z = np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)]); x = np.cross((0, 1, 0), z); x /= np.linalg.norm(x); return Rn.from_matrix(np.stack([x, np.cross(z, x), z])).as_rotvec()
def ruler(x0, y0, z, pts): return [None if p is None else (p[0] / z + x0, p[1] / z + y0) for p in pts]
# Order: top crossings far, left, right, near; front upper left, upper right, lower left, lower right; right face upper near, upper far, lower near, lower far.
CROSS = [('a', 1, 'a'), ('a', 1, 'b'), ('b', 1, 'a'), ('b', 1, 'b'), ('a', 'b', 1), ('b', 'b', 1), ('a', 'a', 1), ('b', 'a', 1), (1, 'b', 'b'), (1, 'b', 'a'), (1, 'a', 'b'), (1, 'a', 'a')]
# Near top, near bottom, left top, left bottom, right top, right bottom, far top.
CORNER = [(1, 1, 1), (1, -1, 1), (-1, 1, 1), (-1, -1, 1), (1, 1, -1), (1, -1, -1), (-1, 1, -1)]
BOX = {
 'calvins-irregular-cube-1': ('warps10/calvins-irregular-cube/01.jpg', (470, 115, 4), [(740,208),(520,297),(1030,270),(805,367),(305,600),(598,712),(318,970),(608,1060),(1110,690),(1318,610),(1105,1010),(1310,920)], [(890,540),(888,1578),(36,328),(62,1305),(1511,268),(1497,1245),(698,70)]),
 'calvins-irregular-cube-2g': ('warps10/calvins-irregular-cube/02.jpg', (50, 115, 4), [(785,162),(517,240),(1010,232),(752,318),(258,560),(487,655),(285,885),(508,980),(992,670),(1243,560),(1000,985),(1262,875)], [(715,484),(765,1503),(42,252),(96,1200),(1490,232),(1505,1190),(812,32)]),
 'calvins-irregular-cube-2s': ('warps10/calvins-irregular-cube/02.jpg', (455, 115, 4), [(783,175),(520,245),(1020,262),(742,330),(240,560),(462,665),(250,885),(468,985),(975,680),(1250,590),(970,990),(1240,920)], [(692,515),(708,1543),(28,248),(56,1210),(1503,280),(1488,1270),(830,40)]),
 'yj-inequilateral-3x3-1': ('warps10/yj-inequilateral-3x3/01.jpg', (320, 120, 6), [(745,208),(525,300),(968,300),(768,378),(322,580),(540,665),(292,862),(535,955),(998,680),(1212,590),(985,960),(1198,870)], [(783,552),(745,1443),(98,292),(84,1135),(1405,322),(1350,1170),(735,68)]),
 'yj-inequilateral-3x3-3': ('warps10/yj-inequilateral-3x3/03.jpg', (150, 215, 4), [(965,182),(655,222),(1145,258),(828,303),(343,520),(515,592),(362,865),(527,965),(1040,640),(1353,570),(1030,1000),(1353,922)], [(715,440),(720,1530),(186,205),(222,1195),(1648,285),(1626,1315),(1060,73)]),
 'mfjs-asymmetric-cube-1': ('warps10/mfjs-asymmetric-cube/01.jpg', (455, 175, 4), [(730,258),(512,376),(980,370),(757,493),(290,685),(543,797),(287,960),(530,1085),(1012,795),(1210,660),(985,1080),(1205,945)], [(791,736),(766,1583),(60,380),(60,1195),None,(1385,1195),(712,49)]),
 # The second cube, upside down in its box.
 'mfjs-asymmetric-cube-2': ('warps10/mfjs-asymmetric-cube/01.jpg', (95, 150, 3), [(585,232),(388,310),(745,325),(545,405),(213,680),(365,775),(230,878),(370,980),(708,785),(905,690),(712,1000),(903,900)], [(513,600),(535,1218),(57,300),(107,930),(1085,338),(1085,945),(615,78)]),
 'qiyi-sail-3x3-2w': ('warps10/qiyi-sail-3x3/02.jpg', (20, 80, 4), [(718,188),(480,285),(942,268),(700,378),(262,665),(488,765),(290,940),(502,1060),(920,745),(1165,645),(925,1040),(1175,925)], [(690,530),(733,1460),(38,298),(122,1150),(1390,260),(1402,1105),(730,20)]),
 'qiyi-sail-3x3-2b': ('warps10/qiyi-sail-3x3/02.jpg', (370, 70, 4), [(718,188),(477,285),(940,285),(697,378),(235,670),(470,775),(245,970),(470,1075),(915,770),(1162,665),(905,1070),(1150,965)], [(684,550),(683,1481),(28,285),(68,1130),(1390,290),(1359,1150),(722,36)]),
 'qiyi-sail-3x3-1': ('warps10/qiyi-sail-3x3/01.jpg', (395, 90, 4), [(733,210),(512,312),(985,295),(765,420),(300,740),(548,860),(300,1030),(545,1150),(1028,870),(1230,750),(1022,1140),(1222,1020)], [(815,622),(815,1543),(57,342),(83,1195),(1443,290),(1402,1150),(698,38)]),
}
def project(c, P, w, h): p = Rn.from_rotvec(c[:3]).apply(P) + [c[3], c[4], -c[5]]; z = np.minimum(p[:, 2], -.3); f = np.exp(c[6]) / -z; S = max(w, h) / 2; return np.stack([p[:, 0] * f * S + w / 2, h / 2 - p[:, 1] * f * S], 1)
def fit_boxes(keys, free):
    """One set of cuts for all the photos of a puzzle. free: which of the sizes are fitted: ax bx ay by az bz hy."""
    base = dict(ax=-1/3, bx=1/3, ay=-1/3, by=1/3, az=-1/3, bz=1/3, hy=1.); V = []
    for k in keys:
        f, (x0, y0, z), cr, co = BOX[k]; q = ruler(x0, y0, z, cr + co); ok = [i for i, p in enumerate(q) if p]; m = np.array([q[i] for i in ok]); lo, hi = m.min(0), m.max(0); pad = .06 * (hi - lo).max(); box = [int(v) for v in (*np.floor(lo - pad), *np.ceil(hi + pad))]; box[0], box[1] = max(0, box[0]), max(0, box[1]); V.append((k, f, box, [(CROSS + CORNER)[i] for i in ok], m - box[:2], np.array([1.] * 12 + [.35] * 7)[ok]))
    def points(tags, s): return np.array([[s[t + 'xyz'[i]] if isinstance(t, str) else t * (s['hy'] if i == 1 else 1) for i, t in enumerate(p)] for p in tags], float)
    def res(x, split=False):
        s = {**base, **dict(zip(free, x))}; out = []
        for i, (_, _, b, tags, m, wt) in enumerate(V):
            c = x[len(free) + 7 * i:][:7]; w, h = b[2] - b[0], b[3] - b[1]; r = (project(c, points(tags, s), w, h) - m) / max(w, h) * 100; out.append(r if split else np.r_[(r * wt[:, None]).ravel(), .3 * (c[6] - 1.9), 3 * max(0, 3 - c[5])])
        return out if split else np.concatenate(out)
    best = min((least_squares(res, np.r_[[base[k] for k in free], np.tile(np.r_[turn(az, 28), 0, 0, 7, 1.7], len(V))], loss='soft_l1', max_nfev=400) for az in (30, 45, 58)), key=lambda r: r.cost); x = best.x
    print(' '.join(keys), {k: round(float(v), 3) for k, v in zip(free, x)}, 'off by (% of the picture)', [np.round(np.linalg.norm(r, axis=1), 1).tolist() for r in res(x, True)] if '-v' in sys.argv else [round(float(np.median(np.linalg.norm(r, axis=1))), 2) for r in res(x, True)])
    return {k: (f, b, x[len(free) + 7 * i:][:7]) for i, (k, f, b, *_) in enumerate(V)}
# The squished cube: x blue, y white, z red; every side leans towards the blunt corner where the three meet.
SQ = {
 'diansheng-galaxy-squished-3x3-1': ('warps10/diansheng-galaxy-squished-3x3/01.png', (20, 110, 4), {'bb1': (580,745), 'ba1': (765,912), 'ab1': (447,932), 'aa1': (632,1097), '1bb': (728,515), '1ab': (958,613), '1ba': (813,375), '1aa': (1033,468)}, {'+++': (543,543), '+-+': (1293,990), '-++': (38,1050), '--+': (697,1480), '++-': (712,56), '+--': (1359,415)}),
 'diansheng-galaxy-squished-3x3-2': ('warps10/other/sq/00.jpg', (30, 130, 2), {'b1b': (895,600), 'b1a': (588,652), 'a1b': (925,908), 'a1a': (620,962), '1bb': (912,318), '1ba': (613,288), '1ab': (962,205), '1aa': (670,176), 'bb1': (1183,530), 'ba1': (1308,468), 'ab1': (1297,812), 'aa1': (1420,748)}, {'+++': (1050,397), '++-': (18,380), '-+-': (303,1380), '-++': (1346,1400), '+-+': (1387,42), '--+': (1674,985), '+--': (423,28)}),
 'diansheng-galaxy-squished-3x3-3': ('warps10/other/sq/03.jpg', (20, 80, 2), {'b1b': (783,655), 'a1b': (1092,718), 'b1a': (733,968), 'a1a': (1042,1032), 'bb1': (790,355), 'ab1': (1100,345), 'ba1': (762,232), 'aa1': (1062,207), '1bb': (500,562), '1ab': (395,487), '1ba': (378,842), '1aa': (270,765)}, {'+++': (632,442), '-++': (1699,480), '++-': (278,1447), '-+-': (1335,1490), '+-+': (355,40), '--+': (1352,50), '+--': (33,970)}),
}
def fit_squished():
    V = []
    for k, (f, (x0, y0, z), cr, co) in SQ.items(): m = np.array(ruler(x0, y0, z, [*cr.values(), *co.values()])); lo, hi = m.min(0), m.max(0); pad = .06 * (hi - lo).max(); b = [int(v) for v in (*np.floor(lo - pad), *np.ceil(hi + pad))]; b[0], b[1] = max(0, b[0]), max(0, b[1]); V.append((k, f, b, [*cr, *co], m - b[:2]))
    def points(tags, s, u):
        N = np.array([[1, s, s], [s, 1, s], [s, s, 1]]); N /= np.linalg.norm(N, axis=1, keepdims=True); out = []
        for t in tags:
            A, d = [], []
            for i, ch in enumerate(t):
                if ch in '1+-': A.append(N[i]); d.append(-1 if ch == '-' else 1)
                else: A.append(np.eye(3)[i]); d.append(-u if ch == 'a' else u)
            out.append(np.linalg.solve(np.array(A), np.array(d, float)))
        return np.array(out)
    def res(x, split=False):
        out = []
        for i, (_, _, b, tags, m) in enumerate(V): c = x[2 + 7 * i:][:7]; w, h = b[2] - b[0], b[3] - b[1]; r = (project(c, points(tags, x[0], x[1]), w, h) - m) / max(w, h) * 100; out.append(r if split else np.r_[r.ravel(), .1 * (c[6] - 1.9), 3 * max(0, 3 - c[5])])
        return out if split else np.concatenate(out)
    best = None; rng = np.random.default_rng(0); start = [.18, .33]
    for i in range(len(V)):   # each camera by itself first
        one = [V[i]]; V0, V = V, one; r = min((least_squares(lambda c: res(np.r_[start, c]), np.r_[Rn.random(random_state=j).as_rotvec(), 0, 0, 7, 1.7], loss='soft_l1', max_nfev=80) for j in range(40)), key=lambda r: r.cost); V = V0; start = np.r_[start, r.x]
    r = least_squares(res, start, loss='soft_l1', max_nfev=300); x = r.x; print('squished s, u', np.round(x[:2], 4), [round(float(np.median(np.linalg.norm(q, axis=1))), 2) for q in res(x, True)], [round(float(np.linalg.norm(q, axis=1).max()), 2) for q in res(x, True)])
    return {k: (f, b, x[2 + 7 * i:][:7]) for i, (k, f, b, *_) in enumerate(V)}
# The spiral cube: the balls' outlines (left, top, right, bottom in crop pixels; None where another ball covers them).
SPIRAL = ('warps10/diansheng-spiral-3x3/01.jpg', (470, 170, 4), {(1,1,1): (565,405,973,795), (0,1,1): (288,288,None,668), (-1,1,1): (35,188,None,545), (1,1,0): (None,312,1230,690), (1,1,-1): (None,240,1492,602), (0,1,0): (588,205,912,None), (-1,1,-1): (588,47,897,None), (-1,1,0): (325,118,None,None), (0,1,-1): (None,138,1175,None), (1,0,1): (523,None,915,1168), (0,0,1): (268,668,None,1018), (-1,0,1): (28,538,None,885), (1,0,0): (None,712,1195,1062), (1,0,-1): (None,598,1452,960), (1,-1,1): (523,1150,897,1520), (0,-1,1): (262,None,None,1358), (-1,-1,1): (27,875,None,1215), (1,-1,0): (None,1065,1165,1398), (1,-1,-1): (None,945,1410,1287)})
def fit_spiral():
    f, (x0, y0, z), B = SPIRAL; box = [470, 170, 850, 560]; w, h = box[2] - box[0], box[3] - box[1]; S = max(w, h) / 2; D = np.array(list(B), float); M = np.array([[np.nan if v is None else v / z + (x0 - box[0] if i % 2 == 0 else y0 - box[1]) for i, v in enumerate(b)] for b in B.values()])
    def res(x, full=False):
        c = x[3:]; at = D * x[0]; p = Rn.from_rotvec(c[:3]).apply(at) + [c[3], c[4], -c[5]]; k = np.exp(c[6]) * S; r = np.where(np.abs(D).sum(1) == 1, x[1], np.where(np.abs(D).sum(1) == 2, x[1], x[1]))
        # Outline of a ball seen in perspective, taken as upright extremes.
        out = np.zeros_like(M); q = -p[:, 2]
        for a, sgn in ((0, 1), (1, -1)): m = p[:, a]; n = np.sqrt(np.maximum(m * m + q * q - r * r, 1e-6)); lo, hi = [(m * n + s * q * r) / np.maximum(q * n - s * m * r, 1e-6) for s in (-1, 1)]; e = sorted([lo, hi], key=lambda v: v.mean()); out[:, a], out[:, a + 2] = (w / 2 + k * e[0], w / 2 + k * e[1]) if a == 0 else (h / 2 - k * e[1], h / 2 - k * e[0])
        d = (out - M) / S / 2 * 100; d = d[~np.isnan(d)]; return d if full else np.r_[d, 10 * (x[2] - 1), .2 * (c[6] - 1.9)]
    r = min((least_squares(res, np.r_[2/3, .32, 1, turn(az, 28), 0, 0, 7, 1.7], loss='soft_l1', max_nfev=500) for az in (30, 45, 58)), key=lambda r: r.cost); print('spiral: balls at', round(r.x[0], 4), 'radius', round(r.x[1], 4), 'ratio', round(r.x[1] / r.x[0], 4), 'off', round(float(np.median(np.abs(res(r.x, True)))), 2), round(float(np.abs(res(r.x, True)).max()), 2)); g = 2 / 3 / r.x[0]; c = r.x[3:].copy(); c[3:6] *= g
    return {'diansheng-spiral-3x3-1': (f, box, c)}
# The wave: the ends of the cuts and the corners of the body. k: a cut; e: how far the edges stand out there; a: a corner; h: a face where two cuts cross.
WAVE = ('warps10/z-wave-3x3/01.jpg', (475, 195, 4), {'aaa': (783,578), 'kee': (558,462), 'Kee': (298,347), 'Aaa': (160,310), 'eek': (1002,465), 'eeK': (1222,355), 'aaA': (1335,338), 'eke': (782,845), 'eKe': (768,1150), 'aAa': (750,1325), 'Eke': (70,525), 'EKe': (63,832), 'AAa': (142,1040), 'ekE': (1403,555), 'eKE': (1368,852), 'aAA': (1270,1050), 'kEe': (518,1318), 'KEe': (268,1195), 'eEk': (957,1312), 'eEK': (1180,1190), 'Eek': (285,163), 'EeK': (525,62), 'keE': (1190,182), 'KeE': (932,68), 'khk': (765,308), 'Khk': (495,235), 'khK': (1000,238), 'KhK': (745,120), 'Kkh': (275,640), 'KKh': (265,930), 'hkK': (1235,660), 'hKK': (1230,930)})
def fit_wave():
    f, (x0, y0, z), Q = WAVE; box = [470, 195, 840, 565]; w, h = box[2] - box[0], box[3] - box[1]; m = np.array([(x / z + x0 - box[0], y / z + y0 - box[1]) for x, y in Q.values()])
    def res(x, full=False):
        s = dict(k=x[0], e=x[1], a=x[2], h=x[3]); P = np.array([[s[c.lower()] * (1 if c.islower() else -1) for c in t] for t in Q]); d = (project(x[4:], P, w, h) - m) / max(w, h) * 100; return d if full else np.r_[d.ravel(), 10 * (x[0] - 1 / 3), .2 * (x[10] - 1.9)]
    r = min((least_squares(res, np.r_[1/3, .9, .8, 1, turn(az, 28), 0, 0, 7, 1.7], loss='soft_l1', max_nfev=500) for az in (30, 45, 58)), key=lambda r: r.cost); print('wave: k e a h', np.round(r.x[:4] / r.x[0] / 3, 3), 'off', dict(zip(Q, np.round(np.linalg.norm(res(r.x, True), axis=1), 1).tolist()))); c = r.x[4:].copy(); c[3:6] /= 3 * r.x[0]
    return {'z-wave-3x3-1': (f, box, c)}
# The Geo cubes: right blue, left green, top white, bottom yellow, front red, back orange. Corners of the cubies that are there, and the ball's outline.
t = 1 / 3
GEO = {
 'mfjs-geo-cube-a-1': ('warps10/mfjs-geo-cube-a/01.jpg', (460, 210, 4), {(-1,1,1): (40,318), (1,1,1): (753,487), (-1,1,-1): (583,57), (-t,1,-1): (800,118), (1,-1,1): (760,1325), (1,-1,-1): (1258,1030), (-1,t,1): (55,585), (1,1,t): (925,400), (t,-1,1): (530,1255), (1,-t,-1): (1265,785)}, (350, None, 988, None)),
 'mfjs-geo-cube-a-2': ('warps10/other/geo/07.jpg', (100, 80, 2), {(1,-1,1): (753,378), (1,-1,-1): (735,1190), (1,1,1): (1142,178), (-1,-1,-1): (30,1015), (-1,t,1): (320,103), (-1,1,1): (455,38), (1,1,t): (1130,418), (1,-t,-1): (860,1100), (-1,-1,-t): (25,765), (t,-1,1): (508,335)}, (288, None, None, 805)),
 'mfjs-geo-cube-b-1': ('warps10/mfjs-geo-cube-b/01.jpg', (460, 190, 4), {(-1,-1,-1): (46,172), (1,-1,-1): (68,862), (-1,1,1): (1212,128), (1,1,1): (1278,820), (-1,-1,-t): (228,47), (-1,t,1): (1030,20)}, (355, 173, 950, 798)),
 'mfjs-geo-cube-b-2': ('warps10/other/geo/06.jpg', (80, 90, 2), {(1,1,1): (35,170), (-1,1,1): (45,925), (1,-1,-1): (1187,238), (-1,-1,-1): (1140,985), (1,1,-1): (672,40), (1,t,1): (180,222), (1,-1,-t): (985,273), (-1,t,1): (190,1000), (-1,-1,-t): (950,1048)}, (305, 283, 870, 877)),
 'mfjs-geo-cube-c-1': ('warps10/mfjs-geo-cube-c/01.jpg', (470, 115, 4), {(-1,-1,-1): (662,47), (1,-1,-1): (48,412), (1,-1,1): (65,1090), (-1,1,1): (1252,1070), (-1,1,-1): (1200,412)}, (350, 460, 940, 1047)),
 'mfjs-geo-cube-c-2': ('warps10/other/geo/14.jpg', (80, 90, 2), {(1,-1,1): (412,1210), (-1,-1,-1): (33,165), (1,-1,-1): (55,905), (-1,1,1): (1167,258), (1,1,1): (1140,1045), (-1,1,-1): (728,45), (-1,-1,-t): (155,235), (-1,t,1): (935,297), (t,-1,1): (412,960)}, (288, 295, 845, 830)),
 'mfjs-geo-cube-c-3': ('warps10/other/geo/08.jpg', (140, 160, 2), {(-1,1,1): (32,482), (1,-1,1): (785,20), (-1,-1,-1): (785,890), (1,1,1): (250,37), (1,-1,-1): (940,430), (-1,1,-1): (265,848)}, (330, 240, 735, 670)),
}
def rim(p, r, c, w, h):
    """Left, top, right, bottom of balls at p in the camera's frame."""
    k, q, out = np.exp(c[6]) * max(w, h) / 2, -p[:, 2], np.zeros((len(p), 4))
    for a in (0, 1): m = p[:, a]; n = np.sqrt(np.maximum(m * m + q * q - r * r, 1e-6)); e = np.sort([(m * n + s * q * r) / np.maximum(q * n - s * m * r, 1e-6) for s in (-1, 1)], 0); out[:, a], out[:, a + 2] = (w / 2 + k * e[0], w / 2 + k * e[1]) if a == 0 else (h / 2 - k * e[1], h / 2 - k * e[0])
    return out
def fit_geo():
    V = []
    for k, (f, (x0, y0, z), co, ball) in GEO.items(): m = np.array(ruler(x0, y0, z, co.values())); full = np.vstack([m, [m.mean(0) * 2 - q for q in m]]) if k[-3:] in ('b-1', 'c-1') else m; lo, hi = m.min(0), full.max(0); pad = .06 * (hi - lo).max(); b = [int(v) for v in (*np.floor(lo - pad), *np.ceil(hi + pad))]; b[0], b[1] = max(0, b[0]), max(0, b[1]); V.append((k, f, b, np.array(list(co), float), m - b[:2], [None if v is None else v / z + ((x0, y0)[i % 2]) - b[i % 2] for i, v in enumerate(ball)]))
    def one(c, r, v, full=False):
        _, _, b, P, m, B = v; w, h = b[2] - b[0], b[3] - b[1]; d = (project(c, P, w, h) - m) / max(w, h) * 100; o = rim(np.array([[c[3], c[4], -c[5]]]), r, c, w, h)[0]; e = np.array([(o[i] - v) / max(w, h) * 100 for i, v in enumerate(B) if v is not None]); return (d, e) if full else np.r_[d.ravel(), e, .1 * (c[6] - 1.9), 3 * max(0, 3 - c[5])]
    start = [.7]
    for v in V: start += min((least_squares(one, np.r_[Rn.random(random_state=j).as_rotvec(), 0, 0, 7, 1.7], args=(.7, v), loss='soft_l1', max_nfev=80) for j in range(40)), key=lambda r: r.cost).x.tolist()
    x = least_squares(lambda x: np.concatenate([one(x[1 + 7 * i:][:7], x[0], v) for i, v in enumerate(V)]), start, loss='soft_l1', max_nfev=300).x; print('geo: ball', round(x[0], 4))
    for i, v in enumerate(V): d, e = one(x[1 + 7 * i:][:7], x[0], v, True); print('  ', v[0], np.linalg.norm(d, axis=1).round(1).tolist(), 'ball', e.round(1).tolist())
    return {v[0]: (v[1], v[2], x[1 + 7 * i:][:7]) for i, v in enumerate(V)}
if __name__ == '__main__':
    got = {}
    got |= fit_boxes(['calvins-irregular-cube-1', 'calvins-irregular-cube-2g', 'calvins-irregular-cube-2s'], ['ax', 'bx', 'ay', 'by', 'az', 'bz', 'hy'])
    got |= fit_boxes(['yj-inequilateral-3x3-1', 'yj-inequilateral-3x3-3'], ['ay', 'by', 'hy'])
    f, b, c = got['yj-inequilateral-3x3-3']; got['yj-inequilateral-3x3-3'] = f, b, np.r_[(Rn.from_rotvec(c[:3]) * Rn.from_euler('y', -90, degrees=True)).as_rotvec(), c[3:]]   # its near corner is right-top-back
    got |= fit_boxes(['mfjs-asymmetric-cube-1'], ['ax', 'bx', 'ay', 'by', 'az', 'bz', 'hy'])
    f, b, c = fit_boxes(['mfjs-asymmetric-cube-2'], ['ay', 'by', 'hy'])['mfjs-asymmetric-cube-2']
    got['mfjs-asymmetric-cube-2'] = f, b, np.r_[(Rn.from_rotvec(c[:3]) * Rn.from_matrix([[0, 0, -1], [0, -1, 0], [-1, 0, 0]])).as_rotvec(), c[3:]]   # right -z, up -y, front -x
    got |= fit_boxes(['qiyi-sail-3x3-1', 'qiyi-sail-3x3-2w', 'qiyi-sail-3x3-2b'], ['bx', 'ax'])
    got |= fit_squished() | fit_spiral() | fit_wave() | fit_geo()
    if '--store' in sys.argv:
        P, U = json.load(open(HERE + '/photos.json')), json.load(open(HERE + '/layover.json'))
        for k, (f, b, c) in got.items(): P[k] = [f, b]; U[k] = {**U.get(k, {}), 'puzzle': k.rsplit('-', 1)[0], 'cam': [round(float(v), 5) for v in c]}
        json.dump(P, open(HERE + '/photos.json', 'w'), indent=0); open(HERE + '/layover.json', 'w').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in U.items()) + '\n}\n')
