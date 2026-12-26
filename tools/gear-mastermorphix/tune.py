"""Stage 4: move the tip and gear sketches as little as possible until the train turns freely -> model.json"""
import json, sys, os
import numpy as np
from scipy import optimize
from shapely import affinity
from shapely.geometry import Polygon
sys.path.insert(0, os.path.dirname(__file__))
from geom import *
from photos import OUT
import clearance as c
# usage: tune.py [sketch.json]   (model.json: go on from the last result)
q = json.load(open(f"{OUT}/{sys.argv[1] if len(sys.argv) > 1 else 'sketch.json'}")); K = q['shapes']; b = {**c.BODY, 'dir': -1}
# roundings that fit their teeth
K['gear']['tr'], K['plate']['tr'], K['plate']['ty'], K['tip']['b1'] = .038, .028, .366, 0
K['plate'].update(sb=max(K['plate']['sb'], .008), dr=min(K['plate']['dr'], .024), er=min(K['plate']['er'], .024))
K['tip'].update(tx=min(K['tip']['tx'], .05), tr=.036, ty=min(K['tip']['ty'], .373))
WANT = .35
var = [('tip', k) for k in K['tip'] if k not in ('b1', 'b2', 'fx', 'fy', 'fr', 'tr', 'br', 'cr', 'dr', 'er')] + [('gear', k) for k in ('tipR', 'tipA', 'rootR', 'rootA')] + [('b', 'notch')]
x0 = np.array([b[k] if f == 'b' else K[f][k] for f, k in var])
E = EDGE; flat = lambda D: Polygon((D @ E.T)[:, :2] / (D @ E.T)[:, 2:]).buffer(0)
TS = np.linspace(0, 1, 361)


def setv(x):
    k = json.loads(json.dumps(K)); bb = dict(b)
    for (f, a), v in zip(var, x): (bb if f == 'b' else k[f])[a] = float(v)
    return k, bb


def res(x):
    k, bb = setv(x)
    try: B = c.bodies(k, bb)
    except Exception: return np.full(len(TS) + len(x), 1.)
    g0 = flat(B['gear']); r = []
    tips = [B['tip'] @ m.T for m in G if (m @ [1, 1, 1])[0] > 0 and np.allclose(m @ [1, 1, 1], [1, 1, 1])][:1] + [B['tip'] @ m.T for m in G if np.allclose(m @ [1, 1, 1], [1, -1, -1])][:1]
    for t in TS:
        A = c.rx(2 * np.pi * t); g = affinity.rotate(g0, -1200 * t, origin=(0, 0)); d = 1.
        for D in tips:
            Q = D @ A.T
            if (Q @ E[2]).min() > .3: d = min(d, c.gap(g, flat(Q)))
        r.append(max(0, WANT / c.MM - d) * 20)
    return np.r_[r, (x - x0) / .012 * .12]


s = optimize.least_squares(res, x0, diff_step=.01, x_scale=.01, max_nfev=25)
k, bb = setv(s.x)
print({f'{f}.{a}': (round(float(o), 4), round(float(v), 4)) for (f, a), o, v in zip(var, x0, s.x)})
for n, (g, t) in sorted(c.sweep(k, bb, 721).items(), key=lambda z: z[1][0]): print(f'  {n:22s} {g * c.MM:7.2f} mm at {t:.1f} deg')
q['shapes'], q['body'] = k, bb
json.dump(q, open(f'{OUT}/model.json', 'w'), indent=1)
