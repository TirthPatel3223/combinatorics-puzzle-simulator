"""How far the real stickers' sides are from the grooves' middles (cut side) and from the octahedron's edges (edge side), in
millimetres, with the cameras of fitgrooves.py: python tools/eto/borders.py"""
import json, numpy as np, cv2, collections
import fitpoints as F
from common import fit, layover as L
MM = 68 / 2 ** .5; G = json.load(open(f'{fit.WORK}/grooves.json')); S = F.model(.5); tot = collections.defaultdict(list)
def kind(q):
    n = len(q); a = fit.proto.area(q); return 'corner' if n == 4 else 'centre' if a > .15 else 'flat' if a > .05 else 'wing'
for k, g in G.items():
    p, img, mask = L.load(k); x = np.array([*g['half']['x'][:9], .5, .035, .02]); B = F.blobs(mask); pr = F.match(B, .5, .035, .02, x, minf=.55); rows = collections.defaultdict(list)
    M = cv2.Rodrigues(x[:3])[0]
    for b, i in pr:
        t, q, n = S[i]; c = q.mean(0); u = (q[1] - q[0]) / np.linalg.norm(q[1] - q[0]); w = np.cross(n, u)
        grid = np.array([c + s * u + v * w for s in (-.3, .3) for v in (-.3, .3)]); H, _ = cv2.findHomography(L.project(grid, x), np.array([[s, v] for s in (-.3, .3) for v in (-.3, .3)]))
        z = cv2.perspectiveTransform(B[b]['pts'][None].astype(float), H)[0]; f = np.stack([(q - c) @ u, (q - c) @ w], 1)
        for j in range(len(f)):
            a, d = f[j], f[(j + 1) % len(f)] - f[j]; l = np.linalg.norm(d); d = d / l; s = d[0] * (z[:, 1] - a[1]) - d[1] * (z[:, 0] - a[0]); s = s * np.sign(d[0] * -a[1] + d[1] * a[0]); Q = q[[j, (j + 1) % len(q)]]
            on = np.sort(np.abs(Q).min(1))[-1] < 1e-6 and np.any(np.abs(Q).max(0) < 1e-6)
            # the three points nearest to that side
            rows[(kind(q), 'edge' if on else 'cut')].append(np.sort(s)[:4].mean() * MM)
    for r, v in rows.items(): tot[r].append(np.median(v))
    print(k, len(pr), {f'{a} {b}': (round(float(np.median(v)), 2), len(v)) for (a, b), v in sorted(rows.items())})
print('median over photos', {f'{a} {b}': round(float(np.median(v)), 2) for (a, b), v in sorted(tot.items())})
