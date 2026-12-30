"""Fits a camera and the latitude of the cap cut to photos of the real ball (dev-assets/masterball/photos).

World: ball of radius 1, +y the north pole, the eight meridian cuts at 45 degrees. A photo gives the pole and the places where
the cuts cross; those start the camera. Then the predicted cut lines are laid on the edges found in the photo.
Run: python tools/masterball/fit.py    (writes fit-out/masterball/cameras.json and lines-*.png)
"""
import json
from pathlib import Path
import cv2
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

ROOT = Path(__file__).resolve().parents[2]
PHOTOS, OUT = ROOT / 'dev-assets/masterball/photos', ROOT / 'fit-out/masterball'
# Crossings in pixels of the photo enlarged to 700 px; index = how many cuts round the pole, anticlockwise seen from above.
PICKS = {
    'tp570-01': dict(pole=(395, 330), cap={0: (343, 590), 1: (532, 543), 2: (630, 375), 3: (585, 187), 4: (420, 80), -3: (230, 125), -2: (130, 293), -1: (175, 485)}, eq={}),
    'tp570-03': dict(pole=(322, 5), cap={0: (337, 233), 1: (515, 187), -1: (157, 217)}, eq={0: (360, 510), 1: (607, 440), -1: (107, 487)}),
    'tp570-04': dict(pole=(333, 105), cap={0: (390, 358), 1: (552, 275), 2: (585, 135), -1: (194, 337), -2: (90, 230), -3: (127, 92)}, eq={0: (420, 605), -1: (157, 575), 1: (643, 487)}),
    'tp570-08': dict(pole=(397, 192), cap={0: (352, 470), 1: (545, 433), 2: (632, 282), 3: (575, 112), -3: (220, 55), -2: (128, 203), -1: (180, 375)}, eq={0: (315, 665), 1: (575, 607), -1: (75, 535)}),
}
S = 700


def point(lat, az):
    """az 0 = towards +z, anticlockwise from above goes to +x."""
    lat, az = np.broadcast_arrays(lat, az)
    return np.stack([np.cos(lat) * np.sin(az), np.sin(lat), np.cos(lat) * np.cos(az)], -1)


def project(cam, P):
    """cam: rotation vector, centre x y, silhouette radius, 1/distance."""
    Q = Rotation.from_rotvec(cam[:3]).apply(P)
    inv = cam[6]
    k = cam[5] * np.sqrt(1 - inv * inv) / (1 - inv * Q[:, 2])
    return np.stack([cam[3] + k * Q[:, 0], cam[4] - k * Q[:, 1]], -1), Q[:, 2] - inv  # visible if > 0


def load(name):
    return cv2.resize(cv2.imread(str(PHOTOS / f'{name}.jpg')), (S, S), interpolation=cv2.INTER_CUBIC)


def silhouette(img):
    fg = (np.abs(img.astype(int) - 255).max(2) > 24).astype(np.uint8)
    pts = np.argwhere(cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)))[:, ::-1]
    return cv2.minEnclosingCircle(cv2.convexHull(pts.astype(np.float32))[:, 0])


def edges(img):
    lab = cv2.cvtColor(cv2.GaussianBlur(img, (0, 0), 1.4), cv2.COLOR_BGR2LAB).astype(np.float32)
    g = np.zeros(img.shape[:2], np.float32)
    for c, w in ((0, 1.0), (1, 1.2), (2, 1.2)):
        g += w * np.hypot(cv2.Sobel(lab[..., c], cv2.CV_32F, 1, 0), cv2.Sobel(lab[..., c], cv2.CV_32F, 0, 1))
    return (g >= cv2.dilate(g, np.ones((5, 5))) - 1e-3) & (g > 26)


LOW = [-10, -10, -10, 0, 0, 100, 0, np.radians(25)]
HIGH = [10, 10, 10, S, S, S, 0.35, np.radians(65)]


