"""First cameras of the 2x2s for layover.py, from the corners marked in two.py and here.  python tools/gridmods/two_seed.py
Writes photos.json (dev-assets/two11/photos) and layover.json. The LimCube ghosts lie any way round: the marked grooves tell which."""
import json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import ast
import numpy as np
from PIL import Image
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rn
from two import C, M, N, camera
from two_family import halves, miss
from two_joint import G, segs
D = 'dev-assets/two11'; BOX = ast.literal_eval(re.search(r'^B=(\{.*?\})$', open(f'{D}/zoom.py').read(), re.S | re.M).group(1))
def native(k):
    q = np.array(M[k]['c'], float); f, b = BOX[k]
    return (f, (q - 475) / 2.1 + [450, 300]) if 'at' in M[k] else (f, q * max(b[2] - b[0], b[3] - b[1]) / 950 + b[:2])
def look(az, el): a, e = np.radians(az), np.radians(el); return np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)])
def turn(z): x = np.cross((0, 1, 0), z); x /= np.linalg.norm(x); return Rn.from_matrix(np.stack([x, np.cross(z, x), z])).as_rotvec()
def solve(q, w, h):
    S = max(w, h); ok = ~np.isnan(q[:, 0]); m = np.stack([q[:, 0] * 2 / S - w / S, h / S - q[:, 1] * 2 / S], 1)[ok]; P = C[ok]; best = None
    def res(c): p = Rn.from_rotvec(c[:3]).apply(P) + [c[3], c[4], -c[5]]; z = np.minimum(p[:, 2], -.3); return np.r_[(p[:, :2] / -z[:, None] * np.exp(c[6]) - m).ravel(), .02 * (c[6] - 1.6), .3 * max(0, 2.5 - c[5])]
    for a in (25, 40, 55):
        r = least_squares(res, np.r_[turn(look(a, 25)), 0, 0, 7., 1.6], max_nfev=300)
        if best is None or r.cost < best.cost: best = r
    return best.x, np.linalg.norm(res(best.x)[:-2].reshape(-1, 2), axis=1).max() * 50
# Corners read off sheets of small copies: photo, scale, the copy's corner, the points.
at = lambda f, k, x0, y0, pts: (f, (np.array(pts, float) - [x0, y0]) / k)
YAW = lambda t: Rn.from_rotvec([0, np.radians(t), 0]).as_matrix().round()
I = np.eye(3); LIM = {'v1': (-22.5, 22.5), 'v2': (0, 0), 'new': (0, 22.5)}
VIEWS = {}
def add(id, n, src, g=None, lim=None, key=None, **more): VIEWS[f'{id}-{n}'] = (id, src, g, lim, key, more)
for n, k in enumerate(('m1', 'm2s', 'm2g')): add('qiyi-2x2-mirror-cube', n + 1, native(k), I)
for n, k in enumerate(('g1w', 'g1b')): add('fangshi-limcube-2x2-ghost-cube-v1', n + 1, native(k), lim='v1', key=k, mesh='bare')
for n, k in enumerate(('g2w', 'g2b')): add('fangshi-limcube-2x2-ghost-cube-v2', n + 1, native(k), lim='v2', key=k, mesh='bare')
for n, k in enumerate(('g3a', 'g3b', 'g3c', 'g3d', 'g3e', 'g3f')): add('limcube-2x2-ghost-cube', n + 1, native(k), lim='new', key=k)
add('lee-ghost-fisher-2x2', 1, native('gf'), I); add('lee-ghost-windmill-2x2', 1, native('gw'), I); add('lee-2x2-windmill-cube', 1, native('wi'), I)
add('lee-2x2-axis-cube-1', 4, at('axis-4', 400 / 1763, 1440, 0, [(1632, 12), (1465, 95), (1667, 160), (1810, 70), (1480, 292), (1667, 386), (1800, 285)]), I)
add('lee-2x2-axis-cube-1', 5, at('axis-5', 400 / 1696, 0, 400, [(172, 413), (25, 490), (235, 575), (370, 468), (42, 705), (232, 785), (360, 678)]), YAW(-90))
add('lee-2x2-axis-cube-1', 7, at('axis-7', 400 / 1704, 960, 400, [(1145, 413), (985, 492), (1165, 572), (1328, 472), (1000, 695), (1175, 785), (1318, 705)]), YAW(180))
add('lee-dual-fisher-2x2', 1, at('dual-1', .5, 900, 800, [(1150, 862), (1087, 880), (1238, 882), (1300, 868), (1092, 1040), (1242, 1057), (1300, 1022)]), I)
add('lee-2x2-fisher-cube-1', 1, at('fisher-1', .5625, 450, 800, [(540, 815), (467, 880), (595, 920), (650, 850), (482, 983), (588, 1013), (635, 945)]), I)
if __name__ == '__main__':
    want = sys.argv[1:]; P = json.load(open(HERE + '/photos.json')); U = json.load(open(HERE + '/layover.json'))
    for k, (id, (f, q), g, lim, key, more) in VIEWS.items():
        if want and not any(w in k for w in want): continue
        W, H = Image.open(f'{D}/photos/{f}.png').size; lo, hi = np.nanmin(q, 0), np.nanmax(q, 0); m = .05 * (hi - lo).max(); b = [int(max(0, lo[0] - m)), int(max(0, lo[1] - m)), int(min(W, hi[0] + m)), int(min(H, hi[1] + m))]
        c, e = solve(q - b[:2], b[2] - b[0], b[3] - b[1]); note = ''
        if g is None:
            cam = camera(M[key]['c'])[0]; model = halves(np.radians(65.2), np.array([-.15, .15, 0]), *np.radians(LIM[lim])); s = [np.sqrt((np.minimum(np.abs(miss(model, segs(key, cam, h))), .2) ** 2).mean()) for h in G]; g = G[int(np.argmin(s))]; note = np.round(sorted(s)[:3], 3)
        c[:3] = Rn.from_matrix(Rn.from_rotvec(c[:3]).as_matrix() @ g.T).as_rotvec(); P[k] = [f'two11/photos/{f}.png', b]; U[k] = {'puzzle': id, 'cam': [round(float(x), 5) for x in c], **more}
        if key in ('g1w', 'g2w'): U[k]['outline'] = np.round(q[[0, 1, 4, 5, 6, 3]] - b[:2], 1).tolist()   # white on white: silhouette.py takes the marked corners
        print(k, 'off by', round(e, 1), '%', note)
    if not want or 'calvins-ghost-heart-2x2-1' in want:   # heart.py finds the camera together with the outline; the lens looks at the photo's middle
        from heart import fit
        _, x, _ = fit(1800); r = 210; mid = Rn.from_rotvec(x[:3]).apply([0, -.02, 0]); k = 'calvins-ghost-heart-2x2-1'; P[k] = ['two11/photos/heart-1.png', [450 - r, 300 - r, 450 + r, 300 + r]]; U[k] = {'puzzle': k[:-2], 'cam': [round(float(v), 5) for v in (*x[:3], x[3] + mid[0], x[4] + mid[1], x[5] - mid[2], np.log(1800 / r))]}; print(k)
    json.dump(P, open(HERE + '/photos.json', 'w'), indent=0); open(HERE + '/layover.json', 'w').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in U.items()) + '\n}\n')
