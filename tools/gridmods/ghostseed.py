"""Cameras and photos of the ghosts in solids and of the Dia-in-Dia Octahedron for layover.py.
  python tools/gridmods/ghostseed.py [kind ...]   kinds as in ghostfit.py, and dia; adds to photos.json and layover.json
The ghosts' cameras come out of ghostfit.py; the octahedron's from corners marked by eye."""
import json, os, sys
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rn
HERE = os.path.dirname(os.path.abspath(__file__)); V = 3 ** .5
IDS = {'hex3': 'manqube-3x3-hexagonal-ghost', 'bip3': 'manqube-3x3-hexagonal-bipyramid-ghost', 'bip4': 'manqube-4x4-hexagonal-bipyramid-ghost', 'oct3': 'manqube-3x3-octahedron-ghost',
       'oct4': 'manqube-4x4-octahedron-ghost', 'dod4': 'manqube-4x4-dodecahedron-ghost', 'ico4': 'manqube-4x4-icosahedron-ghost'}
AX = {'R': [1, 0, 0], 'L': [-1, 0, 0], 'U': [0, 1, 0], 'D': [0, -1, 0], 'F': [0, 0, 1], 'B': [0, 0, -1]}
at = lambda n: V * np.mean([AX[c] for c in n], 0)   # a tip, or the middle of an edge
# file, size, points; those marked + are on the layer that stands turned in the second photo.
DIA = {'dia-1': ('dia-1-red-yellow.png', (799, 903), {'R': (8, 312), 'D': (770, 316), 'F': (380, 870), 'B': (368, 40), 'DR': (388, 318), 'FR': (213, 610), 'DF': (570, 607), 'BR': (220, 152), 'DB': (533, 153)}),
       'dia-2': ('dia-2-top-turned.png', (901, 864), {'F': (110, 588), 'R': (783, 580), 'FR': (428, 580), 'UF': (277, 320), 'UR': (603, 308), 'DF': (333, 683), 'DR': (597, 683), '+U': (442, 53), '+UF': (393, 320), '+UL': (275, 268), '+UR': (651, 267)}),
       'dia-3': ('dia-3-purple-red.png', (832, 900), {'R': (38, 306), 'F': (790, 357), 'U': (376, 865), 'D': (435, 42), 'FR': (412, 335), 'UR': (222, 603), 'UF': (572, 632), 'DR': (268, 153), 'DF': (582, 175)})}
def camera(size, marks):
    S = max(size); names = list(marks); up = np.array([n[0] == '+' for n in names]); P = np.array([at(n.strip('+')) for n in names]); q = np.array([marks[n] for n in names], float)
    m = np.stack([q[:, 0] * 2 / S - size[0] / S, size[1] / S - q[:, 1] * 2 / S], 1); best = None; free = up.any()
    def res(c):   # what stands on the lower part goes round with it, as layover.py has it
        p = np.where(up[:, None], P, Rn.from_rotvec([0, c[7], 0]).apply(P)); p = Rn.from_rotvec(c[:3]).apply(p) + [c[3], c[4], -c[5]]; return np.r_[(p[:, :2] / np.maximum(.3, -p[:, 2:]) * np.exp(c[6]) - m).ravel(), .02 * (c[6] - 1.6), .3 * max(0, 2.5 - c[5]), 0 if free else c[7]]
    for r0 in Rn.create_group('O').as_rotvec():
        for t in ((-.7, .7) if free else (0,)):
            r = least_squares(res, np.r_[r0, 0, 0, 7., 1.6, t], max_nfev=400)
            if best is None or r.cost < best.cost: best = r
    return best.x, np.linalg.norm(res(best.x)[:-3].reshape(-1, 2), axis=1) * S / 2
if __name__ == '__main__':
    want = sys.argv[1:] or [*IDS, 'dia']; photos = json.load(open(HERE + '/photos.json')); use = json.load(open(HERE + '/layover.json'))
    for kind in want:
        if kind == 'dia':
            for k, (file, size, marks) in DIA.items():
                c, e = camera(size, marks); print(k, 'corners off by', e.round(1), 'px', f'turned {np.degrees(c[7]):.1f}'); photos[k] = ['ghosts21/photos/' + file, None]
                use[k] = {'puzzle': 'ji-dia-in-dia-octahedron', 'cam': c[:7].round(5).tolist(), 'free': True, **({'turned': [.433, round(float(np.degrees(c[7])), 2)]} if k == 'dia-2' else {})}
            continue
        d = json.load(open(next(p for p in (f'fit-out/ghosts21/{kind}.json', f'fit-out/ghosts21/{kind}-seed.json') if os.path.exists(p)))); import cv2
        for k, c in d['cams'].items():
            f = f'ghosts21/photos/{kind}-{k}.jpg'; h, w = cv2.imread('dev-assets/' + f).shape[:2]; name = f'{kind}-{k}'; photos[name] = [f, None]
            use[name] = {'puzzle': IDS[kind], 'cam': [round(float(x), 5) for x in [*c[:5], np.exp(c[5]), c[6] + np.log(2 * w / max(w, h))]]}
    open(HERE + '/photos.json', 'w').write(json.dumps(photos, indent=0) + '\n'); open(HERE + '/layover.json', 'w').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in use.items()) + '\n}\n')
