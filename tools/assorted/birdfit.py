"""The curved cuts of the Bai-Niao-Chao-Feng Fisher Cube, fitted to its photos: python tools/assorted/birdfit.py
Every photo has a camera (as in pose.py), all share the profile of the cuts (heights at fixed distances from the axis), the border
and the width of the bevelled edges. The three visible faces are drawn from the formulas alone; compared is plastic against
sticker. Writes the profile, and the cameras as "!cam=" for photos.json."""
import os, sys
os.environ.setdefault('OMP_NUM_THREADS', '1'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from concurrent.futures import ThreadPoolExecutor
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as R
from pose import project
B = 'dev-assets/walls11/photos/'; Q = .5 ** .5
# corners marked by eye: file, crop as shares, {corner: (x, y) in shares of the crop}
A = {'m1': ('museum/07813-01.jpg', None, {(-1, 1, 1): (.042, .27), (1, 1, 1): (.653, .493), (1, 1, -1): (.964, .15), (-1, 1, -1): (.432, -.002), (1, -1, 1): (.637, 1.0), (-1, -1, 1): (.12, .784)}),
     'm2': ('museum/07813-02.jpg', None, {(-1, 1, 1): (.035, .18), (1, 1, 1): (.425, .47), (1, 1, -1): (.965, .215), (-1, 1, -1): (.59, 0), (1, -1, 1): (.43, 1.0), (1, -1, -1): (.9, .73), (-1, -1, 1): (.1, .77)}),
     'shop': ('calvins-bao-niao-chao-feng-fisher-cube/1.img', (.53, .2, .97, .9), None)}
sx, sy = 1 / (.44 * 900), 1 / (.7 * 600); F = lambda x, y: ((480 + x / 3.6 - 477) * sx, (130 + y / 3.6 - 120) * sy)
A['shop'] = (*A['shop'][:2], {(1, 1, 1): F(890, 165), (1, -1, 1): F(870, 1300), (1, 1, -1): F(1240, 95), (1, -1, -1): F(1215, 1100), (0, 1, 1): F(355, 140), (0, -1, 1): F(350, 1235)})
RHO = np.array([.6, .89, 1., 1.08, 1.15, 1.21, 1.26, 1.3, 1.35, 1.42]); H0 = np.array([.52, .526, .545, .57, .61, .66, .68, .62, .59, .578])
FACES = [((0, 0, 1), (1, 0, 0), (0, 1, 0)), ((1, 0, 0), (0, 0, -1), (0, 1, 0)), ((0, 1, 0), (1, 0, 0), (0, 0, -1))]; AX = [np.array(a, float) for a in ((0, 1, 0), (0, -1, 0), (Q, 0, Q), (-Q, 0, Q), (Q, 0, -Q), (-Q, 0, -Q))]
S = 220
def photo(f, box):
    im = cv2.imdecode(np.fromfile(B + f, np.uint8), 1); h, w = im.shape[:2]
    if box: im = im[int(box[1] * h):int(box[3] * h), int(box[0] * w):int(box[2] * w)]
    k = S / im.shape[1]; return cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC)
def draw(cam, prof, border, edge, w, h):
    """Share of sticker at every pixel, and where the cube is."""
    M = R.from_rotvec(cam[:3]).as_matrix(); f = np.exp(cam[6]) * w; y, x = np.mgrid[:h, :w] + .5; d = np.stack([(x - w / 2) / f - cam[3], (h / 2 - y) / f - cam[4], -np.ones_like(x)], -1) @ M; o = np.array([0, 0, np.exp(cam[5])]) @ M
    # the camera of pose.py shifts after the division: rays through (x / z + shift)
    out = np.zeros((h, w)); on = np.zeros((h, w)); px = np.exp(cam[5]) / f
    for n, u, v in FACES:
        n, u, v = map(np.array, (n, u, v)); k = d @ n
        if o @ n <= 1: continue
        t = (1 - o @ n) / np.minimum(k, -1e-6); P = o + t[..., None] * d; m = np.minimum(1 - np.abs(P @ u), 1 - np.abs(P @ v)); i = (m > 0) & (k < -1e-6); P, m = P[i], m[i]
        g = np.full(m.shape, 9.); n2 = (P * P).sum(-1)
        for ax in AX:
            if ax @ n < -.1: continue
            q = P @ ax; r = np.sqrt(np.maximum(0, n2 - q * q)); sl = np.interp(r + .01, RHO, prof) - np.interp(r - .01, RHO, prof); gr = ax - (sl / .02 / np.maximum(r, .05))[:, None] * (P - q[:, None] * ax); gr = gr - (gr @ n)[:, None] * n; g = np.minimum(g, np.abs(q - np.interp(r, RHO, prof)) / np.maximum(np.sqrt((gr * gr).sum(-1)), .15))
        out[i] = 1 / (1 + np.exp(-np.clip(np.minimum(g - border, m - edge) / (.35 * px), -30, 30))); on[i] = 1
    return out, on
