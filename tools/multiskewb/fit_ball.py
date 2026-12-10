"""Fit the inner ball's cut angle to the mechanism photo (cubezz YX1056B)."""
import sys, os
import numpy as np, cv2

d = sys.argv[1]
w = cv2.imread(os.path.join(d, "ball_white.png"), 0)
n, lab, st, ce = cv2.connectedComponentsWithStats(w, connectivity=4)
ids = [i for i in range(1, n) if 3000 < st[i][4] < 12000 and abs(ce[i][0] - 405) < 180 and 250 < ce[i][1] < 660]
print("stickers", len(ids))
t = np.isin(lab, ids)
roi = np.zeros_like(t)
roi[230:700, 175:640] = True
Y, X = np.mgrid[0:w.shape[0], 0:w.shape[1]]
Xr, Yr, tr = X[roi].astype(float), Y[roi].astype(float), t[roi]
S3 = np.sqrt(3.0)


def render(p, X, Y):
    cx, cy, R, rot, theta, m, psi, rho = p
    c, s = np.cos(rot), np.sin(rot)
    u0, v0 = (X - cx) / R, -(Y - cy) / R
    u, v = c * u0 + s * v0, -s * u0 + c * v0
    r2 = u * u + v * v
    z = np.sqrt(np.clip(1 - r2, 0, None))
    caps, groove, alpha = [], np.zeros(u.shape, bool), []
    for du, dv in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        a = np.arccos(np.clip((np.sqrt(2) * (du * u + dv * v) + z) / S3, -1, 1))
        caps.append(a < theta)
        groove |= np.abs(a - theta) < m
        alpha.append(a)
    k = sum(cap.astype(int) for cap in caps)
    from_pole = np.arccos(np.clip(z, -1, 1))
    side_ok = np.ones(u.shape, bool)
    for cap, a in zip(caps, alpha):
        side_ok &= ~cap | (a > psi)
    out = ~groove & (r2 < 1) & ((k == 0) | ((k == 1) & side_ok) | ((k == 2) & (from_pole < rho)))
    return out


def loss(p):
    return int((render(p, Xr, Yr) != tr).sum())


p = np.array([405, 466, 420, 0.0, np.radians(48), np.radians(2.5), np.radians(22), np.radians(36)])
step = np.array([5, 5, 20, 0.03, 0.03, 0.008, 0.05, 0.05])
best = loss(p)
for it in range(600):
    improved = False
    for k in range(len(p)):
        for sg in (1, -1):
            q = p.copy()
            q[k] += sg * step[k]
            val = loss(q)
            if val < best:
                best, p, improved = val, q, True
                break
    if not improved:
        step = step * 0.6
        if step[4] < 2e-4:
            break
r = render(p, Xr, Yr)
print("centre", p[:2].round(1), "R", round(float(p[2]), 1), "rot", round(float(np.degrees(p[3])), 2))
theta = p[4]
print("theta=%.2f deg  margin=%.2f deg  psi=%.2f  rho=%.2f" % tuple(np.degrees(p[4:])))
print("h/R = sqrt3*cos(theta) = %.4f" % (S3 * np.cos(theta)))
print("dice", round(float(2 * (r & tr).sum() / (r.sum() + tr.sum())), 4))
full = render(p, X.astype(float), Y.astype(float))
over = cv2.imread(os.path.join(d, "ball.png"))
cs, _ = cv2.findContours((full & roi).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
cv2.drawContours(over, cs, -1, (0, 0, 255), 2)
cv2.imwrite(os.path.join(d, "ball_fit.png"), over)
