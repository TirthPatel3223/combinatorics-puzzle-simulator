"""Black borders: how far out the stickers reach on a face, and the lines of the Orbit cube."""
import sys, numpy as np
from faces import *
for key, sym in [a.split(':') for a in sys.argv[1:]]:
    X, Y = grid()
    for f in FACES[key]:
        if f['id'] == 'shop4side': continue
        c, m, s = load(f, sym); g = [(o(m), o(s)) for o in SYM[sym]]; W = sum(b for _, b in g) + 1e-6; M = sum(a * b for a, b in g) / W
        xs = X[0]
        row = lambda y: M[np.argmin(abs(Y[:, 0] - y))]
        def runs(r):
            b = np.diff((r > .5).astype(int)); return [round(float(xs[i]), 3) for i in np.where(b)[0]]
        for y in (0, .2, .7, .85): print(key, f['id'], y, runs(row(y)))
        if key in ('orbit', 'city'):
            # along the diagonal, in units of the face
            d = np.array([M[np.argmin(abs(Y[:, 0] - t)), np.argmin(abs(xs - t))] for t in xs]); print('diag', [round(float(xs[i]), 3) for i in np.where(np.diff((d > .5).astype(int)))[0]])
