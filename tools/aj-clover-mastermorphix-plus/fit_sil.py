"""Fit camera + dome bulge to the photo silhouette (convex body = intersection of 4 balls)."""
import sys, time, json
import numpy as np, cv2
from scipy.optimize import differential_evolution
sys.path.insert(0, 'tools/aj-clover-mastermorphix-plus')

S = 0.4
img0 = cv2.imread(sys.argv[1]); img = cv2.resize(img0, None, fx=S, fy=S, interpolation=cv2.INTER_AREA)
H, W = img.shape[:2]; cx, cy = W / 2, H / 2
hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
sat = hsv[..., 1].astype(float) / 255; val = hsv[..., 2].astype(float) / 255
fg = ((sat > 0.62) | (val < 0.28)).astype(np.uint8)
fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(fg)
big = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]); fg = (lab == big)
cnts, _ = cv2.findContours(fg.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
hull = cv2.convexHull(max(cnts, key=cv2.contourArea))
mask = np.zeros((H, W), np.uint8); cv2.fillConvexPoly(mask, hull, 1); mask = mask.astype(bool)
cv2.imwrite(sys.argv[2], cv2.resize((mask * 255).astype(np.uint8), None, fx=1 / S, fy=1 / S))

FACES = np.array([[1, 1, -1], [1, -1, 1], [-1, 1, 1], [-1, -1, -1.0]]) / np.sqrt(3)
rin = 2 * np.sqrt(2) / np.sqrt(3) * 1.0  # circumradius of a face = edge/sqrt3 = 2.828/1.732 = 1.633

def balls(b, R_extra=None):
    Rd = (1.633 ** 2 + b ** 2) / (2 * b)
    return [(n * (1 / np.sqrt(3)) + (b - Rd) * n, Rd) for n in FACES]

yy, xx = np.mgrid[0:H, 0:W]
rays_cam = np.stack([(xx - cx), (yy - cy), np.zeros_like(xx, float)], -1)

def render(p):
    rv, tv, f, b = p[:3], p[3:6], p[6], p[7]
    R, _ = cv2.Rodrigues(rv)
    d_cam = np.stack([(xx - cx) / f, (yy - cy) / f, np.ones_like(xx, float)], -1)
    d_cam /= np.linalg.norm(d_cam, axis=-1, keepdims=True)
    # camera centre in puzzle coords: X_c = R X + t  ->  X = R^T (X_c - t); origin of rays at X_c = 0
    o = -R.T @ tv
    d = d_cam @ R   # R^T d_cam for each ray (row vectors)
    t0 = np.full((H, W), -1e9); t1 = np.full((H, W), 1e9)
    for c, Rd in balls(b):
        oc = o - c
        B = d @ oc; Cc = oc @ oc - Rd * Rd
        disc = B * B - Cc
        ok = disc > 0
        sq = np.sqrt(np.where(ok, disc, 0))
        t0 = np.maximum(t0, np.where(ok, -B - sq, 1e9)); t1 = np.minimum(t1, np.where(ok, -B + sq, -1e9))
    return t1 > t0

def cost(p):
    if p[5] < 3.0: return 9
    m = render(p)
    inter = (m & mask).sum(); union = (m | mask).sum()
    return 1 - inter / union

if __name__ == '__main__':
    # camera sits above/in front: tvec z = distance. search rotation freely (axis-angle), distance 4..14 units
    bounds = [(-3.2, 3.2)] * 3 + [(-0.8, 0.8), (-0.8, 0.8), (4, 16), (300, 1500), (0.05, 0.6)]
    t0 = time.time()
    res = differential_evolution(cost, bounds, popsize=18, maxiter=int(sys.argv[3]), seed=int(sys.argv[4]), tol=1e-7, polish=False, updating='immediate')
    print('IoU', 1 - res.fun, round(time.time() - t0), 's'); print(np.round(res.x, 4).tolist())
    np.save(sys.argv[5], res.x)
    m = render(res.x)
    vis = img.copy(); cs, _ = cv2.findContours(m.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(vis, cs, -1, (0, 0, 255), 1); cv2.drawContours(vis, [hull], -1, (255, 255, 0), 1)
    cv2.imwrite(sys.argv[5].replace('.npy', '.png'), cv2.resize(vis, None, fx=1 / S * 0.6, fy=1 / S * 0.6))
