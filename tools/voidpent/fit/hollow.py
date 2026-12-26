"""Draw the hollow of the model (mouth of every hole, the corner creases of its walls and the lip where the
walls reach the ball) over the white-body photo, which shows the walls plainly.

  python tools/voidpent/fit/hollow.py      -> fit-out/voidpent/hollow-cubicle-white.png

The numbers are those of src/voidpent/config.ts SHAPE.
"""
import json, sys, os
import numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from camera import N, V, project, eye

HOLE, SLOPE, CAVITY = 0.338, 0.53, 0.8
OUT = 'fit-out/voidpent'
c = json.load(open(f'{OUT}/cameras.json'))['cubicle-white']
cam = np.array(c['cam'])
im = cv2.resize(cv2.imread(c['file']), None, fx=4, fy=4, interpolation=cv2.INTER_CUBIC)

def line(points, colour):
    q = project(points, cam, c['w'], c['h']) * 4
    cv2.polylines(im, [np.round(q).astype(np.int32)], False, colour, 1, cv2.LINE_AA)

for f in range(12):
    n = N[f]
    if n @ (eye(cam) - n) < 0: continue
    vs = V[np.abs(V @ n - 1) < 1e-6]
    u = vs[0] - n; u /= np.linalg.norm(u); w = np.cross(n, u)
    vs = vs[np.argsort(np.arctan2((vs - n) @ w, (vs - n) @ u))]
    mids = [(vs[i] + vs[(i + 1) % 5]) / 2 for i in range(5)]
    d = [(m - n) / np.linalg.norm(m - n) for m in mids]      # towards the face's edges
    def corner(i, z): return n * (1 - z) + d[i] * (HOLE - SLOPE * z) / np.cos(np.pi / 5)
    def lip(p0, p1):
        """Along a wall from corner direction to corner direction: where it meets the ball."""
        out = []
        for t in np.linspace(0, 1, 40):
            lo, hi = 0.0, 0.5
            for _ in range(30):
                z = (lo + hi) / 2
                x = corner(p0, z) * (1 - t) + corner(p1, z) * t
                lo, hi = (z, hi) if np.linalg.norm(x) > CAVITY else (lo, z)
            out.append(corner(p0, lo) * (1 - t) + corner(p1, lo) * t)
        return np.array(out)
    for i in range(5):
        j = (i + 1) % 5
        line(np.array([corner(i, 0), corner(j, 0)]), (0, 0, 255))
        edge = lip(i, j)
        line(edge, (255, 0, 0))
        line(np.array([corner(i, 0), edge[0]]), (0, 160, 0))

xs = project(V, cam, c['w'], c['h']) * 4
x0, y0 = xs.min(0).astype(int) - 20; x1, y1 = xs.max(0).astype(int) + 20
cv2.imwrite(f'{OUT}/hollow-cubicle-white.png', im[y0:y1, x0:x1])
