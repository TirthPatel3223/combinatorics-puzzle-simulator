import sys
import numpy as np, cv2
sys.path.insert(0, 'tools/aj-clover-mastermorphix-plus')
from body import *
img = cv2.imread(sys.argv[1]); H, W = img.shape[:2]
p = np.load(sys.argv[2]); S = 0.5
rv, tv, f, b = p[:3], p[3:6], p[6] / S, p[9]
black = (img.max(axis=2) < 85).astype(np.uint8)
D = cv2.distanceTransform(1 - black, cv2.DIST_L2, 5)   # distance to nearest black pixel
D2 = cv2.distanceTransform(black, cv2.DIST_L2, 5)      # depth inside black
R, _ = cv2.Rodrigues(rv); cam = -R.T @ tv
bl = balls(b)
rows = []
for r in np.arange(0.40, 1.60, 0.02):
    pts = []
    for fi in range(4):
        for c in CEN:
            res = sph_circle(c, r, bl[fi][0], bl[fi][1])
            if res is None: continue
            P = circ(*res, 500)
            ok = np.ones(len(P), bool)
            for gi, (c2, R2) in enumerate(bl):
                if gi != fi: ok &= np.linalg.norm(P - c2, axis=1) < R2 - 1e-7
            P = P[ok]
            if not len(P): continue
            nrm = (P - bl[fi][0]) / bl[fi][1]; view = cam - P; view /= np.linalg.norm(view, axis=1, keepdims=True)
            P = P[(nrm * view).sum(1) > 0.45]
            if len(P): pts.append(P)
    if not pts: continue
    P = np.vstack(pts)
    uv, _ = project(P, rv, tv, f, W / 2, H / 2)
    x = np.clip(np.round(uv[:, 0]).astype(int), 0, W - 1); y = np.clip(np.round(uv[:, 1]).astype(int), 0, H - 1)
    near = (D[y, x] <= 2.0).mean(); deep = (D2[y, x] >= 4).mean()
    rows.append((r, len(P), near, deep))
for r, n, a, d in rows: print(f'{r:.2f} n={n:5d} near-black {a*100:5.1f}  deep-in-groove {d*100:5.1f}  ' + '#' * int(d * 60))
