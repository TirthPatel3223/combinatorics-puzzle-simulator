"""Profiles of the drums' cuts: seam points (pixels) are carried back onto the body through the fitted camera; every cut is a line
height(radius) turned round its axis.  python tools/drums/profile.py <photo key> [degree of hexagon cuts] [degree of triangle cuts]"""
import os, sys
for k in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS'): os.environ[k] = '1'
import numpy as np
from scipy.optimize import least_squares
from fit import H, PHOTOS, R, plan, points, meet
SEAMS = {'2a CubeIn-1': '''HR tT1 870 750 950 705 1050 645 1130 575 1190 505 670 805 700 806 750 804
HR tB1 900 890 1000 960 1100 1055 1170 1130|HL tT1 500 715 430 640 370 550 330 470 650 806 610 806|HL tB1 470 890 400 960 340 1040 305 1110
HR tL1 1255 560 1255 700 1255 850 1250 980 1240 1090|HR hL1 778 520 787 600 793 680 796 900 790 980 780 1060 765 1130
HL hR1 600 480 590 560 577 650 567 730 567 880 570 960 575 1050 585 1120|HR hB1 1060 305 1110 350 1170 405|HR hT1 1040 1315 1110 1260 1160 1215
TT hL1 740 400 690 325 655 285 610 230 575 190|TT hR1 640 415 680 385 760 325 900 235 945 200|TT hB1 540 254 600 258 700 263 900 267 960 268''',
 '4 CubeIn-44': '''HL tT1 560 638 650 662 750 672 850 673 950 668 1180 640 1215 628|HL tT2 520 740 600 758 700 767 800 768 900 765 1000 758 1210 715 1250 700 1140 755
HL tB1 1100 950 1040 1020 980 1100 930 1190 895 1270 1250 805 1290 770|HL tB2 1060 840 980 930 900 1040 840 1150 800 1240 790 1280
HL tR1 420 880 480 970 540 1080 590 1190 615 1260 270 700|HL tR2 480 830 540 930 600 1040 660 1160 710 1260 300 650 330 660
HL hR1 1075 530 1105 590 1150 680 1200 775 1260 890 1295 950|HL hR2 960 530 985 580 1060 710 1130 840 1190 960 1230 1040
HL hB1 480 490 445 535 385 625 340 705 290 800 260 860|HL hB2 580 500 545 545 470 660 405 775 340 905 310 965
HL hT1 520 1362 580 1368 710 1388 810 1393 950 1403 1000 1405|HL hT2 480 1282 550 1292 690 1305 820 1312 960 1326 1040 1326
TT hL1 620 407 800 425 970 440 1090 450|TT hL2 590 353 720 362 940 387 1070 392|TT hR1 875 210 950 330 980 380 1015 425|TT hR2 795 250 830 305 895 410 925 465
TT hB1 530 420 620 380 740 325 860 255 940 215|TT hB2 630 450 720 400 820 345 890 308 980 255''',
 '5 CubeIn-55': '''HL tT1 450 530 520 575 600 607 700 630 800 637 1030 625|HL tT2 420 595 500 645 600 690 700 713 800 723 860 725 1060 700
HL tB2 900 890 820 965 740 1060 680 1150 640 1240 1100 785|HL tB1 930 970 850 1040 780 1130 730 1220 710 1280 1120 870
HL tR1 245 750 290 850 330 950 370 1050 400 1150|HL tR2 310 720 360 830 410 950 450 1070 480 1180
HL hR1 950 540 970 590 1000 670 1035 750 1068 840 1110 970 1130 1035|HL hR2 835 500 848 560 880 680 930 790 975 905 1010 1010 1045 1105
HL hB1 390 370 360 405 310 470 265 540 220 590 180 670|HL hB2 480 395 440 450 385 520 320 600 260 690 200 770
HL hT1 400 1295 500 1335 580 1370 660 1397 760 1422|HL hT2 360 1185 450 1225 560 1270 660 1307 780 1343
TT hL1 480 280 590 312 740 355 890 410 990 438|TT hL2 590 247 700 278 800 308 900 338 1010 370|TT hR1 973 140 965 210 955 300 945 390 938 460|TT hR2 862 170 858 240 852 300 845 350 830 430
TT hB1 480 310 590 282 750 240 910 195 1020 163|TT hB2 580 345 700 308 800 280 910 255 1030 222''' }
def seams(text):
    out = []
    for part in text.replace('\n', '|').split('|'):
        w = part.split()
        if w: out.append((w[0], w[1], np.array(w[2:], float).reshape(-1, 2)))
    return out
normal = lambda w: H[w[1]] * (1 if w[0] in 'Hh' else -1)
def project(c, p):
    q = R.from_rotvec(c[:3]).apply(p) + [c[3], c[4], np.exp(c[5])]; return 800 + np.exp(c[6]) * 1000 * q[:, :2] / q[:, 2:]
