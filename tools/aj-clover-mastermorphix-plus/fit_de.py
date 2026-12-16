"""Global fit of camera + radii + face bulge to one face-on-ish photo (two-way chamfer)."""
import sys, json, time
import numpy as np, cv2
from scipy.optimize import differential_evolution, least_squares
sys.path.insert(0, 'tools/aj-clover-mastermorphix-plus')
from fitlib import *

S = 0.5
img0 = cv2.imread(sys.argv[1]); img = cv2.resize(img0, None, fx=S, fy=S, interpolation=cv2.INTER_AREA)
H, W = img.shape[:2]; cx, cy = W / 2, H / 2
D, black = groove_depth(img, cap=7)
Dm = cv2.GaussianBlur(D, (0, 0), 1.0)
ridge = (D >= cv2.dilate(D, np.ones((5, 5), np.uint8))) & (D > 2.0)
ry, rx = np.nonzero(ridge)
lm = np.array(json.loads(sys.argv[2]), float) * S
rv0, tv0 = None, None
def init(f):
    ok, rv, tv = cv2.solvePnP(VERTS, lm, np.array([[f, 0, cx], [0, f, cy], [0, 0, 1.0]]), None, flags=cv2.SOLVEPNP_SQPNP)
    return rv.ravel(), tv.ravel()
rv0, tv0 = init(1000)
BOUNDS = [(rv0[i] - 0.5, rv0[i] + 0.5) for i in range(3)] + [(tv0[0] - 1.5, tv0[0] + 1.5), (tv0[1] - 1.5, tv0[1] + 1.5), (tv0[2] * 0.5, tv0[2] * 1.6)] \
    + [(400, 2500), (0.55, 0.95), (0.92, 1.14), (0.0, 0.45)]

def hull_mask(rv, tv, f):
    uv, _ = project(VERTS, rv, tv, f, cx, cy)
    c = uv.mean(0); uv = c + (uv - c) * 1.12
    m = np.zeros((H, W), np.uint8); cv2.fillConvexPoly(m, uv.astype(np.int32), 1)
    return m

def cost(p, detail=False):
    rv, tv, f, rs, rb, bulge = p[:3], p[3:6], p[6], p[7], p[8], p[9]
    R, _ = cv2.Rodrigues(rv)
    if (R @ N0)[2] > -0.05: return 9.0
    uvv, _ = project(VERTS, rv, tv, f, cx, cy)
    prior = np.mean(np.linalg.norm(uvv - lm, axis=1)) / (0.15 * W)
    pts = groove_points(rs, rb, bulge, per_circle=240)
    if len(pts) < 50: return 9.0
    uv, Xc = project(pts, rv, tv, f, cx, cy)
    if (Xc[:, 2] < 0.1).any(): return 9.0
    x = np.clip(uv[:, 0], 0, W - 1.001).astype(np.float32); y = np.clip(uv[:, 1], 0, H - 1.001).astype(np.float32)
    d = cv2.remap(Dm, x, y, cv2.INTER_LINEAR).ravel()
    fwd = np.mean(1.0 - np.minimum(d, 5.0) / 5.0)
    ras = np.full((H, W), 255, np.uint8)
    ii = np.round(uv).astype(int); ok = (ii[:, 0] >= 0) & (ii[:, 0] < W) & (ii[:, 1] >= 0) & (ii[:, 1] < H)
    ras[ii[ok, 1], ii[ok, 0]] = 0
    dt = cv2.distanceTransform(ras, cv2.DIST_L2, 3)
    m = hull_mask(rv, tv, f)
    sel = m[ry, rx] > 0
    if sel.sum() < 20: return 9.0
    bwd = np.mean(np.minimum(dt[ry[sel], rx[sel]], 12.0) / 12.0)
    return float(fwd + bwd + prior)

if __name__ == '__main__':
    t0 = time.time()
    res = differential_evolution(cost, BOUNDS, popsize=14, maxiter=int(sys.argv[3]), tol=1e-6, seed=int(sys.argv[4]), mutation=(0.4, 0.9), recombination=0.8, polish=False, workers=1, updating='immediate')
    print('cost', res.fun, 'time', round(time.time() - t0), 's')
    print('x', np.round(res.x, 4).tolist())
    np.save(sys.argv[5], res.x)
    p = res.x
    uv, _ = project(groove_points(p[7], p[8], p[9], 900), p[:3], p[3:6], p[6], cx, cy)
    vis = img.copy()
    for xx, yy in uv.astype(int):
        if 0 <= xx < W and 0 <= yy < H: cv2.circle(vis, (xx, yy), 1, (0, 0, 255), -1)
    cv2.imwrite(sys.argv[5].replace('.npy', '.png'), cv2.resize(vis, None, fx=2, fy=2))