def curves(lat):
    """The cut lines; without a latitude, only the seams and the equator."""
    t = np.radians(np.arange(0, 360, 1.0))
    v = np.radians(np.arange(-88, 88.1, 1.0))
    caps = [] if lat is None else [point(lat, t), point(-lat, t)]
    return np.concatenate(caps + [point(0.0, t)] + [point(v, np.radians(45 * k)) for k in range(8)])


def start(name):
    p, img = PICKS[name], load(name)
    (cx, cy), r = silhouette(img)
    idx = [('p', 0, p['pole'])] + [('c', k, v) for k, v in p['cap'].items()] + [('e', k, v) for k, v in p['eq'].items()]
    XY = np.array([v for *_, v in idx], float)

    def res(x):
        lat = {'p': np.pi / 2, 'c': x[7], 'e': 0.0}
        uv, vis = project(x[:7], np.stack([point(lat[a], np.radians(45 * k)) for a, k, _ in idx]))
        # What was seen on the photo cannot lie on the far side.
        return np.concatenate([(uv - XY).ravel(), 200 * np.minimum(vis, 0), [(x[3] - cx) * .5, (x[4] - cy) * .5, (x[5] - r) * .5]])

    best = None
    for tilt in (15, 45, 80):
        for spin in range(0, 360, 45):
            R0 = (Rotation.from_euler('x', tilt, degrees=True) * Rotation.from_euler('y', spin, degrees=True)).as_rotvec()
            s = least_squares(res, [*R0, cx, cy, r, 0.2, np.radians(40)], x_scale=[.1, .1, .1, 5, 5, 5, .05, .05], bounds=(LOW, HIGH))
            if best is None or s.cost < best.cost:
                best = s
    return img, best, (cx, cy, r)


def sample(D, uv):
    return np.clip(cv2.remap(D, uv[:, 0].astype(np.float32), uv[:, 1].astype(np.float32), cv2.INTER_LINEAR, borderValue=8), 0, 8).reshape(-1)


def refine(img, x0, sil, cap=True):
    D = cv2.distanceTransform((~edges(img)).astype(np.uint8), cv2.DIST_L2, 5)

    def res(x):
        uv, vis = project(x[:7], curves(x[7] if cap else None))
        w = np.clip(vis / 0.25, 0, 1)  # the rim of the ball counts less
        return np.concatenate([sample(D, uv) * w, [2 * (x[3] - sil[0]), 2 * (x[4] - sil[1]), 2 * (x[5] - sil[2])]])

    s = least_squares(res, x0, loss='soft_l1', f_scale=1.5, x_scale=[.1, .1, .1, 5, 5, 5, .05, .05], diff_step=1e-4, bounds=(LOW, HIGH))
    uv, vis = project(s.x[:7], curves(s.x[7] if cap else None))
    d = sample(D, uv)[vis > .1]
    return s.x, float(np.median(d)), float(d.mean())


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    cams = {}
    for name in PICKS:
        img, s, sil = start(name)
        rms = np.sqrt(np.mean(s.fun[:2 * (1 + len(PICKS[name]['cap']) + len(PICKS[name]['eq']))] ** 2))
        x, med, mean = refine(img, s.x, sil)
        print(f'{name}: picks rms {rms:.1f} px, cap {np.degrees(s.x[7]):.2f} deg | lines: cap {np.degrees(x[7]):.2f} deg, median {med:.2f} mean {mean:.2f} px, 1/D {x[6]:.3f}, r {x[5]:.0f}', flush=True)
        # For the layover: a camera that knows nothing of the caps.
        free, *_ = refine(img, x, sil, cap=False)
        cams[name] = dict(cam=free[:7].tolist(), cap=float(np.degrees(x[7])))
        view = img.copy()
        uv, vis = project(x[:7], curves(x[7]))
        for (u, v), ok in zip(uv, vis):
            if ok > 0:
                cv2.circle(view, (round(u), round(v)), 1, (255, 255, 255), -1)
        cv2.imwrite(str(OUT / f'lines-{name}.png'), view)
    (OUT / 'cameras.json').write_text(json.dumps(cams, indent=1))
