"""Best border per size of sticker on Gem VI, camera fixed: python tools/gem/borders.py [gem]"""
import sys, os, json
import numpy as np
sys.argv, a = sys.argv[:1], sys.argv[1:]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cv2, fit, layover as L, refit
g = int(a[0]) if a else 6; lay = json.load(open('fit-out/gem/layover/layover.json')); U = {6: 78 / 2.648}[g]
def poly(q): q = np.array(q); return np.linalg.norm(sum(np.cross(q[i] - q[0], q[i + 1] - q[0]) for i in range(1, len(q) - 1))) / 2 * U * U, sum(np.linalg.norm(q[i] - q[i - 1]) for i in range(len(q))) * U
tot = {}
for k in [k for k in L.USE if L.PHOTOS[k]['gem'] == g]:
    p, img, mask = L.load(k); x = lay[k]['right']['x']; m = refit.Poly(g, {}, .01, 0); f = L.facing(m, x); fam = [(len(np.unique(np.abs(m.n[t]).round(3))) , round(poly(q)[0], 0), t) for t, q in m.polys]; names = sorted({a[:2] for a in fam})
    # Every pixel belongs to the cell of its own face.
    cell = np.zeros(mask.shape, np.uint16)
    for i, (t, q) in enumerate(m.polys):
        if f[t] > .5: L.fill(cell, L.project(q, x), i + 1)
    for n in names:
        idx = [i for i, a in enumerate(fam) if a[:2] == n and f[a[2]] > .5]; z = np.isin(cell, np.array(idx) + 1); A = (mask == 2) & z
        for b in np.arange(.4, 1.81, .1):
            for r in (.2, .5, .8, 1.1):
                B = np.zeros(mask.shape, np.uint8)
                for i in idx:
                    t, q = m.polys[i]; s = fit.inset(q, (b + .15 + r) / U)
                    if s is None: break
                    u = np.cross(m.n[t], [.3, .5, .81]); u /= np.linalg.norm(u); w = np.cross(m.n[t], u); c = (np.stack([s @ u, s @ w], 1)[:, None] + r / U * refit.RING[None]).reshape(-1, 2).astype(np.float32); h = cv2.convexHull(c)[:, 0]
                    L.fill(B, L.project(h[:, :1] * u + h[:, 1:] * w + m.n[t] * m.d[t], x), 1)
                else: tot.setdefault(n, {}).setdefault((round(b, 1), r), []).append((2 * np.count_nonzero(A & (B > 0)), np.count_nonzero(A) + np.count_nonzero(B)))
    for n in names: print(k, n, 'per', len([1 for a in fam if a[:2] == n]), 'area/perimeter mm', sorted({tuple(np.round(poly(m.polys[i][1]), 1)) for i, a in enumerate(fam) if a[:2] == n})[:2])
for n, d in tot.items():
    e = sorted(((sum(v[0] for v in l) / sum(v[1] for v in l), k) for k, l in d.items()), reverse=True); print(n, [(round(s, 3), k) for s, k in e[:4]])
