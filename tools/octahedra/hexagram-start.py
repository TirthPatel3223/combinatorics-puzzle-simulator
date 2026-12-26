"""Starting cameras for refit.py and layover.py from the octahedron's tips, picked by hand on each photo (in the
pixels of the photo as layover.load shows it, long side 900). Which tip is called what only has to be a
rotation of the puzzle: the masks carry no colours.
Usage: python tools/octahedra/hexagram-start.py   -> <OCTA_OUT>/e.json"""
import json, os
import sys
import numpy as np, cv2
from scipy.optimize import least_squares
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import layover as L

V = dict(U=(0, 1, 0), D=(0, -1, 0), F=(0, 0, 1), B=(0, 0, -1), R=(1, 0, 0), L=(-1, 0, 0))
TIPS = {
    'hx-shop': dict(U=(285, 743), F=(775, 70), R=(25, 50), L=(868, 625)),
    'hx-z02': dict(D=(360, 25), R=(14, 285), F=(712, 285), U=(362, 888)),
    'hx-z04': dict(U=(705, 752), F=(880, 38), R=(262, 258), B=(42, 582)),
    'hx-z06': dict(U=(188, 57), F=(255, 355), R=(835, 180), D=(680, 868), L=(40, 715)),
    'hx-z09': dict(U=(660, 75), F=(610, 395), R=(805, 715), D=(190, 855), L=(35, 185)),
}
def project(P, c):
    Q = P @ cv2.Rodrigues(c[:3])[0].T
    w = 1 / (1 - Q[:, 2] * c[6])
    return np.stack([c[3] + Q[:, 0] * c[5] * w, c[4] - Q[:, 1] * c[5] * w], 1)
out = {}
rng = np.random.default_rng(1)
for k, tips in TIPS.items():
    P = np.array([V[n] for n in tips], float)
    xy = np.array(list(tips.values()), float)
    best = None
    for _ in range(60):
        x0 = np.array([*rng.normal(0, 2, 3), 450, 420, 400, .2])
        # The distance is held near that of a product photo; four tips cannot settle it alone.
        r = least_squares(lambda c: np.r_[(project(P, c) - xy).ravel(), 150 * (c[6] - .2)], x0, x_scale=[1, 1, 1, 100, 100, 100, .1])
        if r.x[5] > 0 and (best is None or r.cost < best.cost): best = r
    # refit.py reads centre and scale in the pixels of the photo before it was brought to 900.
    photo, _, mask = L.load(k)
    cam = best.x.copy()
    cam[3:6] *= photo['native'] / max(mask.shape)
    out[k] = dict(cam=cam.tolist())
    print(k, 'tips off by %.1f px (rms)' % np.sqrt(((project(P, best.x) - xy) ** 2).sum(1).mean()), 'distance %.3f' % best.x[6])
work = os.environ.get('OCTA_OUT', 'fit-out/octahedra')
json.dump(out, open(f'{work}/e.json', 'w'))
