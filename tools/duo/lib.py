"""Cameras and flattened faces of the cube-shaped Duo puzzles, from the shop photos in dev-assets/duo/photos (not in git).
Body frame: cube [-1,1]^3, x right, y up, z front. A photo names the colours of its top, left and right side."""
import os, json, math, sys
import numpy as np, cv2
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rn
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PH = os.path.join(ROOT, 'dev-assets/duo/photos'); OUT = os.path.join(ROOT, 'fit-out/duo')
# far top, left top, near top, right top, left, near and right bottom, with left = +z, right = +x, top = +y
CORNERS = np.array([[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1],[-1,-1,1],[1,-1,1],[1,-1,-1]], float)
def load(name): return cv2.imdecode(np.fromfile(f'{PH}/{name}.jpg', np.uint8), 1).astype(np.float32)[..., ::-1] / 255
def project(cam, P, c0):
    """cam: rotation vector, shift x y, distance, log focal length (in 1000 px)."""
    p = Rn.from_rotvec(cam[:3]).apply(P); f = math.exp(cam[6]) * 1000; z = cam[5] - p[:, 2]
    return np.stack([c0[0] + f * (p[:, 0] + cam[3]) / z, c0[1] - f * (p[:, 1] + cam[4]) / z], 1)
def solve(q, size, use=None):
    q = np.array(q, float); ok = ~np.isnan(q[:, 0]); c0 = (size[0] / 2, size[1] / 2); best = None
    for az in (-25, -45, -60):
        for el in (20, 35):
            r = (Rn.from_euler('x', el, degrees=True) * Rn.from_euler('y', az, degrees=True)).as_rotvec()
            w = np.ptp(q[ok, 0]); d = 9.; f = math.log(d * w / 2.8 / 1000)
            m = (np.nanmean(q, 0) - c0) * d / 1000 / math.exp(f)
            def res(x): return np.r_[(project(x, CORNERS, c0) - q)[ok].ravel(), 3 * max(0, 2.5 - x[5]), 3 * max(0, x[5] - 25)]
            s = least_squares(res, np.r_[r, m[0], -m[1], d, f], loss='soft_l1', f_scale=3, max_nfev=400)
            if best is None or s.cost < best.cost: best = s
    return best.x, np.hypot(*(project(best.x, CORNERS, c0) - q).T)
def hexagon(img):
    """The outline of a dark-bodied cube on a light ground: its six corners, in the order of CORNERS without the near top one."""
    hsv = cv2.cvtColor(img, cv2.COLOR_RGB2HSV); m = ((img.mean(-1) < .45) | (hsv[..., 1] > .45)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)); n, l, s, _ = cv2.connectedComponentsWithStats(m)
    c = cv2.findContours((l == 1 + s[1:, 4].argmax()).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]
    h = cv2.convexHull(max(c, key=cv2.contourArea)); p = h; e = .01
    while len(p) > 6: p = cv2.approxPolyDP(h, e * cv2.arcLength(h, True), True); e += .002
    return p[:, 0].astype(float)
FACES = {'front': (0, 0, 1), 'right': (1, 0, 0), 'top': (0, 1, 0)}
def grid(face, n):
    """Points of a face as its picture shows them: rows down, columns to the right; top is seen with the front below."""
    t = (np.arange(n) + .5) / n * 2 - 1; u, v = np.meshgrid(t, -t); o = np.ones_like(u)
    return {'front': np.stack([u, v, o], -1), 'right': np.stack([o, v, -u], -1), 'top': np.stack([u, o, -v], -1)}[face]
def flat(img, cam, face, n=400):
    P = grid(face, n); q = project(cam, P.reshape(-1, 3), (img.shape[1] / 2, img.shape[0] / 2)).reshape(n, n, 2).astype(np.float32)
    return cv2.remap(img, q[..., 0], q[..., 1], cv2.INTER_AREA if False else cv2.INTER_LINEAR)
def save(path, im): cv2.imencode('.png', (np.clip(im, 0, 1)[..., ::-1] * 255).astype(np.uint8))[1].tofile(path)
