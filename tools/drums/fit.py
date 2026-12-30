"""Sizes of the SengSo War Drums from crossings read off solved photos (pixels at 1600 x 1600).

Frame of a photo: hexagon L to the left, hexagon R to the right, triangle T above and B below the edge between them; the triangle
opposite a hexagon has its letter. Distances are from the centre, the highest point of a hexagon lies at 1.
A point is where three surfaces meet: 'HL' the hexagon L, 'TT' the triangle T, 'hR1' the first cut under the hexagon R, 'tT2' the second under the triangle T.
"""
import sys
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as R

a, b = np.sqrt(2 / 3), np.sqrt(1 / 3)
H = {'L': (-a, 0, b), 'R': (a, 0, b), 'T': (0, -a, -b), 'B': (0, a, -b)}
H = {k: np.array(v) for k, v in H.items()}
PHOTOS = {
 '2a CubeIn-1': (2, '''HL HR TT 670 500|HL HR TB 660 1113|HL HB TT 447 193|HR HB TT 1065 210|HL HT TB 402 1388|HR HT TB 1030 1418
   HR hL1 tT1 800 805|HL hR1 tT1 565 805|HR hB1 tT1 1230 465|HR hT1 tB1 1205 1165|HL hB1 tT1 315 435|HL hT1 tB1 290 1130
   TT hL1 hR1 714 362|TT hL1 hB1 640 262|TT hR1 hB1 840 268|TB hL1 hR1 690 1240|TB hL1 hT1 598 1335|TB hR1 hT1 825 1340
   HL TT hR1 607 443|HR TT hL1 767 452|HL TT hB1 468 250|HR TT hB1 1018 270|HL TB hR1 593 1152|HR TB hL1 755 1160|HL TB hT1 428 1328|HR TB hT1 985 1350'''),
 '2b CubeIn 164722': (2, '''HL hR1 tT1 1150 815|HL hT1 tB1 405 570|HL hB1 tT1 1000 215|TB hL1 hT1 492 1090|TB hL1 hR1 735 1168|TB hT1 hR1 625 1280
   HL TB hT1 413 945|HL TB hR1 843 1080|HR TB hL1 925 1222|HR TB hT1 692 1445|HL HR TB 965 1142|HL HT TB 280 935|HR HT TB 610 1498'''),
 '4 CubeIn-44': (4, '''HL hR1 tT1 1130 643|HL hR1 tT2 1175 725|HL hR1 tB1 1222 818|HL hR2 tT1 1015 645|HL hR2 tT2 1105 780|HL hR2 tB1 1155 895
   HL hB1 tT1 408 583|HL hB1 tT2 363 675|HL hB1 tR1 320 740|HL hB2 tT1 505 608|HL hB2 tT2 435 720|HL hB2 tR1 377 835
   HL hT2 tR1 622 1295|HL hT2 tR2 755 1310|HL hT2 tB1 885 1312|HL hT1 tR1 663 1380|HL hT1 tR2 762 1395|HL hT1 tB1 858 1390
   TT hL1 hR1 1035 447|TT hL1 hR2 910 432|TT hL2 hR1 995 392|TT hL2 hR2 878 380|TT hR1 hB1 893 238|TT hR2 hB1 815 283|TT hR1 hB2 922 292|TT hR2 hB2 848 332
   TT hL1 hB1 560 405|TT hL2 hB1 660 360|TT hL1 hB2 690 412|TT hL2 hB2 765 370|HL TT hR1 1055 498|HL TT hR2 945 495|HL TT hB1 503 452|HL TT hB2 603 470
   HL HR TT 1138 497|HL HB TT 435 432|HR HB TT 930 170|HL HR TB 1358 908|HL HT TB 992 1460|HL HB TR 210 820|HL HT TR 540 1425'''),
 '5 CubeIn-55': (5, '''HL hR1 tT1 985 632|HL hR1 tT2 1015 705|HL hR1 tB2 1055 795|HL hR1 tB1 1080 888|HL hR2 tT1 862 625|HL hR2 tT2 905 722|HL hR2 tB2 962 862|HL hR2 tB1 988 945
   HL HR tT1 1072 615|HL HR tT2 1095 695|HL HR tB2 1130 775|HL HR tB1 1150 862
   HL hB1 tT1 338 435|HL hB1 tT2 293 495|HL hB1 tR2 245 565|HL hB1 tR1 207 615|HL hB2 tT1 410 490|HL hB2 tT2 355 555|HL hB2 tR2 290 650|HL hB2 tR1 245 705
   HL hT1 tR1 460 1320|HL hT1 tR2 540 1358|HL hT1 tB2 622 1385|HL hT1 tB1 700 1408|HL hT2 tR1 410 1203|HL hT2 tR2 495 1250|HL hT2 tB2 622 1290|HL hT2 tB1 705 1325
   TT hL1 hR1 940 430|TT hL1 hR2 838 385|TT hL2 hR1 950 352|TT hL2 hR2 850 325|TT hR1 hB1 970 180|TT hR2 hB1 860 212|TT hR1 hB2 962 240|TT hR2 hB2 857 268
   TT hL1 hB1 535 297|TT hL2 hB1 650 265|TT hL1 hB2 640 325|TT hL2 hB2 750 292
   HL TT hR1 937 483|HL TT hR2 827 460|HL TT hB1 425 328|HL TT hB2 508 362|HR TT hL1 1050 447|HR TT hL2 1075 390|HR TT hB1 1070 150|HR TT hB2 1095 207
   HL HR TT 1018 492|HL HB TT 372 300|HR HB TT 1060 110|HL HR TB 1190 985|HL HT TB 815 1493|HR HT TB 1450 1222'''),
}
def points(text):
    for part in text.replace('\n', '|').split('|'):
        w = part.split()
        if w: yield w[:3], (float(w[3]), float(w[4]))

