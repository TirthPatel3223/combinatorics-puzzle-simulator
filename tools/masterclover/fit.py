import sys, cv2, numpy as np
from scipy.optimize import least_squares
# Fit one cut surface per layer (2 layers), shared by the 4 edges of a face, to
# gap centre lines of a rectified face, with a small homography refinement.
# Face coords u,v in [-1,1]; the face is z=1.
src = sys.argv[1]
model = sys.argv[2]  # sphere | cone
im = cv2.imread(src)
hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
yellow = ((hsv[:, :, 1] > 100) & (hsv[:, :, 2] > 110)).astype(np.uint8)
dark = (hsv[:, :, 2] < 110).astype(np.uint8)
dist = cv2.distanceTransform(dark, cv2.DIST_L2, 5)
r = np.zeros_like(dark)
for dx, dy in [(1, 0), (0, 1), (1, 1), (1, -1)]:
    a = np.roll(dist, (dy * 2, dx * 2), (0, 1))
    b = np.roll(dist, (-dy * 2, -dx * 2), (0, 1))
    r[(dist >= a) & (dist >= b) & ((dist > a) | (dist > b))] = 1
ys, xs = np.nonzero(r & (dist > 7) & (dist < 30))
P = np.c_[(xs - 400) / 380, (ys - 400) / 380]
P = P[(np.abs(P).max(1) < 0.90)]
# drop the logo area
P = P[~((np.abs(P[:, 0]) < 0.25) & (P[:, 1] < -0.55))]
rng = np.random.default_rng(0)
if len(P) > 3000:
    P = P[rng.choice(len(P), 3000, replace=False)]


def warp(P, h):
    u, v = P[:, 0], P[:, 1]
    w = 1 + h[6] * u + h[7] * v
    return np.c_[((1 + h[0]) * u + h[1] * v + h[2]) / w, (h[3] * u + (1 + h[4]) * v + h[5]) / w]


AXES = [(1, 0), (-1, 0), (0, 1), (0, -1)]


def layer_dist(Q, p):
    out = []
    for ax, ay in AXES:
        if model == "sphere":
            c, rho = p
            out.append(np.hypot(Q[:, 0] - ax * c, Q[:, 1] - ay * c) - rho)
        else:
            # cone: angle to the edge axis (ax, ay, 1)/sqrt2 equals alpha
            alpha = p[0]
            n = np.sqrt((Q**2).sum(1) + 1)
            cosang = (Q[:, 0] * ax + Q[:, 1] * ay + 1) / np.sqrt(2) / n
            f = cosang - np.cos(alpha)
            # first-order distance on the face
            gu = ax / np.sqrt(2) / n - cosang * Q[:, 0] / n**2 * 1
            gv = ay / np.sqrt(2) / n - cosang * Q[:, 1] / n**2 * 1
            out.append(-f / np.maximum(np.hypot(gu, gv), 1e-6))
    return np.array(out)


def resid(x):
    h = x[:8]
    rest = x[8:]
    k = len(rest) // 2
    Q = warp(P, h)
    d = np.concatenate([layer_dist(Q, rest[:k]), layer_dist(Q, rest[k:])])
    m = np.min(np.abs(d), axis=0)
    # regularise the homography so it cannot absorb the shape
    return np.r_[np.minimum(m, 0.05), h * 0.3]


best = None
starts = (
    [(c, rs, c, rb) for c in (0.9, 1.0, 1.1) for rs in (0.64, 0.7) for rb in (0.93, 1.0)]
    if model == "sphere"
    else [(a, b) for a in np.radians([30, 34, 38]) for b in np.radians([44, 48, 52])]
)
for s in starts:
    x0 = np.r_[np.zeros(8), s]
    if model == "sphere":
        lb = [0.85, 0.55, 0.85, 0.80]; ub = [1.15, 0.80, 1.15, 1.10]
    else:
        lb = np.radians([24, 40]); ub = np.radians([39, 58])
    hl = np.r_[0.06, 0.06, 0.05, 0.06, 0.06, 0.05, 0.05, 0.05]
    sol = least_squares(resid, x0, loss="cauchy", f_scale=0.012, max_nfev=400, bounds=(np.r_[-hl, lb], np.r_[hl, ub]))
    if best is None or sol.cost < best.cost:
        best = sol
x = best.x
res = resid(x)[: len(P)]
inl = res[res < 0.03]
print(model, "points", len(P), "inliers", len(inl), "rms(px)", round(float(np.sqrt(np.mean(inl**2)) * 380), 2), "cost", round(float(best.cost), 4))
print("homography", np.round(x[:8], 4))
if model == "sphere":
    c1, r1, c2, r2 = x[8:]
    for c, rr in ((c1, r1), (c2, r2)):
        d = c * np.sqrt(2)
        R = np.sqrt(rr**2 + (1 - d / np.sqrt(2)) ** 2)
        print(f"  circle centre {c:.4f} radius {rr:.4f}  -> sphere d={d:.4f} R={R:.4f}")
else:
    print("  half angles", np.round(np.degrees(x[8:]), 2))
