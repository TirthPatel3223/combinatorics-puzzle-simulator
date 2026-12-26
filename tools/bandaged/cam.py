"""Cameras for the shop photos of box-shaped puzzles, fitted to the outline of the loose puzzle.
  python tools/bandaged/cam.py rect <photo> [N]     fits a cube and writes its three faces flat, with an N-grid
The puzzle's frame: x right, y up, z to the viewer's left-front face. Unit = half the cube's width."""
import sys, json, os
import numpy as np, cv2
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation
D = 'dev-assets/bandaged42/photos/'; OUT = 'fit-out/bandaged/'

def load(name): return cv2.imread(D + name + '.jpg')

def blob(im, seed=None, thr=236):
    """The loose puzzle: the piece of not-background that holds the seed (default: the rightmost big one)."""
    bg = (im.min(2) > thr).astype(np.uint8)
    n, lab = cv2.connectedComponents(bg); rim = np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]]); rim = rim[rim > 0]
    m = (~np.isin(lab, rim)).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3)))
    n, lab, st, c = cv2.connectedComponentsWithStats(m)
    if seed is not None: k = lab[seed[1], seed[0]]
    else:
        big = [i for i in range(1, n) if st[i, 4] > .04 * m.size]; k = max(big, key=lambda i: st[i, 0] + st[i, 2])
    return lab == k

def project(c, P):
    q = Rotation.from_rotvec(c[:3]).apply(P); z = c[5] - q[:, 2]
    return np.stack([c[3] + c[6] * q[:, 0] / z, c[4] - c[6] * q[:, 1] / z], 1)

def start(m, half, yaw=-40, pitch=25, f=None):
    ys, xs = np.nonzero(m); h, w = m.shape; f = f or 2.6 * max(h, w); r = Rotation.from_euler('yx', [yaw, pitch], degrees=True)
    size = max(np.ptp(xs), np.ptp(ys)); return np.array([*r.as_rotvec(), xs.mean(), ys.mean(), f * 3.3 * half / size, f])

def fit(m, P, c, fixf=False):
    """Contour of the mask against the outline of the projected points P. The principal point is taken at the puzzle: fine for small ones."""
    cs, _ = cv2.findContours(m.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); ct = max(cs, key=len)[:, 0].astype(float)
    hull = cv2.convexHull(ct.astype(np.float32))[:, 0]; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.r_[hull, hull[:1]], axis=0), axis=1))]; hh = np.r_[hull, hull[:1]]; s = np.linspace(0, L[-1], 240, endpoint=False); q = np.stack([np.interp(s, L, hh[:, 0]), np.interp(s, L, hh[:, 1])], 1)
    f0 = c[6]
    def res(x):
        poly = cv2.convexHull(project(x, P).astype(np.float32))[:, 0].astype(float); a = poly; b = np.roll(poly, -1, 0); e = b - a; n = np.stack([e[:, 1], -e[:, 0]], 1) / np.maximum(1e-6, np.linalg.norm(e, axis=1))[:, None]
        d = ((q[:, None] - a[None]) * n[None]).sum(2); s = np.sign(((a.mean(0) - a) * n).sum(1).sum()) or 1; d = -d * s
        return np.r_[d.max(1), .4 * np.log(x[6] / f0) * (1e4 if fixf else 3)]
    r = least_squares(res, c, x_scale=np.r_[.05, .05, .05, 3, 3, c[5] * .05, c[6] * .1], loss='soft_l1', f_scale=2, max_nfev=200)
    return r.x, np.abs(r.fun[:-1]).mean()

CUBE = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float)
FACES = {'U': ([-1, 1, -1], [2, 0, 0], [0, 0, 2]), 'F': ([-1, 1, 1], [2, 0, 0], [0, -2, 0]), 'R': ([1, 1, 1], [0, 0, -2], [0, -2, 0]), 'L': ([-1, 1, -1], [0, 0, 2], [0, -2, 0])}
def flat(im, c, face, half=(1, 1, 1), size=300):
    o, u, v = (np.array(a, float) * half for a in FACES[face]); src = project(c, np.array([o, o + u, o + u + v, o + v])).astype(np.float32)
    return cv2.warpPerspective(im, cv2.getPerspectiveTransform(src, np.float32([[0, 0], [size, 0], [size, size], [0, size]])), (size, size), flags=cv2.INTER_AREA)

def rect(name, N, half=(1, 1, 1)):
    im = load(name); m = blob(im); P = CUBE * half; best = None
    for yaw in (-55, -40, -30):
        for pitch in (20, 32):
            c, e = fit(m, P, start(m, 1, yaw, pitch))
            if best is None or e < best[1]: best = (c, e)
    c, e = best; row = []
    for f in 'UFR':
        g = flat(im, c, f, half)
        for i in range(1, N): p = i * 300 // N; cv2.line(g, (p, 0), (p, 300), (255, 0, 255), 1); cv2.line(g, (0, p), (300, p), (255, 0, 255), 1)
        cv2.putText(g, f, (4, 16), 0, .55, (255, 0, 255), 2); row.append(g)
    return c, e, np.hstack(row)

if __name__ == '__main__':
    rows = []
    for a in sys.argv[3:]:
        n, N = a.split(':'); c, e, r = rect(n, int(N)); print(n, 'error px', round(e, 2), np.round(c, 2)); cv2.putText(r, n[:44], (24, 14), 0, .4, (0, 0, 0), 1); rows.append(r)
        json.dump(list(c), open(OUT + n + '.cam.json', 'w'))
    cv2.imwrite(sys.argv[2], np.vstack(rows))