def plan(names):
    """The normals and kinds of the three surfaces of every point, and where the search for it starts."""
    n = np.array([[H[w[1]] * (1 if w[0] in 'Hh' else -1) for w in row] for row in names])
    p = n.sum(1); return names, n, 1.25 * p / np.linalg.norm(p, axis=1)[:, None]
def meet(at, s):
    names, n, p = at
    d = np.array([[1 if w[0] == 'H' else s['t'] if w[0] == 'T' else s[w[0] + w[2]] for w in row] for row in names])
    bend = np.array([[s['hb'] if w[0] == 'H' else s['tb'] if w[0] == 'T' else 0 for w in row] for row in names])
    for _ in range(6):
        # Distance outside a ball of radius 1 / bend that is highest at d; flat at bend 0.
        u = p[:, None] - n * d[..., None]
        p = p - np.linalg.solve(n + bend[..., None] * u, ((n * u).sum(-1) + bend / 2 * (u * u).sum(-1))[..., None])[..., 0]
    return p
def cam(c, p):
    q = R.from_rotvec(c[:3]).apply(p) + [c[3], c[4], np.exp(c[5])]
    return 800 + np.exp(c[6]) * 1000 * q[:, :2] / q[:, 2:]

def names(n): return ['hb', 't', 'tb', 'h1', 't1'] + (['h2', 't2'] if n > 3 else [])
START = dict(hb=.4, t=1.16, tb=.05, h1=.47, t1=.8, h2=.3, t2=.7)
if __name__ == '__main__':
    for keys in [[k for k in PHOTOS if any(k.startswith(a) for a in arg.split(','))] for arg in sys.argv[1:]]:
        n = PHOTOS[keys[0]][0]; par = names(n)
        data = [list(points(PHOTOS[k][1])) for k in keys]; plans = [plan([w for w, _ in d]) for d in data]
        def res(v):
            s = dict(zip(par, v)); out = []
            for i, pts in enumerate(data):
                c = v[len(par) + 7 * i:][:7]
                out.append(cam(c, meet(plans[i], s)) - [q for _, q in pts])
            return np.concatenate(out)
        best = None
        base = R.from_matrix(np.diag([1, -1, -1.]))
        for turn in range(0, 360, 60):
            v0 = [START[p] if not (n > 3 and p == 'h1') else .6 for p in par]
            if n > 3: v0[par.index('t1')] = .9
            for _ in data: v0 += [*(R.from_euler('z', turn, degrees=True) * base).as_rotvec(), 0, 0, np.log(8), np.log(3.5)]
            try: r = least_squares(lambda v: res(v).ravel(), v0, x_scale='jac', loss='soft_l1', f_scale=8, max_nfev=80)
            except Exception: continue
            if best is None or r.cost < best.cost: best = r
        e = np.hypot(*res(best.x).T)
        print(keys, 'px: median %.1f rms %.1f' % (np.median(e), np.sqrt((e ** 2).mean())), {p: round(float(x), 4) for p, x in zip(par, best.x)}, 'f', [round(float(np.exp(best.x[len(par) + 7 * i + 6])), 2) for i in range(len(data))])
        w = [(q[0], ' '.join(q[1][0])) for q in sorted(zip(e, [p for d in data for p in d]), key=lambda t: -t[0])[:5]]; print('   worst', [(round(float(x), 0), t) for x, t in w])
