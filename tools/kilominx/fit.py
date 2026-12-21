"""Fit the Kilominx's cut surface to photos of a ShengShou Kilominx.

Every cut is a surface of revolution about a face axis (it has to be, or the face could not turn). On the
face in view, the cut of a neighbouring face is a curve symmetric about the direction to their shared edge.
Four families of surfaces are tried:

    cone    a cone from the puzzle's centre, half-angle theta                       (1 number)
    cone2   a cone whose apex is slid to `a` along the axis                         (2 numbers)
    sphere  a sphere centred on the axis (a circle on the face: centre s, radius r)  (2 numbers)
    plane   a plane, as on the Megaminx (a straight line on the face)               (1 number, the control)
    coneM   the cone from the centre that passes through the edge midpoints         (0 numbers)
    sphereM a sphere on the axis through the edge midpoints, centre s on the face   (1 number)

The last two are the physical case: the two cuts at the ends of an edge touch at its middle and no more.

A corner sticker is what lies inside both neighbouring cuts and inside the face's own edges, pulled in by a
margin (one from the face's edges, one from the cuts) with rounded corners. For each photo a homography
carries the face onto the picture; it and the numbers above are solved together by least squares on the
sticker mask, with a weak pull towards the hand-picked corners of the face.

    python -I tools/kilominx/fit.py                    # every family: k02 and k01 together, and each photo alone
    python -I tools/kilominx/fit.py all coneM,sphereM  # some families only

Photos in dev-assets/kilominx/photos (docs/kilominx.md lists them); results in fit-out/kilominx/.
Lengths are in units of the dodecahedron's inradius.
"""

import json
import os
import sys

import cv2
import numpy as np
from scipy.optimize import least_squares

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PHOTOS = os.path.join(ROOT, 'dev-assets', 'kilominx', 'photos')
OUT = os.path.join(ROOT, 'fit-out', 'kilominx')

PHI = (1 + 5**0.5) / 2
APOTHEM = 1 / PHI  # the face pentagon's inradius when the solid's is 1
RC = APOTHEM / np.cos(np.pi / 5)
ALPHA = np.arccos(1 / 5**0.5)  # angle between neighbouring face normals
# the face, x right and y down on the page: vertices clockwise from the top one, edge k from vertex k to k+1
PENT = np.array([[RC * np.sin(2 * np.pi * k / 5), -RC * np.cos(2 * np.pi * k / 5)] for k in range(5)])
EDGE_N = np.array([[np.sin(2 * np.pi * k / 5 + np.pi / 5), -np.cos(2 * np.pi * k / 5 + np.pi / 5)] for k in range(5)])
MID = APOTHEM * np.array([np.cos(2 * np.pi / 5), np.sin(2 * np.pi / 5)])  # midpoint of the next edge, in a cut's frame

# the angle from a face axis to the middle of an edge one face away: where the two cuts at its ends touch
THETA_MID = np.arccos((np.cos(ALPHA) + MID[0] * np.sin(ALPHA)) / np.sqrt(1 + MID @ MID))

# each photo: working width, the sticker colour test (OpenCV HSV), the face's five corners (original pixels,
# clockwise on the page) and boxes to ignore (the shop's watermark)
WHITE = lambda h, s, v: (v > 150) & (s < 70)
ORANGE = lambda h, s, v: ((h >= 3) & (h <= 22)) & (s > 150) & (v > 120)
ANY = lambda h, s, v: (v > 105) & ((s > 70) | (v > 150))
PHOTO_SET = {
    'k02': dict(width=1000, test=WHITE, verts=[(1018, 319), (1687, 666), (1450, 1320), (600, 1320), (353, 700)]),
    'k01': dict(width=1000, test=WHITE, verts=[(950, 1233), (2210, 1233), (2354, 2213), (1444, 2798), (573, 2150)]),
    'k10': dict(width=900, test=ORANGE, verts=[(543, 532), (1216, 526), (1388, 1043), (842, 1383), (284, 1055)],
                ignore=[(270, 740, 1390, 900)]),
    'k09': dict(width=900, test=ANY, verts=[(532, 490), (1144, 484), (1288, 1024), (808, 1372), (382, 1042)],
                ignore=[(270, 735, 1390, 900)]),
}
FIT_PHOTOS = ('k02', 'k01')
HELD_OUT = ('k10', 'k09')


def load(name):
    cfg = PHOTO_SET[name]
    im = cv2.imread(os.path.join(PHOTOS, name + '.jpg'))
    sc = cfg['width'] / im.shape[1]
    im = cv2.resize(im, None, fx=sc, fy=sc, interpolation=cv2.INTER_AREA)
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(np.int32)
    mask = cfg['test'](hsv[..., 0], hsv[..., 1], hsv[..., 2]).astype(np.uint8)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    verts = np.array(cfg['verts'], float) * sc
    # only the face itself counts: its picked outline, slightly inset so the neighbouring faces stay out
    roi = np.zeros_like(mask)
    centre = verts.mean(axis=0)
    cv2.fillPoly(roi, [np.round(centre + (verts - centre) * 0.99).astype(np.int32)], 1)
    for x0, y0, x1, y1 in cfg.get('ignore', []):
        roi[int(y0 * sc):int(y1 * sc), int(x0 * sc):int(x1 * sc)] = 0
    return im, mask, roi, verts


