"""The middle cut of the 4 and 6 layer towers, point by point: where the marks on the slits' edges lie on the domed face, as (distance from the axis, height along it)."""
import sys, json, numpy as np
sys.argv = sys.argv + ['1']
import tower
from tower import *
from posefit import project, val, meet
from scipy.optimize import least_squares
for key in ('t4', 't6'):
    d = json.load(open(f'fit-out/prisms/{key}-2.json')); p = np.array(d['params']); mid = 'D%d' % (len(p) // 2 - 1); S = surf(p); print(key, np.round(p, 3))
    for f, marks in MARKS[key].items():
        cam = np.array(d['cams'][f]['cam']); size = Image.open(A + f).size
        for names, x, y in marks:
            m_ = [n for n in names if n[1:] == mid[1:]]
            if not m_: continue
            q0 = meet(S, names)
            q = least_squares(lambda q: np.r_[(project(cam, q[None], size)[0] - (x, y)) / 100, val(S[names[0]], q)[0] * 10], q0).x
            n = N[m_[0][0]]; h = n @ q; print('  %-12s rho %.3f  height %.3f  (now %.3f)' % (','.join(names), np.linalg.norm(q - h * n), h, n @ q0))
