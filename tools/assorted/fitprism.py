"""The proportions of the 7-Axis 3x3 from the crossings of its grooves on the shop photo, together with the camera."""
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot
n = [np.array([np.sin(a), 0, np.cos(a)]) for a in np.radians(np.arange(5) * 72)]; Y = np.array([0., 1, 0])
# the white end is up; seen from above the sides run anticlockwise with the angle: red 1, green 0, purple 4, orange 3, blue 2
R, G, P, O, B = 1, 0, 4, 3, 2
def on(c, r, a, da, b, db):
    """Where two planes cross on a ball, the outer point."""
    M = np.array([a, b]); q = np.linalg.lstsq(M, np.array([da, db]), rcond=None)[0]; d = np.cross(a, b); d /= np.linalg.norm(d); v = q - c; h = v @ d; t = np.sqrt(max(1e-9, h * h - v @ v + r * r)); x = [q + (-h + t) * d, q + (-h - t) * d]; return max(x, key=lambda q: -(q @ c))
def edge(c, r, c2, r2, a, da):
    """Where two balls and a plane meet, the outer point."""
    m = c2 - c; k = (r * r - r2 * r2 + c2 @ c2 - c @ c) / 2; l = np.linalg.norm(m); return on(c, r, m / l, k / l, a, da)
def model(p):
    rd, end, dome, deep, lev = p; S = lambda k: (n[k] * (1 - rd), rd); E = (Y * (end - dome), dome); out = []
    pick = lambda a, b, da, db: max(([on(*E, n[a], da, n[b], db)]), key=lambda q: q[1])
    for a, b in ((B, R), (R, G), (G, P), (P, O), (O, B)): out.append(pick(a, b, deep, deep))
    for a, b in ((R, G), (G, P), (B, R)):
        # corner of three domes
        x = least_squares(lambda x: [np.linalg.norm(x - S(a)[0]) - rd, np.linalg.norm(x - S(b)[0]) - rd, np.linalg.norm(x - E[0]) - dome], (n[a] + n[b]) * .75 + Y * .7).x; out.append(x)
    for s, l, k in ((R, 1, B), (R, 1, G), (R, -1, B), (R, -1, G), (G, 1, R), (G, 1, P), (G, -1, R), (G, -1, P)): out.append(on(*S(s), Y * l, lev, n[k], deep))
    m = n[R] + n[G]; m /= np.linalg.norm(m)
    for l in (1, -1): out.append(edge(*S(R), *S(G), Y * l, lev))
    x = least_squares(lambda x: [np.linalg.norm(x - S(R)[0]) - rd, np.linalg.norm(x - S(G)[0]) - rd, np.linalg.norm(x + E[0]) - dome], m * 1.1 - Y * .7).x; out.append(x)
    return np.array(out)
seen = np.array([(728, 476), (1197, 939), (1004, 1633), (432, 1565), (273, 874), (1504, 848), (1179, 1960), (742, 114), (1263, 196), (1599, 497), (1508, 199), (1846, 478), (1767, 1178), (1618, 1656), (2043, 1110), (1898, 1599), (1826, 799), (2080, 753), (2219, 745)], float) / 1000
def project(c, X): q = Rot.from_rotvec(c[:3]).apply(X); d = np.exp(c[5]); f = np.exp(c[6]); return np.c_[q[:, 0], -q[:, 1]] * (f * d / (d - q[:, 2]))[:, None] + c[3:5]
best = None
for k in range(60):
    c0 = np.r_[Rot.random(random_state=k).as_rotvec(), 1.1, 1.05, 2.2, -.1]
    f = least_squares(lambda c: (project(c, model([2.7, .93, 4.2, .5, .36])) - seen).ravel(), c0, loss='soft_l1', f_scale=.1)
    if best is None or f.cost < best.cost: best = f
p0 = [2.7, .93, 4.2, .5, .36]
f = least_squares(lambda v: (project(v[:7], model(v[7:])) - seen).ravel(), np.r_[best.x, p0], x_scale=np.r_[[.1] * 7, .5, .1, 1, .05, .05])
print('start', best.cost, 'end', f.cost, 'mean px of 2300', np.linalg.norm(project(f.x[:7], model(f.x[7:])) - seen, axis=1).round(3) * 1000)
print(dict(zip(('round', 'end', 'dome', 'deep', 'level'), f.x[7:].round(4))), 'distance', np.exp(f.x[5]))
