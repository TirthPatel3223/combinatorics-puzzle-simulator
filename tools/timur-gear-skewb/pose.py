"""Camera of a photo of the solved puzzle, found by laying the model's own stickers over the photo's colours.

The start is given by the seven visible corners of the cube.
Usage: python pose.py <photos dir> <out dir>  ->  <out>/poses.json, <out>/pose_<photo>.png, Dice per colour and family
"""
import json
import sys
import cv2
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

SRC, OUT = sys.argv[1:3]
S = json.load(open(f'{OUT}/stickers.json'))['']
for s in S:
    s['p'], s['t'], s['n'] = np.array(s['points']), np.array(s['triangles']).reshape(-1, 3), np.array(s['normal'])
FACE = {'U': (0, 1, 0), 'D': (0, -1, 0), 'F': (0, 0, 1), 'B': (0, 0, -1), 'R': (1, 0, 0), 'L': (-1, 0, 0)}
# corners of the cube on the photo, roughly, in thirds of a pixel
PHOTOS = {
    'tp01': ('UFR', {'UFR': (490, 430), 'UFL': (43, 205), 'UBR': (1003, 215), 'UBL': (563, 2), 'DFR': (503, 1047), 'DFL': (88, 780), 'DBR': (1003, 800)}),
    'tp02': ('DLB', {'DBL': (558, 435), 'DFL': (45, 225), 'DBR': (1010, 205), 'DFR': (515, 2), 'UBL': (547, 1047), 'UFL': (63, 805), 'UBR': (995, 790)}),
}
HUE = {'U': (4, 9), 'D': (13, 7), 'R': (28, 7), 'F': (70, 16), 'B': (104, 14)}


def masks(img):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(int)
    out = {}
    for c, (h, w) in HUE.items():
        d = np.abs((hsv[..., 0] - h + 90) % 180 - 90)
        out[c] = ((d <= w) & (hsv[..., 1] > 110) & (hsv[..., 2] > 90)).astype(np.uint8)
    out['L'] = ((hsv[..., 1] < 60) & (hsv[..., 2] > 175)).astype(np.uint8)
    # the photo's own white ground is not a sticker
    back = np.zeros((img.shape[0] + 2, img.shape[1] + 2), np.uint8)
    w = out['L'].copy()
    for seed in [(0, 0), (img.shape[1] - 1, 0), (0, img.shape[0] - 1), (img.shape[1] - 1, img.shape[0] - 1)]:
        if w[seed[1], seed[0]]:
            cv2.floodFill(w, back, seed, 0)
    out['L'] = w
    return out


def project(q, p):
    """Camera q: rotation, place, focal length, and how much the shop stretched the picture to make it square."""
    c = Rotation.from_rotvec(q[:3]).apply(p) + [q[3], q[4], -q[5]]
    return np.c_[q[6] * c[:, 0] / -c[:, 2], -q[6] * q[7] * c[:, 1] / -c[:, 2]]


def raster(q, size, only=None, k=2):
    ims = {}
    R = Rotation.from_rotvec(q[:3])
    for s in S:
        # all gears share one play: the pronged ones run against the suns, 6 teeth to 8
        P = s['p'] if s['family'] not in ('sun', 'pronged') else Rotation.from_rotvec(np.array(s['axis']) / np.linalg.norm(s['axis']) * (q[8] if s['family'] == 'pronged' else -0.75 * q[8])).apply(s['p'])
        if only and s['family'] != only:
            continue
        if np.dot(R.apply(s['n']), -(R.apply(s['p'].mean(0)) + [q[3], q[4], -q[5]])) <= 0.05:
            continue
        a = (project(q, P) + size / 2) * k
        im = ims.setdefault(s['color'], np.zeros((size * k, size * k), np.uint8))
        for t in s['t']:
            cv2.fillConvexPoly(im, np.round(a[t] * 16).astype(np.int32), 255, 8, 4)
    return {c: cv2.resize(im, (size, size), interpolation=cv2.INTER_AREA) for c, im in ims.items()}


def dice(a, b):
    return 2 * float((a & b).sum()) / max(1, a.sum() + b.sum())


if __name__ == '__main__':
    poses = {}
    for name, (cols, seeds) in PHOTOS.items():
        img = cv2.imread(f'{SRC}/{name}.jpg')
        size = img.shape[0]
        M = masks(img)
        pts = np.array([sum(np.array(FACE[f]) for f in c) for c in seeds], float)
        uv = np.array(list(seeds.values()), float) / 3 - size / 2
        best = None
        rng = np.random.default_rng(1)
        for _ in range(60):
            r = least_squares(lambda q: np.r_[(project(q, pts) - uv).ravel(), 20 * (q[7] - 1), q[8]], np.r_[Rotation.random(random_state=int(rng.integers(1e9))).as_rotvec(), 0, 0, 6, 700.0, 1.0, 0], x_scale=[1, 1, 1, 1, 1, 5, 700, 0.2, 1], max_nfev=200)
            facing = r.x[5] > 2 and r.x[6] > 100
            if facing and (best is None or r.cost < best.cost):
                best = r
        q = best.x
        q[:3] = Rotation.from_rotvec(q[:3]).as_rotvec()
        print(name, 'corners off by', round(float(np.sqrt(2 * best.cost / len(pts))), 2), 'px', np.round(q, 3))
        cols = list(cols)
        shift = 3.0  # so that relative steps work near zero
        for blur in (5, 2.5, 1.5):
            B = {c: cv2.GaussianBlur(M[c].astype(np.float32), (0, 0), blur) for c in cols}

            def res(x):
                r = raster(x * scale, size)
                return np.r_[np.concatenate([(cv2.GaussianBlur(r.get(c, np.zeros((size, size), np.uint8)).astype(np.float32) / 255, (0, 0), blur) - B[c])[::2, ::2].ravel() for c in cols])]
            scale = np.array([1, 1, 1, 1, 1, 5, 700.0, 1, 1])
            q = (least_squares(lambda y: res(y - shift), q / scale + shift, diff_step=5e-4, x_scale=[0.01, 0.01, 0.01, 0.01, 0.01, 0.1, 0.1, 0.01, 0.01], max_nfev=40).x - shift) * scale
        r = raster(q, size)
        both = {c: round(dice(r[c] > 127, M[c] > 0), 3) for c in cols if c in r}
        allm = np.any([M[c] > 0 for c in cols], 0)
        fam = {}
        for f in ('sun', 'pronged', 'cap', 'tab', 'block'):
            rf = raster(q, size, f)
            a = np.any([v > 127 for v in rf.values()], 0)
            near = cv2.dilate(a.astype(np.uint8), np.ones((5, 5))) > 0
            fam[f] = round(dice(a, allm & near), 3)
        total = round(dice(np.any([v > 127 for v in r.values()], 0), allm), 3)
        print(name, 'Dice', total, {k: float(v) for k, v in both.items()}, {k: float(v) for k, v in fam.items()}, 'camera', np.round(q, 3))
        poses[name] = {'q': q.tolist(), 'size': size}
        o = cv2.resize(img, None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC)
        for c, im in r.items():
            cs, _ = cv2.findContours((cv2.resize(im, None, fx=3, fy=3) > 127).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
            cv2.drawContours(o, cs, -1, (255, 0, 255), 1)
        cv2.imwrite(f'{OUT}/pose_{name}.png', o)
    json.dump(poses, open(f'{OUT}/poses.json', 'w'))
