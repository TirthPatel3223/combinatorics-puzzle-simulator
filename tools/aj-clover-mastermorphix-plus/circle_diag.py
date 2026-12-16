"""For each cut sphere x radius: fraction of its visible arcs on the body surface that lie on dark groove pixels."""
import sys
import numpy as np, cv2
sys.path.insert(0, 'tools/aj-clover-mastermorphix-plus')
from body import *
img = cv2.imread(sys.argv[1]); H, W = img.shape[:2]
p = np.load(sys.argv[2]); S = 0.5
rv, tv, f, rs, rb, b = p[:3], p[3:6], p[6] / S, p[7], p[8], p[9]
if len(sys.argv) > 4: rs, rb = float(sys.argv[3]), float(sys.argv[4])
black = (img.max(axis=2) < 85).astype(np.uint8)
# dark within ~4 px of the predicted point
black_d = cv2.dilate(black, np.ones((5, 5), np.uint8))
R, _ = cv2.Rodrigues(rv); cam = -R.T @ tv
bl = balls(b)
names = ['+x+y','+x-y','-x+y','-x-y','+x+z','+x-z','-x+z','-x-z','+y+z','+y-z','-y+z','-y-z']
print('sphere   r      visible  dark%  (per-circle)')
for ci, c in enumerate(CEN):
    for r, tag in ((rs, 's'), (rb, 'b')):
        pts_all = []
        for fi in range(4):
            res = sph_circle(c, r, bl[fi][0], bl[fi][1])
            if res is None: continue
            P = circ(*res, 800)
            ok = np.ones(len(P), bool)
            for gi, (c2, R2) in enumerate(bl):
                if gi != fi: ok &= np.linalg.norm(P - c2, axis=1) < R2 - 1e-7
            P = P[ok]
            if not len(P): continue
            vis = visible(P, np.full(len(P), fi), cam, b)
            # require reasonably frontal (normal.view > 0.35)
            nrm = (P - bl[fi][0]) / bl[fi][1]
            view = cam - P; view /= np.linalg.norm(view, axis=1, keepdims=True)
            vis &= (nrm * view).sum(1) > 0.35
            pts_all.append(P[vis])
        if not pts_all: print(f'{tuple(c)} {tag} {r:.3f}  none'); continue
        P = np.vstack(pts_all)
        if len(P) < 15: print(f'{tuple(c.astype(int))} {tag} {r:.3f}  few ({len(P)})'); continue
        uv, _ = project(P, rv, tv, f, W / 2, H / 2)
        x = np.clip(np.round(uv[:, 0]).astype(int), 0, W - 1); y = np.clip(np.round(uv[:, 1]).astype(int), 0, H - 1)
        dark = black_d[y, x].mean()
        print(f'{str(tuple(c.astype(int))):14s} {tag} {r:.3f}  {len(P):4d}   {dark*100:5.1f}')
