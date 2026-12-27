"""Finds the camera of a photo that shows three faces, from the stickers of the final meshes, and draws the whole model over it.
python pose3d.py <photo key> [height ...]: with heights, scores where the raised ends (posts, towers) would be seen."""
import json, os, sys, cv2, numpy as np
from scipy.optimize import minimize
from faces import ROOT, A, hue, white
OUT = os.path.join(ROOT, 'fit-out', 'gearworks'); P = 'photos/'
NEAR = [(1, 1, 1), (1, -1, 1), (-1, 1, 1), (-1, -1, 1), (1, 1, -1), (1, -1, -1), (-1, 1, -1)]
LEFT = [(-1, 1, 1), (-1, -1, 1), (-1, 1, -1), (-1, -1, -1), (1, 1, 1), (1, -1, 1), (1, 1, -1)]
col = lambda h, s, v: ((s > 95) & (v > 90)) | ((v > 175) & (s < 60))
PH = {
 'timur': ('timur-gear-cube-extreme', P + 'timur-gear-cube-extreme-1.jpg', NEAR, [(657, 262), (655, 468), (500, 215), (505, 385), (820, 205), (805, 378), (655, 150)], 1),
 'city3': ('sam-gear-orbit-city-cube', P + 'sam-gear-orbit-city-cube-1-2-turn-3.jpg', NEAR, [(295, 185), (295, 410), (72, 160), (95, 365), (378, 110), (373, 325), (165, 82)], 1.211),
 'city5': ('sam-gear-orbit-city-cube', P + 'sam-gear-orbit-city-cube-1-2-turn-5.jpg', LEFT, [(265, 190), (258, 400), (80, 100), (95, 300), (428, 95), (420, 285), (235, 45)], 1.211),
}
def proj(p, x, c):
    R = cv2.Rodrigues(x[:3])[0]; q = p @ R.T + x[3:6]; return np.stack([q[:, 0] / q[:, 2] * x[6] * 1000 + c[0], q[:, 1] / q[:, 2] * x[6] * 1000 + c[1]], 1), q
class Photo:
    def __init__(s, key):
        id, f, obj, img, k = PH[key]; s.key = key; s.im = cv2.imread(os.path.join(A, f)); s.id = id; s.mesh = json.load(open(os.path.join(OUT, f'mesh-{id}.json')))
        s.K = 3; img = np.float64(img) / k; x0, y0 = np.maximum(img.min(0) - 70, 0).astype(int); x1, y1 = (img.max(0) + 70).astype(int); s.crop = cv2.resize(s.im[y0:y1, x0:x1], None, fx=s.K, fy=s.K, interpolation=2); img = (img - (x0, y0)) * s.K
        h, sa, v = [c.astype(int) for c in cv2.split(cv2.cvtColor(s.crop, cv2.COLOR_BGR2HSV))]; s.m = cv2.morphologyEx(np.uint8(col(h, sa, v)), cv2.MORPH_OPEN, np.ones((3, 3))).astype(np.float32); s.c = np.float64((s.crop.shape[1] / 2, s.crop.shape[0] / 2))
        obj = np.float64(obj); best = None
        for f0 in (1500, 2500, 4000, 7000):
            cam = np.float64([[f0, 0, s.c[0]], [0, f0, s.c[1]], [0, 0, 1]]); ok, r, t = cv2.solvePnP(obj, img, cam, None, flags=cv2.SOLVEPNP_EPNP); r, t = cv2.solvePnPRefineLM(obj, img, cam, None, r, t); e = np.abs(cv2.projectPoints(obj, r, t, cam, None)[0][:, 0] - img).mean()
            if best is None or e < best[0]: best = (e, np.r_[r[:, 0], t[:, 0], f0 / 1000])
        s.x = best[1]; s.e0 = best[0]; s.hull(obj)
        s.S = []
        for b in s.mesh:
            for q in b['s']:
                p = np.float64(q['p']).reshape(-1, 3); t = np.reshape(q['t'], (-1, 3)); ax = int(np.argmin(np.ptp(p, axis=0))); n = np.zeros(3); n[ax] = np.sign(p[:, ax].mean()); s.S.append((p, t, n, abs(p[:, ax].mean()) > 1.02))
    def hull(s, obj): s.box = np.float64([(a, b, c) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)])
    def stickers(s, x, high=False, shift=0.):
        M = np.zeros(s.m.shape, np.uint8); R = cv2.Rodrigues(x[:3])[0]
        for p, t, n, up in s.S:
            if up != high: continue
            q = p + (n * shift if s.id.startswith('sam') else np.sign(p.mean(0)) * shift); u, w = proj(q, x, s.c)
            if (R @ n) @ w.mean(0) > 0: continue
            for f in t: cv2.fillConvexPoly(M, np.int32(np.round(u[f] * 8)), 1, shift=3)
        return M
    def cube(s, x):
        M = np.zeros(s.m.shape, np.uint8); u, _ = proj(s.box, x, s.c); cv2.fillConvexPoly(M, cv2.convexHull(np.int32(u)), 1); return M
    def score(s, x, soft=0):
        M = s.stickers(x).astype(np.float32); W = cv2.erode(s.cube(x), np.ones((9, 9))) if not soft else 1; m = s.m * W
        if soft: M = cv2.GaussianBlur(M, (0, 0), soft); m = cv2.GaussianBlur(s.m * s.cube(x), (0, 0), soft); return -2 * (M * m).sum() / ((M * M).sum() + (m * m).sum())
        return 2 * (M * m).sum() / (M.sum() + m.sum())
    def fit(s):
        k = np.r_[[.03] * 3, [.05] * 2, .3, .15]; x = s.x
        for soft, it in ((8, 3), (3, 3)): x = x + k * minimize(lambda d: s.score(x + d * k, soft), np.zeros(7), method='Powell', options=dict(maxiter=it, xtol=.02, ftol=1e-4)).x
        s.x = x; return s.score(x)
if __name__ == '__main__':
    key = sys.argv[1]; ph = Photo(key); a = ph.score(ph.x); b = ph.fit(); print(key, 'corners off by', round(ph.e0 / 3, 2), 'px; Dice of three faces', round(a, 3), '->', round(b, 3), flush=True); np.save(os.path.join(OUT, f'pose-{key}.npy'), ph.x)
    for d in np.arange(-.12, .13, .02):
        H = ph.stickers(ph.x, True, d); print(f'{d:+.2f} {2 * (H * ph.m).sum() / (H.sum() + (ph.m * cv2.dilate(H, np.ones((25, 25)))).sum()):.3f}', end='  ')
    print(); L = ph.crop.copy(); 
    for M, c in ((ph.stickers(ph.x), (0, 0, 255)), (ph.stickers(ph.x, True), (255, 0, 255))): cv2.drawContours(L, cv2.findContours(M, 1, 1)[0], -1, c, 2)
    # bodies of the raised ends
    for b0 in ph.mesh:
        if b0['part'] in ('gear', 'tower'):
            p = np.float64(b0['p']).reshape(-1, 3); q = p[np.abs(p).max(1) > 1.005]; u, _ = proj(q, ph.x, ph.c); cv2.polylines(L, [cv2.convexHull(np.int32(u))], True, (0, 220, 0), 2)
    cv2.imwrite(os.path.join(OUT, f'pose-{key}.png'), np.hstack([ph.crop, L]))
