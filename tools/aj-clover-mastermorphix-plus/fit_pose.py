"""Fit pose (+radii, bulge) to a photo: vertex landmarks as a set + silhouette-free groove two-way chamfer."""
import sys, json, time
import numpy as np, cv2
from scipy.optimize import differential_evolution
sys.path.insert(0, 'tools/aj-clover-mastermorphix-plus')
from body import *

S = 0.5
SS = 0.25
img0 = cv2.imread(sys.argv[1]); img = cv2.resize(img0, None, fx=S, fy=S, interpolation=cv2.INTER_AREA)
H, W = img.shape[:2]; cx, cy = W / 2, H / 2
bgr_max = img.max(axis=2); black = (bgr_max < 85).astype(np.uint8)
black = cv2.morphologyEx(black, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
D = np.minimum(cv2.distanceTransform(black, cv2.DIST_L2, 5), 7).astype(np.float32); Dm = cv2.GaussianBlur(D, (0, 0), 1.0)
ridge = (D >= cv2.dilate(D, np.ones((5, 5), np.uint8))) & (D > 2.0)
ry, rx = np.nonzero(ridge)
# silhouette (hull of the photo's puzzle pixels) at scale SS, and a ray-caster for the model body
_m = cv2.imread(sys.argv[8], 0) if len(sys.argv) > 8 else None
SM = cv2.resize(_m, None, fx=SS, fy=SS, interpolation=cv2.INTER_AREA) > 127 if _m is not None else None
SH, SW = SM.shape if SM is not None else (1, 1)
_yy, _xx = np.mgrid[0:SH, 0:SW]
def sil_iou(rv, tv, f_full, b):
    fs_ = f_full * SS; cx_, cy_ = SW / 2, SH / 2
    R, _ = cv2.Rodrigues(rv)
    d = np.stack([(_xx - cx_) / fs_, (_yy - cy_) / fs_, np.ones_like(_xx, float)], -1)
    d /= np.linalg.norm(d, axis=-1, keepdims=True)
    o = -R.T @ tv; d = d @ R
    t0 = np.full((SH, SW), -1e9); t1 = np.full((SH, SW), 1e9)
    for c, Rd in balls(b):
        oc = o - c; B = d @ oc; C = oc @ oc - Rd * Rd; disc = B * B - C; ok = disc > 0
        sq = np.sqrt(np.where(ok, disc, 0))
        t0 = np.maximum(t0, np.where(ok, -B - sq, 1e9)); t1 = np.minimum(t1, np.where(ok, -B + sq, -1e9))
    m = t1 > t0
    return (m & SM).sum() / max(1, (m | SM).sum())
LM = np.array(json.loads(sys.argv[2]), float) * S   # 4 landmarks: nearest vertex + 3 silhouette corners (any order of the 3)
sil = np.load(sys.argv[6])  # silhouette fit for f, tz, b initial
F0, TZ0, B0 = sil[6] * S / 0.4 * 0 + sil[6] * (S / 0.4), sil[5], sil[7]
# silhouette fit used scale 0.4 (f in those px); convert to S px
F0 = sil[6] * S / 0.4

def landmark_cost(uv):
    # nearest vertex must hit LM[0]; the other three project to LM[1:] in any order
    c0 = min(np.linalg.norm(uv - LM[0], axis=1))
    best = 1e9
    return c0

def cost(p):
    rv, tv, f, rs, rb, b = p[:3], p[3:6], p[6], p[7], p[8], p[9]
    R, _ = cv2.Rodrigues(rv)
    cam_o = -R.T @ tv
    uvv, Xc = project(TVERTS, rv, tv, f, cx, cy)
    # landmarks as sets
    near = int(np.argmin(Xc[:, 2]))
    from itertools import permutations
    others = [i for i in range(4) if i != near]
    lmc = np.linalg.norm(uvv[near] - LM[0])
    lmc += min(sum(np.linalg.norm(uvv[others[i]] - LM[1 + perm[i]]) for i in range(3)) for perm in permutations(range(3)))
    lmc = lmc / 4 / (0.12 * W)
    pts, fid = groove_points([rs, rb], b, 200)
    if len(pts) < 100: return 9
    vis = visible(pts, fid, cam_o, b)
    pts = pts[vis]
    if len(pts) < 100: return 9
    uv, Xc = project(pts, rv, tv, f, cx, cy)
    x = np.clip(uv[:, 0], 0, W - 1.001).astype(np.float32); y = np.clip(uv[:, 1], 0, H - 1.001).astype(np.float32)
    d = cv2.remap(Dm, x, y, cv2.INTER_LINEAR).ravel()
    fwd = np.mean(1.0 - np.minimum(d, 5.0) / 5.0)
    ras = np.full((H, W), 255, np.uint8)
    ii = np.round(uv).astype(int); ok = (ii[:, 0] >= 0) & (ii[:, 0] < W) & (ii[:, 1] >= 0) & (ii[:, 1] < H)
    ras[ii[ok, 1], ii[ok, 0]] = 0
    dt = cv2.distanceTransform(ras, cv2.DIST_L2, 3)
    hull = cv2.convexHull(uv.astype(np.float32)).astype(np.int32)
    m = np.zeros((H, W), np.uint8); cv2.fillConvexPoly(m, hull, 1)
    sel = m[ry, rx] > 0
    if sel.sum() < 50: return 9
    bwd = np.mean(np.minimum(dt[ry[sel], rx[sel]], 12.0) / 12.0)
    sil = 1.0 - sil_iou(rv, tv, f / S, b) if SM is not None else 0.0
    return float(2 * lmc + fwd + bwd + 3 * sil)

if __name__ == '__main__':
    x0 = np.load(sys.argv[7])
    bounds = [(x0[i] - 0.35, x0[i] + 0.35) for i in range(3)] + [(x0[3] - 0.5, x0[3] + 0.5), (x0[4] - 0.5, x0[4] + 0.5), (x0[5] - 2.0, x0[5] + 2.0),
              (1100 * S / 0.5, 2400 * S / 0.5), (0.6, 1.0), (1.0, 1.3), (0.2, 0.56)]
    import os
    if os.environ.get('FIXRS'):
        rs_, rb_ = float(os.environ['FIXRS']), float(os.environ['FIXRB'])
        bounds[7] = (rs_ - 1e-4, rs_ + 1e-4); bounds[8] = (rb_ - 1e-4, rb_ + 1e-4)
        x0 = x0.copy(); x0[7], x0[8] = rs_, rb_
    t0 = time.time()
    res = differential_evolution(cost, bounds, popsize=20, maxiter=int(sys.argv[3]), seed=int(sys.argv[4]), tol=1e-8, mutation=(0.4, 0.9), recombination=0.85, polish=False, updating='immediate', x0=x0)
    print('cost', res.fun, round(time.time() - t0), 's'); print(np.round(res.x, 4).tolist())
    np.save(sys.argv[5], res.x)
