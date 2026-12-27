"""The DDR rhombohedron's sizes from the crossings of its cuts, read off three enlarged photos and solved together with their cameras.
python tools/gridmods/solids_pillow.py [write]      lean, far, r, cut as in pillow() of src/gridmods/solids.ts, the cuts' depth free, far = 0.55"""
import json, os, sys
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rn
from solids_seed import BOX, HERE, UP, X, Y, Z
# face (z x y lean off the diagonal, capitals behind), the two cuts crossing there, where on the sheet
N = {'ddr-1': ('ddr6', (780, 780), [('z', 'x+z-', (1095, 1080)), ('z', 'y+z-', (1030, 1170)), ('z', 'x+y+', (1190, 1190)), ('Y', 'x-z-', (1210, 1005)), ('Y', 'z-y+', (1350, 955)), ('Y', 'x-y+', (1318, 1100)), ('x', 'z+x-', (1140, 845)), ('z', 'x+z+', (985, 933))]),
     'ddr-2': ('ddr3', (0, 780), [('z', 'x+z-', (255, 1010)), ('z', 'y+z-', (320, 1143)), ('z', 'x+y+', (430, 1018)), ('z', 'x+z+', (78, 1045)), ('z', 'y+z+', (212, 1290)), ('Y', 'x-y+', (432, 862)), ('Y', 'x-z-', (290, 850)), ('X', 'y-x+', (555, 1085)), ('X', 'y-x-', (630, 905)), ('X', 'y-z-', (480, 1220))]),
     'ddr-3': ('ddr2', (780, 0), [('Z', 'y-z-', (1005, 180)), ('Z', 'y-z+', (1143, 345)), ('Z', 'x-z+', (1070, 435)), ('Z', 'x-y-', (1225, 445)), ('Z', 'x-z-', (885, 360)), ('x', 'y+z+', (1285, 215)), ('x', 'z+x-', (1390, 180)), ('x', 'y+x-', (1380, 335))])}
FAR = .55
def face(k, lean):
    a = {'x': X, 'y': Y, 'z': Z}[k.lower()]; h = a - UP * (a @ UP); n = np.cos(lean) * UP - np.sin(lean) * h / np.linalg.norm(h); return n if k.islower() else -n
def node(k, cuts, lean, r, c):
    p = np.zeros(3); n = face(k, lean); o = n * (FAR - r)
    for i in (0, 2): p['xyz'.index(cuts[i])] = c if cuts[i + 1] == '+' else -c
    e = np.zeros(3); e[({0, 1, 2} - {'xyz'.index(cuts[0]), 'xyz'.index(cuts[2])}).pop()] = 1; b = (p - o) @ e; q = np.sqrt(max(1e-6, b * b - (p - o) @ (p - o) + r * r)); return max((p + e * (-b + q), p + e * (-b - q)), key=lambda t: t @ n)
def res(v, bare=False):
    lean, r, c = np.radians(v[0]), np.exp(v[1]), v[2]; out = []
    for i, (crop, at, pts) in enumerate(N.values()):
        b = BOX[crop][1]; w, h = b[2] - b[0], b[3] - b[1]; S = max(w, h); q = np.array([t[2] for t in pts], float) - at; m = np.stack([q[:, 0] / 380 - w / S, h / S - q[:, 1] / 380], 1); a = v[3 + 7 * i:10 + 7 * i]; P = np.array([node(k, s, lean, r, c) for k, s, _ in pts]); t = Rn.from_rotvec(a[:3]).apply(P) + [a[3], a[4], -np.exp(a[5])]; out.append((t[:, :2] / np.maximum(-t[:, 2:], .3) * np.exp(a[6]) - m).ravel())
        if not bare: out.append([.02 * (a[6] - 1.9)])
    return np.concatenate(out)
if __name__ == '__main__':
    U = json.load(open(HERE + '/layover.json')); v0 = [66, np.log(3.5), .2]
    for k in N: c = U[k]['cam']; v0 += c[:5] + [np.log(c[5]), c[6]]
    best = min((least_squares(res, np.r_[[a], [np.log(b)], [c], v0[3:]], x_scale=np.r_[[5, .2, .05], np.tile([.1] * 5 + [.3, .3], 3)], loss='soft_l1', f_scale=.02) for a in (60, 66) for b in (2, 4) for c in (.16, .2)), key=lambda r: r.cost); v = best.x; e = np.linalg.norm(res(v, True).reshape(-1, 2), axis=1) * 50
    print('lean %.2f far %.2f r %.3f cut %.4f' % (v[0], FAR, np.exp(v[1]), v[2]), 'off by % of the picture', np.round(e, 1))
    if 'write' in sys.argv:
        for i, k in enumerate(N): a = v[3 + 7 * i:10 + 7 * i]; U[k]['cam'] = [round(float(t), 5) for t in (*a[:5], np.exp(a[5]), a[6])]
        open(HERE + '/layover.json', 'w').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(x)}' for k, x in U.items()) + '\n}\n')
