"""Refit with the design coincidences built in, and show that the alternatives score worse.

fit.py (all five geometry numbers free) lands on: a = 0.500, both circle families centred at
c ~ 1.12, the shallow circle through the grid crossing (a, a) and the deep one through the edge
midline point (0, a). With those coincidences the whole pattern has one free number besides a:

    rs = (c - a) * sqrt(2)          rd = hypot(c, c - a)

    python -I tools/grilles2/constrain.py          (after fit.py)
"""
import json
import os
import sys

import numpy as np
from scipy.optimize import minimize

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fit as F  # noqa: E402
import photos as P  # noqa: E402


def design(a, c):
    return np.array([a, (c - a) * np.sqrt(2), c, np.hypot(c, c - a), c])


def main():
    data = json.load(open(os.path.join(P.OUT, 'fit.json')))
    dark = {n: P.darkness(P.load(n), 0.8) for n in data['cameras']}
    cams = {n: np.array(c) for n, c in data['cameras'].items()}
    gap, rim = data['gap'], data['rim']

    def total(geo, g=gap, r=rim):
        pred = F.predicted(geo, g, r)
        return float(np.mean([np.mean(F.photo_score(dark[n], cams[n], pred)) for n in cams]))

    res = minimize(lambda d: -total(design(0.5 + d[0] * 0.02, 1.12 + d[1] * 0.03)), np.zeros(2),
                   method='Powell', options={'xtol': 1e-3, 'ftol': 1e-8})
    a, c = 0.5 + res.x[0] * 0.02, 1.12 + res.x[1] * 0.03
    print(f'constrained: a={a:.4f} c={c:.4f}  score {-res.fun:.4f}')

    free = np.array([data['a'], data['rs'], data['cs'], data['rd'], data['cd']])
    rows = [('all five free', free), ('constrained', design(a, c)), ('a=0.5, c=1.12', design(0.5, 1.12)),
            ('a=0.5, c=1.125 (9/8)', design(0.5, 1.125))]

    def refit_radii(label, a_, c_):
        """Best score with a and the centre pinned and the two radii free. Several starts: the score has
        local optima, and a single bad start makes an alternative look far worse than it is."""
        def geo_of(rs0, rd0, d):
            return np.array([a_, rs0 + d[0] * 0.02, c_, rd0 + d[1] * 0.02, c_])

        through = design(a_, c_)  # the radii that pass through the slab-line crossings
        best = None
        for rs0, rd0 in ((through[1], through[3]), (0.75, 1.12), (0.9, 1.2), (0.85, 1.3)):
            r = minimize(lambda d: -total(geo_of(rs0, rd0, d)), np.zeros(2), method='Powell',
                         options={'xtol': 1e-3, 'ftol': 1e-8})
            if best is None or -r.fun > best[0]:
                best = (-r.fun, geo_of(rs0, rd0, r.x))
        g = best[1]
        rows.append((f'{label}, best radii rs={g[1]:.3f} rd={g[3]:.3f}', g))

    refit_radii('centres on the corners (c=1)', a, 1.0)
    refit_radii('3x3 face cuts (a=1/3)', 1 / 3, c)
    rows.append(('previous attempt (a=1/3, radii 1.0 / 1.25 at corners)', np.array([1 / 3, 1.0, 1.0, 1.25, 1.0])))
    for label, geo in rows:
        print(f'{total(geo):.4f}  {label}')
    data.update(a_constrained=a, c_constrained=c)
    json.dump(data, open(os.path.join(P.OUT, 'fit.json'), 'w'), indent=1)


if __name__ == '__main__':
    main()
