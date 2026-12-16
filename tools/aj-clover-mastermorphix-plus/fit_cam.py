import sys, json
import numpy as np, cv2
from scipy.optimize import least_squares
sys.path.insert(0, 'tools/aj-clover-mastermorphix-plus')
from fitlib import *

img = cv2.imread(sys.argv[1]); H, W = img.shape[:2]
D, black = groove_depth(img)
Dm = cv2.GaussianBlur(D, (0, 0), 2.0)
cx, cy = W / 2, H / 2
# landmarks (screenshot px): face vertices A (top), BL, BR
lm = np.array(json.loads(sys.argv[2]), float)  # [[x,y]*3]

def initial(f):
    best = None
    ok, rv, tv = cv2.solvePnP(VERTS, lm, np.array([[f, 0, cx], [0, f, cy], [0, 0, 1.0]]), None, flags=cv2.SOLVEPNP_SQPNP)
    return rv.ravel(), tv.ravel()

def residual(p, rs, rb, bulge, pts):
    rv, tv, f = p[:3], p[3:6], p[6]
    uv, Xc = project(pts, rv, tv, f, cx, cy)
    n = pts - 0  # visibility: face normal toward camera
    R, _ = cv2.Rodrigues(rv); ncam = R @ N0
    if ncam[2] > 0: return np.full(len(pts), 3.0)
    x = np.clip(uv[:, 0], 0, W - 1.001); y = np.clip(uv[:, 1], 0, H - 1.001)
    d = cv2.remap(Dm, x.astype(np.float32), y.astype(np.float32), cv2.INTER_LINEAR)
    return 1.0 - d.ravel() / 10.0

if __name__ == '__main__':
    rs, rb, bulge = float(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5])
    pts = groove_points(rs, rb, bulge or None, per_circle=300)
    best = None
    for f in (1200, 2000, 3000):
        rv, tv = initial(f)
        p0 = np.r_[rv, tv, f]
        r = least_squares(residual, p0, args=(rs, rb, bulge, pts), loss='soft_l1', f_scale=0.3, x_scale=np.r_[np.ones(3) * .1, np.ones(3) * .3, 200])
        c = np.mean(r.fun)
        print('f0', f, 'cost', round(c, 4), 'f', round(r.x[6]))
        if best is None or c < best[0]: best = (c, r.x)
    np.save(sys.argv[6], best[1])
    uv, _ = project(groove_points(rs, rb, bulge or None, 800), best[1][:3], best[1][3:6], best[1][6], cx, cy)
    vis = img.copy()
    for x, y in uv.astype(int):
        if 0 <= x < W and 0 <= y < H: cv2.circle(vis, (x, y), 1, (0, 0, 255), -1)
    cv2.imwrite(sys.argv[6].replace('.npy', '.png'), vis)
    print('mean cost', best[0])
