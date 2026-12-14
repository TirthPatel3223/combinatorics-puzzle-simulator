"""Fit D6h plane orbits to the three rectified side faces of cubein-3.

A plane is (unit normal n, offset d): n.x = d. An orbit is the image of one plane under the
symmetry group of the regular hexagonal prism (circumradius 1, height h). Every orbit is rendered
on the three visible side faces and compared (symmetric chamfer) with the dark seams of the
rectified photo. Usage:  python fit_orbits.py [n_orbits] [seed]
"""
import sys
import numpy as np
import cv2
from scipy.optimize import differential_evolution

ASSETS = 'C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/dev-assets/hexastar-prism'
APO = np.sqrt(3) / 2
W, HH = 628, 912
FACE_ALPHA = {'green': 270.0, 'red': 330.0, 'purple': 210.0}


def load(name):
    r = cv2.imread(f'{ASSETS}/work/rect_{name}.png')
    hsv = cv2.cvtColor(r, cv2.COLOR_BGR2HSV)
    if name == 'red':
        # red is dark-ish in V; use V low AND low saturation OR very dark
        dark = ((hsv[..., 2] < 80) | ((hsv[..., 1] < 90) & (hsv[..., 2] < 120))).astype(np.uint8)
    else:
        dark = (hsv[..., 2] < 80).astype(np.uint8)
    m = 16
    dark[:m, :] = 0
    dark[-m:, :] = 0
    dark[:, :m] = 0
    dark[:, -m:] = 0
    return dark


DARK = {k: load(k) for k in FACE_ALPHA}
DT = {k: cv2.distanceTransform(1 - v, cv2.DIST_L2, 5) for k, v in DARK.items()}
PTS = {}
for k, v in DARK.items():
    ys, xs = np.nonzero(v)
    PTS[k] = (ys[::9], xs[::9])

ROT = [np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]])
       for a in np.radians(60 * np.arange(6))]
MIRY = np.diag([1, -1, 1])
MIRZ = np.diag([1, 1, -1])


def orbit(phi, psi, d):
    n0 = np.array([np.cos(psi) * np.cos(phi), np.cos(psi) * np.sin(phi), np.sin(psi)])
    out = {}
    for R in ROT:
        for my in (np.eye(3), MIRY):
            for mz in (np.eye(3), MIRZ):
                n = R @ my @ mz @ n0
                out[tuple(np.round(n, 5))] = n
    return [(n, d) for n in out.values()]


def clip_line(p0, dv, hx, hz):
    """Clip the infinite line p0 + t dv to the box |x|<=hx, |z|<=hz. Return endpoints or None."""
    t0, t1 = -1e9, 1e9
    for i, hb in ((0, hx), (1, hz)):
        if abs(dv[i]) < 1e-12:
            if abs(p0[i]) > hb:
                return None
        else:
            a, b = (-hb - p0[i]) / dv[i], (hb - p0[i]) / dv[i]
            if a > b:
                a, b = b, a
            t0, t1 = max(t0, a), min(t1, b)
    if t0 >= t1:
        return None
    return p0 + t0 * dv, p0 + t1 * dv


def render_face(planes, alpha_deg, h):
    al = np.radians(alpha_deg)
    nf = np.array([np.cos(al), np.sin(al), 0])
    t = np.array([-np.sin(al), np.cos(al), 0])
    img = np.zeros((HH, W), np.uint8)
    for n, d in planes:
        # point p = APO*nf + X t + Z z ;  n.p = d
        rhs = d - APO * (n @ nf)
        nx, nz = n @ t, n[2]
        n2 = nx * nx + nz * nz
        if n2 < 1e-10:
            continue
        p0 = np.array([nx, nz]) * rhs / n2
        dv = np.array([-nz, nx]) / np.sqrt(n2)
        seg = clip_line(p0, dv, 0.5, h / 2)
        if seg is None:
            continue
        (xa, za), (xb, zb) = seg
        pa = (int((xa + 0.5) * W), int((h / 2 - za) / h * HH))
        pb = (int((xb + 0.5) * W), int((h / 2 - zb) / h * HH))
        cv2.line(img, pa, pb, 1, 1)
    return img


def score_planes(planes, h):
    tot = 0.0
    for k, al in FACE_ALPHA.items():
        img = render_face(planes, al, h)
        n = int(img.sum())
        if n < 40:
            return 1e3
        a = DT[k][img > 0].mean()
        dtp = cv2.distanceTransform(1 - img, cv2.DIST_L2, 5)
        ys, xs = PTS[k]
        b = np.minimum(dtp[ys, xs], 30).mean()
        tot += a + 0.5 * b
    return tot / 3


try:
    NORB = int(sys.argv[1])
except (IndexError, ValueError):
    NORB = 1


def objective(p):
    h = p[0]
    planes = []
    for i in range(NORB):
        phi, psi, d = p[1 + 3 * i:4 + 3 * i]
        planes += orbit(np.radians(phi), np.radians(psi), d)
    return score_planes(planes, h)


if __name__ == '__main__':
    seed = int(sys.argv[2]) if len(sys.argv) > 2 else 1
    bounds = [(1.2, 1.9)] + [(0, 30), (0, 90), (0.0, 1.0)] * NORB
    res = differential_evolution(objective, bounds, seed=seed, maxiter=120, popsize=14, tol=1e-7,
                                 polish=False, workers=-1, updating='deferred', disp=False)
    print('norb', NORB, 'score %.3f' % res.fun, 'h=%.3f' % res.x[0],
          [tuple(np.round(res.x[1 + 3 * i:4 + 3 * i], 3)) for i in range(NORB)], flush=True)