def onto(c, px, face, s):
    """Where the lines of sight meet a face."""
    M = R.from_rotvec(c[:3]).as_matrix(); eye = -np.array([c[3], c[4], np.exp(c[5])]) @ M
    d = np.c_[(px - 800) / (np.exp(c[6]) * 1000), np.ones(len(px))] @ M; d /= np.linalg.norm(d, axis=1)[:, None]
    n = normal(face); top, bend = (1, s['hb']) if face[0] == 'H' else (s['t'], s['tb']); u = eye - n * top
    A = bend / 2; B = d @ n + bend * (d @ u); C = n @ u + bend / 2 * (u @ u)
    t = (-B - np.sqrt(np.maximum(B * B - 4 * A * C, 0))) / (2 * A) if abs(A) > 1e-7 else -C / B
    return eye + t[:, None] * d, eye
if __name__ == '__main__':
    key = next(k for k in PHOTOS if k.startswith(sys.argv[1])); dh, dt = [int(x) for x in (sys.argv[2:4] + ['0', '2'][len(sys.argv) - 2:])] if len(sys.argv) < 4 else map(int, sys.argv[2:4])
    n = PHOTOS[key][0]; kinds = ['h1', 't1'] + (['h2', 't2'] if n > 3 else [])
    body = [(w, q) for w, q in points(PHOTOS[key][1]) if all(x[0] in 'HT' for x in w)]; at = plan([w for w, _ in body]); q0 = np.array([q for _, q in body]); S = seams(SEAMS[key])
    # Holes are where three seams run together: each is a point of both its cuts.
    for w, q in points(PHOTOS[key][1]):
        for x in w[1:]:
            if x[0] in 'ht' and w[0][0] in 'HT': S.append((w[0], x, np.array([q])))
            if w[1][0] in 'HT' and x[0] in 'ht': S.append((w[1], x, np.array([q])))
    size = {k: (dh if k[0] == 'h' else dt) + 1 for k in kinds}
    def split(v):
        s = dict(hb=v[0], t=v[1], tb=v[2]); i = 3
        for k in kinds: s[k] = v[i:i + size[k]]; i += size[k]
        return s, v[i:]
    def rh(c, face, cut, px, s):
        p, eye = onto(c, px, face, s); a = normal(cut); h = p @ a; return np.sqrt(np.maximum((p * p).sum(1) - h * h, 0)), h, eye
    def res(v, parts=False):
        s, c = split(v); out = [(project(c, meet(at, s)) - q0).ravel(), [200 * v[2], 6 * (c[6] - np.log(5))]]; det = []
        for face, cut, px in S:
            r, h, eye = rh(c, face, cut, px, s); e = (h - np.polyval(s[cut[0] + cut[2]][::-1], r - 1)) * np.exp(c[6]) * 1000 / (np.linalg.norm(eye) - 1); out.append(e); det.append((face, cut, r, h, e))
        return det if parts else np.concatenate(out)
    best = None; s0 = dict(h1=.6 if n > 3 else .5, t1=.9 if n > 3 else .75, h2=.45, t2=.72); base = R.from_matrix(np.diag([1, -1, -1.]))
    for turn in range(0, 360, 60):
        v0 = [.35, 1.15, .02]
        for k in kinds: v0 += [s0[k]] + [0] * (size[k] - 1)
        v0 += [*(R.from_euler('z', turn, degrees=True) * base).as_rotvec(), 0, 0, np.log(8), np.log(3.5)]
        # First the camera alone on the corners of the body: only the best way round is worth a full fit.
        k = len(v0) - 7
        try: r = least_squares(lambda c: (project(c, meet(at, split(np.array(v0))[0])) - q0).ravel(), v0[k:], x_scale='jac', loss='soft_l1', f_scale=20, max_nfev=40)
        except Exception: continue
        if best is None or r.cost < best[0]: best = (r.cost, np.r_[v0[:k], r.x])
    best = least_squares(res, best[1], x_scale='jac', loss='soft_l1', f_scale=6, max_nfev=60)
    s, c = split(best.x); e = res(best.x)
    print(key, 'hexagon degree', dh, 'triangle', dt, 'rms %.1f median %.1f' % (np.sqrt((e ** 2).mean()), np.median(abs(e))), {k: np.round(v, 4).tolist() for k, v in s.items()}, 'f %.1f' % np.exp(c[6]))
    if len(sys.argv) > 4:
        for k in kinds:
            P = np.concatenate([np.c_[r, h, e] for f, cut, r, h, e in res(best.x, True) if cut[0] + cut[2] == k]); P = P[P[:, 0].argsort()]
            print(k, ' '.join('%.2f:%.3f' % (a, b) for a, b, _ in P))
