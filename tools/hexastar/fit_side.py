"""Fit plane-family hypotheses to the line pattern of one rectified side face (cubein-3 green face).

Hypotheses: normals n = (cos(phi) u, sin(phi) u, +-w) for phi in a set (vertex dirs 60k or face dirs
30+60k, or both), cut at n.x = d. The prism has side s = 1 (circumradius 1), height h; the front face
is y = -sqrt(3)/2. Score = symmetric chamfer distance between predicted lines and dark pixels of the
rectified photo (628 x 912 canvas == the face x in [-.5,.5], z in [-h/2,h/2]).
"""
import sys
import numpy as np
import cv2
from scipy.optimize import differential_evolution

ASSETS = 'C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/dev-assets/hexastar-prism'
A_AP = np.sqrt(3) / 2
W, HH = 628, 912


def load_mask():
    r = cv2.imread(ASSETS + '/work/rect3.png')
    hsv = cv2.cvtColor(r, cv2.COLOR_BGR2HSV)
    dark = (hsv[..., 2] < 70).astype(np.uint8)
    dark[:14, :] = 0
    dark[-14:, :] = 0
    dark[:, :14] = 0
    dark[:, -14:] = 0
    return dark


DARK = load_mask()
DT_TO_DARK = cv2.distanceTransform(1 - DARK, cv2.DIST_L2, 5)  # distance to nearest dark pixel


def planes(kind, tau, d):
    """list of (n, d) with n=(nx,ny,nz) unnormalised, u = 1, w = tau."""
    out = []
    phis = []
    if kind in ('vertex', 'both'):
        phis += [60 * k for k in range(6)]
    if kind in ('face', 'both'):
        phis += [30 + 60 * k for k in range(6)]
    for p in phis:
        for sgn in (1, -1):
            out.append((np.array([np.cos(np.radians(p)), np.sin(np.radians(p)), sgn * tau]), d))
    return out


def render(pl, h):
    """Rasterise the predicted lines (thin) into the 628x912 canvas."""
    img = np.zeros((HH, W), np.uint8)
    for n, d in pl:
        rhs = d - n[1] * (-A_AP)  # n_x x + n_z z = d - n_y*y with y=-a
        nx, nz = n[0], n[2]
        n2 = nx * nx + nz * nz
        if n2 < 1e-12:
            continue
        p0 = np.array([nx, nz]) * rhs / n2
        dv = np.array([-nz, nx]) / np.sqrt(n2)
        ts = np.linspace(-5, 5, 4001)
        pts = p0[None, :] + ts[:, None] * dv[None, :]
        ok = (np.abs(pts[:, 0]) <= 0.5) & (np.abs(pts[:, 1]) <= h / 2)
        pts = pts[ok]
        if len(pts) < 2:
            continue
        px = ((pts[:, 0] + 0.5) * W).astype(int)
        py = ((h / 2 - pts[:, 1]) / h * HH).astype(int)
        px = np.clip(px, 0, W - 1)
        py = np.clip(py, 0, HH - 1)
        img[py, px] = 1
    return img


def score(pl, h):
    img = render(pl, h)
    if img.sum() < 50:
        return 1e3
    a = DT_TO_DARK[img > 0].mean()  # predicted lines -> data
    dt_pred = cv2.distanceTransform(1 - img, cv2.DIST_L2, 5)
    ys, xs = np.nonzero(DARK)
    sub = slice(None, None, 7)
    b = np.minimum(dt_pred[ys[sub], xs[sub]], 30).mean()  # data -> predicted lines (capped)
    return a + 0.5 * b


def fit(kind):
    def f(p):
        h, tau, d = p
        return score(planes(kind, tau, d), h)

    res = differential_evolution(f, [(1.1, 2.2), (0.15, 4.0), (-0.6, 1.2)], seed=1, maxiter=40,
                                 popsize=18, tol=1e-6, polish=False)
    return res


if __name__ == '__main__':
    for kind in sys.argv[1:] or ['face', 'vertex', 'both']:
        r = fit(kind)
        print(kind, 'h=%.3f tau=%.3f d=%.3f score=%.2f' % (r.x[0], r.x[1], r.x[2], r.fun))
