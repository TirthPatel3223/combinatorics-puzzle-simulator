"""For every sticker in every photo: the slide on its chart (x, y in 1/1000 rad, x mirrored back) that would fit it best."""
import json, os, sys
import numpy as np
from scipy import ndimage, optimize
sys.path.insert(0, os.path.dirname(__file__))
from geom import *; from photos import OUT, load, masks; from cameras import ITEMS, FAM; from sketches import curve
import fit as F
q = json.load(open(f'{OUT}/' + (sys.argv[1] if len(sys.argv) > 1 else 'fit.json'))); names = list(q['cams']); sh = q['surf']; k = q['shapes']
U = {n: np.any(list(masks(load(n)).values()), 0) for n in names}; S = {n: ndimage.gaussian_filter(ndimage.distance_transform_edt(m) - ndimage.distance_transform_edt(~m), .7) for n, m in U.items()}
R0 = {n: np.array(q['cams'][n]['R0']) for n in names}
x = np.r_[[k[f][a] for f, a in F.NAMES], sh, np.concatenate([q['cams'][n]['p'] for n in names])]
T = {}
for j, i, iou, w in F.instances(names, x, R0, U):
    n = names[j]; f, g, s = ITEMS[i]; cam = Cam(R0[n], q['cams'][n]['p']); C = curve(f, k[f]) * ([-1, 1] if s < 0 else 1)
    def r(v):
        D = dirs(FAM[f][0], C + v) @ g.T; p = cam.project(D * height(f, D, sh)[:, None])
        return np.clip(ndimage.map_coordinates(S[n], [p[:, 1], p[:, 0]], order=1, mode='nearest') / cam.s, -.06, .06)
    a = optimize.least_squares(r, [0, 0], loss='soft_l1', f_scale=.005, x_scale=.01); v = a.x * [s, 1] * 1000
    T.setdefault(f, []).append((n, int(np.argmax(TET @ (g @ N0))), *np.round(v).astype(int), round(1000 * float(np.sqrt(np.mean(r([0, 0]) ** 2)))), round(1000 * float(np.sqrt(np.mean(r(a.x) ** 2)))), round(w, 2)))
for f, l in T.items():
    a = np.array([t[2:6] for t in l]); print(f, 'mean slide', a[:, :2].mean(0).round(1), 'sd', a[:, :2].std(0).round(1), 'rms before/after', a[:, 2:].mean(0).round(1))
    for t in l: print('   ', *t)