def first(marks, w, h):
    P = np.array(list(marks), float); U = np.array(list(marks.values())) * [w, h]; best = None
    for s in range(24):
        r = least_squares(lambda c: np.r_[(project(c, P, w, h) - U).ravel() / w, .02 * (c[6] - .9)], np.r_[R.random(random_state=s).as_rotvec(), 0, 0, 2.2, .9], max_nfev=150)
        if best is None or r.cost < best.cost: best = r
    return best.x, np.sqrt(np.mean((project(best.x, P, w, h) - U) ** 2)) / w
if __name__ == '__main__':
    D = {}
    for k, (f, box, marks) in A.items():
        im = photo(f, box); h, w = im.shape[:2]; cam, e = first(marks, w, h); mx = im.max(2).astype(float); D[k] = [im, 1 / (1 + np.exp(-(mx - 118) / 12)), cam]; print(k, 'marks off by', round(e * 100, 2), '%', flush=True)
    def error(cam, prof, b, e, k): im, t, _ = D[k]; o, on = draw(cam, prof, b, e, t.shape[1], t.shape[0]); m = cv2.erode(on.astype(np.uint8), np.ones((3, 3))) > 0; return ((o - t) * m)
    G = lambda a, s: cv2.GaussianBlur(a, (0, 0), s); keys = list(D); prof, b, e = H0.copy(), .055, .08; step = np.array([.01, .01, .01, .006, .006, .04, .01])
    for sig, times in ((2.5, 1), (1.2, 2), (.7, 1)):
        for _ in range(times):
            for k in keys: c0 = D[k][2]; D[k][2] = c0 + (least_squares(lambda d: np.r_[G(error(c0 + (d - 1) * step, prof, b, e, k), sig)[::2, ::2].ravel(), .002 * (d - 1)], np.ones(7), diff_step=.05, max_nfev=15).x - 1) * step
            x0 = np.r_[prof, b, e]; at = lambda d: x0 + (d - 1) * .01
            x = at(least_squares(lambda d: np.r_[np.concatenate([G(error(D[k][2], (x := at(d))[:-2], x[-2], x[-1], k), sig)[::2, ::2].ravel() for k in keys]), 1.5 * np.diff(at(d)[:-2] - H0, 2)], np.ones(len(x0)), diff_step=.1, max_nfev=6).x); prof, b, e = x[:-2], x[-2], x[-1]
        print(sig, dict(zip(RHO, prof.round(3))), 'border', round(b, 4), 'edge', round(e, 4), {k: round(float((error(D[k][2], prof, b, e, k) ** 2).mean()), 4) for k in keys}, flush=True)
    for k in keys: print(k, '!cam=' + ','.join(str(round(float(v), 5)) for v in D[k][2]))
    cv2.imwrite('dev-assets/walls11/bird.png', np.vstack([cv2.resize(np.hstack([D[k][0], cv2.merge([(draw(D[k][2], prof, b, e, D[k][1].shape[1], D[k][1].shape[0])[0] * 255).astype(np.uint8)] * 3), (127 + 127 * cv2.merge([error(D[k][2], prof, b, e, k)] * 3)).astype(np.uint8)]), (1500, int(500 * D[k][1].shape[0] / S))) for k in keys]))
