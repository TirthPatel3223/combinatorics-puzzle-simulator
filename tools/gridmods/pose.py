"""Finds the first camera of a photo from marked points.  python tools/gridmods/pose.py < marks.json
marks.json: {key: {"puzzle": id, "tile": side of the picture the marks were read from, "marks": [[x, y, [X, Y, Z]], ...], ...}}
Points are in units of the puzzle from its own middle, as the app holds it; what else is given goes to layover.json."""
import sys, json, os, numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rn
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from views import raw
f = HERE + '/layover.json'; U = json.load(open(f))
for key, d in json.load(sys.stdin).items():
    im, _ = raw(d.get('photo', key)); h, w = im.shape[:2]; S = max(h, w); k = S / d.get('tile', S); q = np.array([m[:2] for m in d['marks']], float) * k; P = np.array([m[2] for m in d['marks']], float); m = np.stack([q[:, 0] * 2 / S - w / S, h / S - q[:, 1] * 2 / S], 1); best = None
    def res(c):
        p = Rn.from_rotvec(c[:3]).apply(P) + [c[3], c[4], -c[5]]; z = np.minimum(p[:, 2], -.3); return np.r_[(p[:, :2] / -z[:, None] * np.exp(c[6]) - m).ravel(), .02 * (c[6] - 1.8), .3 * np.maximum(0, 2.5 - c[5])]
    for i in range(60):
        r = least_squares(res, np.r_[Rn.random(random_state=i).as_rotvec(), 0, 0, 9., 1.9], max_nfev=200)
        if best is None or r.cost < best.cost: best = r
    e = np.linalg.norm(res(best.x)[:2 * len(P)].reshape(-1, 2), axis=1) * S / 2; print(key, 'off by', np.round(e / S * 100, 1), '% of the picture; distance', round(best.x[5], 1)); U[key] = {**{a: b for a, b in U.get(key, {}).items() if a not in ('starts',)}, **{a: b for a, b in d.items() if a not in ('marks', 'tile')}, 'cam': [round(float(x), 5) for x in best.x]}
open(f, 'w').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in U.items()) + '\n}\n')