def project(H, pts):
    p = np.c_[pts, np.ones(len(pts))] @ H.T
    return p[:, :2] / p[:, 2:3]


def cut_distance(family, p, x, y):
    """Signed distance on the face to the neighbouring face's cut, positive on that face's side.
    x runs towards the shared edge from the face's centre, y along it."""
    if family == 'plane':
        return x - p[0]
    if family == 'sphere':
        s, r = p
        return r - np.hypot(x - s, y)
    if family == 'sphereM':
        return np.hypot(p[0] - MID[0], MID[1]) - np.hypot(x - p[0], y)
    if family == 'coneM':
        a, theta = 0.0, THETA_MID
    else:
        a, theta = (0.0, p[0]) if family == 'cone' else (p[0], p[1])
    ca, sa = np.cos(ALPHA), np.sin(ALPHA)
    h = ca + x * sa - a  # along the axis from the apex
    q = np.sqrt(np.maximum(1 + x * x + y * y - 2 * a * (ca + x * sa) + a * a, 1e-12))
    f = h / q - np.cos(theta)
    gx = sa / q - h * (x - a * sa) / q**3
    gy = -h * y / q**3
    return f / np.maximum(np.hypot(gx, gy), 1e-9)


def sticker_sdf(family, cut, margins, u):
    """Signed distance to the nearest of the five corner stickers at face points u (positive inside)."""
    m_out, m_cut, radius = margins
    edge = APOTHEM - u @ EDGE_N.T - m_out  # (n, 5)
    cuts = np.stack(
        [cut_distance(family, cut, u @ e, u @ np.array([-e[1], e[0]])) for e in EDGE_N], axis=1
    ) - m_cut
    best = np.full(len(u), -1.0)
    for k in range(5):
        a, b = (k - 1) % 5, k
        d = np.stack([edge[:, a], edge[:, b], cuts[:, a], cuts[:, b]], axis=1)
        short = np.maximum(radius - d, 0)
        norm = np.sqrt((short**2).sum(axis=1))
        sd = np.where(norm > 0, radius - norm, d.min(axis=1))
        best = np.maximum(best, sd)
    return best


START = {
    'cone': [np.radians(56.5)],
    'cone2': [0.0, np.radians(56.5)],
    'sphere': [1.2, 1.15],
    'plane': [0.19],
    'coneM': [],
    'sphereM': [1.5],
}
MARGINS0 = [0.04, 0.02, 0.05]
SCALE = {'cone': [0.01], 'cone2': [0.1, 0.02], 'sphere': [0.05, 0.05], 'plane': [0.02], 'coneM': [], 'sphereM': [0.1]}
LOW = {'cone': [0.8], 'cone2': [-3.0, 0.3], 'sphere': [0.3, 0.2], 'plane': [0.0], 'coneM': [], 'sphereM': [0.5]}
HIGH = {'cone': [1.1], 'cone2': [0.8, 1.55], 'sphere': [8.0, 8.0], 'plane': [0.5], 'coneM': [], 'sphereM': [8.0]}


class Photo:
    def __init__(self, name, samples=14000):
        self.name = name
        self.im, self.mask, self.roi, self.verts = load(name)
        H0, _ = cv2.findHomography(PENT, self.verts)
        self.H0 = H0 / H0[2, 2]
        ys, xs = np.nonzero(self.roi)
        stride = max(1, int(round(np.sqrt(len(xs) / samples))))
        keep = (xs % stride == 0) & (ys % stride == 0)
        self.pix = np.c_[xs[keep], ys[keep]].astype(float)
        self.target = cv2.GaussianBlur(self.mask.astype(np.float32), (0, 0), 1.2)[ys[keep], xs[keep]].astype(float)
        self.cache = {}
        self.size = np.linalg.norm(self.verts - self.verts.mean(axis=0), axis=1).mean() / RC  # pixels per unit

    def H(self, d):
        """The homography: a correction d (8 numbers, of order 0.01) applied before H0."""
        D = np.array([[1 + d[0], d[1], d[2]], [d[3], 1 + d[4], d[5]], [d[6], d[7], 1]])
        return self.H0 @ D

    def model(self, d, family, cut, margins, pix=None, blur=1.6):
        pix = self.pix if pix is None else pix
        u = project(np.linalg.inv(self.H(d)), pix)
        sd = sticker_sdf(family, cut, margins, u)
        return np.clip(0.5 + sd * self.size / blur, 0, 1)

    def dice(self, d, family, cut, margins):
        ys, xs = np.nonzero(self.roi)
        pix = np.c_[xs, ys].astype(float)
        a = self.model(d, family, cut, margins, pix, 1.0) > 0.5
        b = self.mask[ys, xs] > 0
        return 2 * (a & b).sum() / (a.sum() + b.sum())


