"""Fits the 2x2 ghosts of twos.ts from grooves marked by hand:  python tools/gridmods/two.py [key ...]
Marks are pixels of a photo's crop, enlarged so that its longer side is 950. Seven corners give the camera; every groove
(face, two ends) is then laid on its face of the cube [-1, 1]^3, seen with +z left, +x right, +y up. The model: one flat cut right
through, and two more through the same point, square to it and to each other, that stand turned by an angle beyond it."""
import sys, json, numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rn
C = np.array([[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1],[-1,-1,1],[1,-1,1],[1,-1,-1]], float)  # far, left, near, right above; left, near, right below
N = np.nan
M = {
 'g3a': dict(c=[(328,30),(34,235),(690,296),(868,88),(104,797),(692,917),(858,608)], s=[('F',235,252,76,527),('F',125,420,48,362),('F',76,535,692,812),('F',583,290,592,893),('T',235,248,815,143),('T',325,38,603,175),('T',480,210,590,290),('R',820,145,858,345),('R',692,812,858,378)]),
 'g3b': dict(c=[(480,35),(38,148),(438,292),(896,148),(78,687),(445,912),(870,688)], s=[('F',290,240,430,607),('R',430,607,595,828),('T',345,75,285,240),('T',115,125,325,125),('T',330,162,855,133),('F',78,597,430,610),('R',545,722,885,285)]),
 'g3c': dict(c=[(460,34),(38,155),(483,298),(902,146),(78,705),(480,912),(878,685)], s=[('F',55,355,330,828),('F',467,292,232,648),('F',160,548,78,628),('T',150,125,590,264),('T',660,88,467,292),('T',285,85,585,65),('R',590,265,795,628),('R',882,518,697,787)]),
 'g3d': dict(c=[(280,23),(25,165),(700,238),(860,68),(38,787),(655,903),(806,658)], s=[('F',455,207,685,590),('F',42,642,548,395),('T',215,65,455,205),('T',310,105,745,55),('R',685,575,845,200),('R',685,595,718,795)]),
 'g3e': dict(c=[(325,30),(28,165),(660,250),(884,95),(42,780),(620,920),(842,680)], s=[('F',32,275,370,690),('F',645,490,225,815),('F',285,785,322,845),('T',695,78,780,170),('T',60,132,765,165),('R',785,175,650,490),('R',722,345,802,712)]),
 'g3f': dict(c=[(265,93),(20,245),(688,300),(848,135),(45,855),(660,955),(815,720)], s=[('F',545,295,340,905),('F',30,345,690,400),('F',38,665,330,900),('F',215,820,172,878),('T',545,120,555,290),('T',205,133,530,112),('R',690,410,770,640),('R',832,400,720,865)]),
 'g1w': dict(c=[(630,36),(55,100),(205,322),(814,248),(64,670),(215,914),(817,824)], s=[('F',145,250,64,468),('F',93,415,205,855),('R',215,872,815,536),('R',337,290,348,890),('R',510,285,812,443),('R',620,345,675,265),('T',510,50,675,265)]),
 'g1b': dict(c=[(236,43),(40,250),(624,302),(824,94),(43,827),(652,904),(826,672)], s=[('F',172,262,178,840),('F',45,793,655,610),('F',330,285,650,520),('F',445,360,490,290),('T',490,290,675,90),('T',140,140,650,105),('T',105,175,330,285),('T',172,262,245,240),('R',650,520,755,735),('R',725,640,815,100),('R',655,610,672,560)]),
 'g2w': dict(c=[(610,53),(67,145),(255,336),(858,254),(85,690),(268,912),(848,824)], s=[('R',455,310,846,635),('R',350,895,850,345),('F',80,320,165,245),('F',167,250,203,640)]),
 'g2b': dict(c=[(300,50),(53,250),(614,362),(832,134),(60,790),(606,902),(822,680)], s=[('F',225,285,605,710),('F',145,805,615,435),('T',190,150,235,290),('T',190,150,800,170),('R',615,435,830,215),('R',605,710,715,780),('R',790,280,725,780)]),
 # Read off enlargements of the whole photo: (x, y) / scale + corner; the lens looks at the photo's middle.
 'gf': dict(at=(4.2, 425, 160), c=[(N,N),(45,168),(1158,262),(1712,118),(48,1365),(1150,1590),(1735,1310)], s=[('F',80,1360,1140,270),('R',1175,262,1700,162),('F',60,620,370,1010),('F',815,705,1145,1115),('R',1165,1115,1440,1420),('R',1645,240,1487,1380),('T',425,105,1205,235),('T',530,85,940,66)]),
 'gw': dict(at=(4, 370, 135), c=[(620,52),(62,150),(1318,258),(1826,140),(28,1505),(1262,1685),(1782,1420)], s=[('R',1590,200,1372,1620),('T',600,60,1570,190),('F',590,225,205,1500),('F',60,440,1270,1120),('R',1280,1118,1430,1125),('R',1545,660,1800,885),('T',590,200,1160,152),('T',930,100,1075,82)]),
 'm1': dict(c=[(412,18),(20,205),(445,432),(844,200),(42,665),(432,918),(800,682)], s=[('F',265,325,262,805),('F',36,408,440,630),('R',620,315,597,808),('R',440,632,824,406),('T',200,125,618,313),('T',650,120,263,322)]),
 'm2s': dict(c=[(480,33),(20,220),(345,450),(828,222),(108,680),(405,930),(845,690)], s=[('F',200,332,273,812),('F',60,420,358,652),('R',553,338,590,828),('R',358,652,836,436),('T',228,140,553,338),('T',675,140,200,330)]),
 'm2g': dict(c=[(410,20),(18,218),(445,430),(844,205),(38,685),(442,928),(802,685)], s=[('F',262,335,264,828),('F',32,420,440,645),('R',622,320,602,822),('R',440,645,826,415),('T',190,132,618,322),('T',650,125,265,330)]),
 'wi': dict(c=[(395,33),(36,128),(565,218),(920,108),(38,745),(560,900),(882,708)], s=[('F',395,190,195,785),('F',38,335,548,672),('T',395,190,730,85),('T',235,75,768,155),('R',765,155,735,790),('R',548,672,890,515)]),
}
for m in M.values():
    if 'at' in m:
        k, x0, y0 = m['at']; to = lambda x, y: ((x / k + x0 - 450) * 2.1 + 475, (y / k + y0 - 300) * 2.1 + 475); m['c'] = [to(*p) for p in m['c']]; m['s'] = [(f, *to(a, b), *to(c, d)) for f, a, b, c, d in m['s']]
