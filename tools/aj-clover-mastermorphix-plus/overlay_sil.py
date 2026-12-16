import sys
import numpy as np, cv2, itertools
sys.path.insert(0, 'tools/aj-clover-mastermorphix-plus')
S = 0.4
img0 = cv2.imread(sys.argv[1]); H0, W0 = img0.shape[:2]
p = np.load(sys.argv[2]); rs, rb = float(sys.argv[3]), float(sys.argv[4]); out = sys.argv[5]
rv, tv, f, b = p[:3], p[3:6], p[6], p[7]
# camera in full-res px: scale f, centre
fs = f / S; cx, cy = W0 / 2, H0 / 2
R, _ = cv2.Rodrigues(rv)
CEN = np.array([q for q in itertools.product([-1, 0, 1], repeat=3) if sum(abs(v) for v in q) == 2], float)
FACES = np.array([[1, 1, -1], [1, -1, 1], [-1, 1, 1], [-1, -1, -1.0]]) / np.sqrt(3)
rin = 1.633
Rd = (rin ** 2 + b ** 2) / (2 * b)
def sph_circle(c1, r1, c2, r2):
    dv = c2 - c1; d = np.linalg.norm(dv)
    if d >= r1 + r2 or d <= abs(r1 - r2): return None
    x = (d * d + r1 * r1 - r2 * r2) / (2 * d); rr2 = r1 * r1 - x * x
    if rr2 <= 0: return None
    n = dv / d; return c1 + n * x, n, np.sqrt(rr2)
def circ(c, n, r, k=700):
    ref = np.array([1, 0, 0.0]) if abs(n[0]) < .9 else np.array([0, 1, 0.0])
    u = np.cross(ref, n); u /= np.linalg.norm(u); w = np.cross(n, u); t = np.linspace(0, 2 * np.pi, k)
    return c + r * (np.cos(t)[:, None] * u + np.sin(t)[:, None] * w)
vis = img0.copy()
cols = [(0, 255, 0), (0, 128, 255), (255, 128, 0), (255, 0, 255)]
balls = [(n / np.sqrt(3) + (b - Rd) * n, Rd) for n in FACES]
cam_o = -R.T @ tv
for fi, (bc, bR) in enumerate(balls):
    for c in CEN:
        for r in (rs, rb):
            res = sph_circle(c, r, bc, bR)
            if res is None: continue
            P = circ(*res)
            # keep points inside all other 3 balls (on body surface) and facing camera
            ok = np.ones(len(P), bool)
            for gi, (c2, R2) in enumerate(balls):
                if gi != fi: ok &= np.linalg.norm(P - c2, axis=1) < R2 + 1e-6
            nrm = (P - bc) / bR
            ok &= ((cam_o - P) * nrm).sum(1) > 0
            P = P[ok]
            Xc = P @ R.T + tv
            uv = np.stack([fs * Xc[:, 0] / Xc[:, 2] + cx, fs * Xc[:, 1] / Xc[:, 2] + cy], 1)
            for x, y in uv.astype(int):
                if 0 <= x < W0 and 0 <= y < H0: cv2.circle(vis, (x, y), 1, cols[fi], -1)
cv2.imwrite(out, vis)