def solve(photos, family):
    """One cut surface and one set of margins for all the photos, one homography each."""
    nc = len(START[family])
    x0 = np.r_[START[family], MARGINS0, np.zeros(8 * len(photos))]
    lo = np.r_[LOW[family], 0.0, 0.0, 0.005, np.full(8 * len(photos), -0.3)]
    hi = np.r_[HIGH[family], 0.12, 0.08, 0.15, np.full(8 * len(photos), 0.3)]
    xs = np.r_[SCALE[family], 0.01, 0.01, 0.02, np.full(8 * len(photos), 0.01)]

    def residuals(x):
        cut, margins = x[:nc], x[nc:nc + 3]
        out = []
        for i, p in enumerate(photos):
            d = x[nc + 3 + 8 * i:nc + 11 + 8 * i]
            key = (family, cut.tobytes(), margins.tobytes(), d.tobytes())
            res = p.cache.get(key)
            if res is None:
                if len(p.cache) > 200:
                    p.cache.clear()
                res = p.cache[key] = (p.model(d, family, cut, margins) - p.target)
            out.append(res * (100 / np.sqrt(len(res))))
            # the hand-picked corners are good to a few percent of the face
            out.append((project(p.H(d), PENT) - p.verts).ravel() / (0.03 * p.size))
        return np.concatenate(out)

    if len(photos) > 1:
        for i, p in enumerate(photos):
            alone = solve([p], family)
            x0[nc + 3 + 8 * i:nc + 11 + 8 * i] = alone['d'][p.name]
            if i == 0:
                x0[:nc + 3] = np.r_[alone['cut'], alone['margins']]
    best = None
    # two starting depths, so the answer does not hang on the first guess
    for nudge in ((0.0, 1.0) if len(photos) == 1 else (0.0,)):
        start = x0.copy()
        if nudge and family in ('cone', 'cone2'):
            start[nc - 1] -= np.radians(2)
        if nudge and family == 'sphere':
            start[:2] = [0.8, 0.78]
        if nudge and family == 'sphereM':
            start[0] = 0.9
        sol = least_squares(residuals, np.clip(start, lo, hi), bounds=(lo, hi), x_scale=xs, loss='soft_l1', f_scale=0.5,
                            diff_step=1e-6, max_nfev=80, ftol=1e-6, xtol=1e-6)
        if best is None or sol.cost < best.cost:
            best = sol
    cut, margins = best.x[:nc], best.x[nc:nc + 3]
    ds = [best.x[nc + 3 + 8 * i:nc + 11 + 8 * i] for i in range(len(photos))]
    return dict(
        cut=cut.tolist(),
        margins=margins.tolist(),
        cost=float(best.cost),
        dice={p.name: float(p.dice(d, family, cut, margins)) for p, d in zip(photos, ds)},
        H={p.name: p.H(d).tolist() for p, d in zip(photos, ds)},
        d={p.name: d.tolist() for p, d in zip(photos, ds)},
    )


def describe(family, r):
    """Where the fitted curve runs on the face: nearest the centre, and how far it misses the edge midpoint."""
    cut = np.array(r['cut'])
    xs = np.linspace(-0.3, 0.6, 9001)
    d = cut_distance(family, cut, xs, np.zeros_like(xs))
    nearest = xs[np.argmax(d >= 0)]
    at_mid = cut_distance(family, cut, np.array([MID[0]]), np.array([MID[1]]))[0]
    nums = ' '.join(f'{v:.4f}' for v in cut)
    if family.startswith('cone') and len(cut):
        nums += f' (theta {np.degrees(cut[-1]):.2f} deg)'
    m = r['margins']
    return (f'{family:7s} [{nums}] margins edge {m[0]:.3f} cut {m[1]:.3f} radius {m[2]:.3f} | '
            f'curve passes {nearest:.3f} from the centre, {at_mid:+.3f} past the edge midpoint | cost {r["cost"]:.1f} dice '
            + ' '.join(f'{k} {v:.3f}' for k, v in r['dice'].items()))


def main():
    os.makedirs(OUT, exist_ok=True)
    mode = sys.argv[1] if len(sys.argv) > 1 else 'all'
    families = sys.argv[2].split(',') if len(sys.argv) > 2 else list(START)
    names = FIT_PHOTOS + HELD_OUT
    photos = {n: Photo(n) for n in names}
    for n, p in photos.items():
        m = p.im.copy()
        m[(p.mask > 0) & (p.roi > 0)] = (255, 0, 255)
        cv2.imwrite(os.path.join(OUT, f'mask_{n}.png'), m)
    path = os.path.join(OUT, 'fit.json')
    results = json.load(open(path, encoding='utf-8')) if os.path.exists(path) else {}
    if mode == 'all':
        for family in families:
            results[family] = {}
            sets = [('both', FIT_PHOTOS)] + [(n, (n,)) for n in names]
            for label, group in sets:
                r = solve([photos[n] for n in group], family)
                results[family][label] = r
                print(f'{label:5s} ' + describe(family, r), flush=True)
                json.dump(results, open(path, 'w', encoding='utf-8'), indent=1)


if __name__ == '__main__':
    main()