FACE = {'F': (2, 1), 'R': (0, 1), 'T': (1, 1)}
def camera(q):
    q = np.array(q, float); ok = ~np.isnan(q[:, 0]); best = None
    def proj(x, P): p = Rn.from_rotvec(x[:3]).apply(P) + [x[3], x[4], -np.exp(x[5])]; f = np.exp(x[6]) * 475; return np.stack([475 - f * p[:, 0] / p[:, 2], 475 + f * p[:, 1] / p[:, 2]], 1)
    for az in (-25, -45, -65):
        for el in (15, 30):
            r = (Rn.from_euler('x', el, degrees=True) * Rn.from_euler('y', az, degrees=True)).as_rotvec()
            s = least_squares(lambda x: np.r_[(proj(x, C) - q)[ok].ravel(), 5 * (x[5] - 2.1)], np.r_[r, 0, 0, 2.1, 1.7], loss='soft_l1', f_scale=4)
            if best is None or s.cost < best.cost: best = s
    x = best.x; return x, np.hypot(*(proj(x, C) - q).T)
def onto(x, face, px):
    k, v = FACE[face]; R = Rn.from_rotvec(x[:3]).as_matrix(); eye = -R.T @ np.array([x[3], x[4], -np.exp(x[5])]); f = np.exp(x[6]) * 475
    d = R.T @ np.array([(px[0] - 475) / f, -(px[1] - 475) / f, -1.]); return eye + d * (v - eye[k]) / d[k]
def lay(key):
    m = M[key]; x, e = camera(m['c']); out = []
    for face, *p in m['s']: a, b = onto(x, face, p[:2]), onto(x, face, p[2:]); out.append((FACE[face][0], a, b))
    return x, e, out
def planes(v):
    R = Rn.from_rotvec(v[:3]).as_matrix().T; n = R[1]; t = v[6]; a, b = R[0], R[2]
    return n, [(a, b), (np.cos(t) * a + np.sin(t) * b, np.cos(t) * b - np.sin(t) * a)]
def misses(v, segs, tell=False):
    n, halves = planes(v); c = v[3:6]; out = []; who = []
    for k, a, b in segs:
        side = int((a + b) / 2 @ n - c @ n > 0); cand = [n, *halves[side]]; e = []
        for w in cand: s = np.sqrt(max(1e-3, 1 - w[k] ** 2)); e.append([(a - c) @ w / s, (b - c) @ w / s])
        i = int(np.argmin([x * x + y * y for x, y in e])); out += e[i]; who.append((i, side, np.round(np.abs(e[i]).max(), 3)))
    return who if tell else np.array(out)
def fit(segs, starts=400, twist=True, seed=0):
    rng = np.random.default_rng(seed); got = []
    for i in range(starts):
        v0 = np.r_[Rn.random(random_state=rng.integers(1 << 30)).as_rotvec(), rng.normal(size=3) * .15, rng.uniform(-.78, .78) * twist]
        def res(v): w = v.copy(); w[6] *= twist; return np.r_[misses(w, segs), .02 * v[3:6]]
        r = least_squares(res, v0, loss='soft_l1', f_scale=.05, max_nfev=60); got.append((r.cost, r.x))
    got.sort(key=lambda t: t[0]); return got
def tell(v):
    t = (np.degrees(v[6]) + 45) % 90 - 45; n, h = planes(v); return f'centre {v[3:6].round(3)} twist {t:.1f} main {n.round(3)} others {h[0][0].round(3)} {h[0][1].round(3)}'
if __name__ == '__main__':
    out = {}
    for key in sys.argv[1:] or M:
        x, e, segs = lay(key); twist = key not in ('m1', 'm2s', 'm2g', 'wi'); got = fit(segs, 300 if twist else 40, twist); rms = lambda v: np.sqrt((misses(v, segs) ** 2).mean())
        print(key, 'corners off', np.round(e, 1), 'f', round(float(np.exp(x[6])), 2)); seen = []
        for c, v in got:
            v = v.copy(); v[6] *= twist
            if any(abs(c - d) < 1e-6 for d in seen): continue
            seen.append(c); print(f'  rms {rms(v):.4f}', tell(v), [f'{a}{"-+"[s]}{m}' for a, s, m in misses(v, segs, True)])
            if len(seen) == 3: break
        out[key] = got[0][1].tolist()
    json.dump(out, open('fit-out/gridmods/two.json', 'w'))
