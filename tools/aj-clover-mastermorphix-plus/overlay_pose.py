import sys
import numpy as np, cv2
sys.path.insert(0, 'tools/aj-clover-mastermorphix-plus')
from body import *
img0 = cv2.imread(sys.argv[1]); H0, W0 = img0.shape[:2]
p = np.load(sys.argv[2]); S = 0.5
rv, tv, f, rs, rb, b = p[:3], p[3:6], p[6] / S, p[7], p[8], p[9]
if len(sys.argv) > 4: rs, rb = float(sys.argv[4]), float(sys.argv[5])
if len(sys.argv) > 6: b = float(sys.argv[6])
R, _ = cv2.Rodrigues(rv); cam_o = -R.T @ tv
cx, cy = W0 / 2, H0 / 2
vis = img0.copy()
cols = [(0, 255, 0), (255, 128, 0), (0, 128, 255), (255, 0, 255)]
for rad, col_boost in ((rs, 1.0), (rb, 0.6)):
    pts, fid = groove_points([rad], b, 700)
    ok = visible(pts, fid, cam_o, b); pts, fid = pts[ok], fid[ok]
    uv, Xc = project(pts, rv, tv, f, cx, cy)
    for (x, y), fi in zip(uv.astype(int), fid):
        if 0 <= x < W0 and 0 <= y < H0: cv2.circle(vis, (x, y), 1, tuple(int(c * col_boost) for c in cols[fi]), -1)
uvv, _ = project(TVERTS, rv, tv, f, cx, cy)
for i, (x, y) in enumerate(uvv.astype(int)): cv2.putText(vis, f'V{i}', (x, y), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 0, 255), 2)
cv2.imwrite(sys.argv[3], vis)
print('vertices px', np.round(uvv).tolist())
