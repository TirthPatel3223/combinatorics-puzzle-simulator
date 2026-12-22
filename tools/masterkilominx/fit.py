"""Fit the Master Kilominx's two cut surfaces to photos of a ShengShou Master Kilominx.

Every face has two cuts about its axis: an outer one near the face (the thin face layer) and an inner one
that goes deep (the Kilominx's own cut). Every cut is a surface of revolution, or the face could not turn.
On the face in view the cut of a neighbouring face is a curve symmetric about the direction to their
shared edge. The families tried, per cut:

    cone    a cone from the puzzle's centre, half-angle theta                       (1 number)
    plane   a plane, as on the Gigaminx (a straight line on the face)               (1 number)
    coneM   inner cut only: the cone from the centre through the edge middles       (0 numbers)

With a cone or a plane for each cut, and the margins of the stickers, a homography per photo carries the
face onto the picture; all of them are solved together by least squares on the sticker mask, with a weak
pull towards the hand-picked corners of the face.

The face has 20 stickers: at each of its five vertices a corner, two wings (one along each edge) and a
centre. A sticker is what lies on the right side of the cuts of its two neighbouring faces and inside the
face's edges, pulled in by a margin (one from the face's edges, one from the cuts) with rounded corners.

    python -I tools/masterkilominx/fit.py                      # every family, on the two fit photos
    python -I tools/masterkilominx/fit.py cone+coneM           # some families only

Photos in dev-assets/master-kilominx/photos (docs/master-kilominx.md lists them); results in
fit-out/master-kilominx/. Lengths are in units of the dodecahedron's inradius.
"""

import json
import os
import sys

import cv2
import numpy as np
from scipy.optimize import least_squares

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PHOTOS = os.path.join(ROOT, 'dev-assets', 'master-kilominx', 'photos')
OUT = os.path.join(ROOT, 'fit-out', 'master-kilominx')

PHI = (1 + 5**0.5) / 2
APOTHEM = 1 / PHI  # the face pentagon's inradius when the solid's is 1
RC = APOTHEM / np.cos(np.pi / 5)
ALPHA = np.arccos(1 / 5**0.5)  # angle between neighbouring face normals
# the face as the photos show it, point down: x right and y down, vertices clockwise from the top left one;
# edge k runs from vertex k to vertex k + 1, so edge 0 is the top edge
PENT = np.array([[RC * np.sin(a), -RC * np.cos(a)] for a in np.radians([-36, 36, 108, 180, 252])])
EDGE_N = np.array([[np.sin(a), -np.cos(a)] for a in np.radians([0, 72, 144, 216, 288])])
MID = APOTHEM * np.array([np.cos(2 * np.pi / 5), np.sin(2 * np.pi / 5)])  # midpoint of the next edge, in a cut's frame

# the angle from a face axis to the middle of an edge one face away: where the two cuts at its ends touch
THETA_MID = np.arccos((np.cos(ALPHA) + MID[0] * np.sin(ALPHA)) / np.sqrt(1 + MID @ MID))

# each photo: working width, the sticker colour test (OpenCV HSV), the face's five corners (original pixels,
# clockwise from the top left) and boxes to ignore (the shops' watermarks)
WHITE = lambda h, s, v: (v > 150) & (s < 70)
LIME = lambda h, s, v: (h >= 22) & (h <= 45) & (s > 140) & (v > 140)
PHOTO_SET = {
    'k00': dict(width=1100, test=WHITE, verts=[(840, 1244), (1909, 1220), (2180, 2224), (1279, 2927), (351, 2253)]),
    'k01': dict(width=1100, test=WHITE, verts=[(1037, 543), (2503, 539), (3022, 1925), (1695, 2918), (458, 1925)]),
    'k03': dict(width=1000, test=WHITE, verts=[(315, 322), (679, 317), (760, 644), (498, 846), (209, 635)],
                ignore=[(150, 440, 850, 550)]),
    'k04': dict(width=2000, test=LIME, verts=[(631, 165), (754, 165), (782, 283), (681, 342), (584, 280)],
                ignore=[(560, 268, 800, 290)]),
}
FIT_PHOTOS = ('k00', 'k01')
HELD_OUT = ('k03', 'k04')


def load(name):
    cfg = PHOTO_SET[name]
    im = cv2.imread(os.path.join(PHOTOS, name + '.jpg'))
    sc = cfg['width'] / im.shape[1]
    im = cv2.resize(im, None, fx=sc, fy=sc, interpolation=cv2.INTER_AREA if sc < 1 else cv2.INTER_CUBIC)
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
    theta = THETA_MID if family == 'coneM' else p[0]
    ca, sa = np.cos(ALPHA), np.sin(ALPHA)
    h = ca + x * sa  # along the axis from the apex
    q = np.sqrt(1 + x * x + y * y)
    f = h / q - np.cos(theta)
    gx = sa / q - h * x / q**3
    gy = -h * y / q**3
    return f / np.maximum(np.hypot(gx, gy), 1e-9)


def rounded(d, radius):
    """Signed distance to the intersection of half-planes (columns of d), its corners rounded."""
    short = np.maximum(radius - d, 0)
    norm = np.sqrt((short**2).sum(axis=1))
    return np.where(norm > 0, radius - norm, d.min(axis=1))


def sticker_sdf(families, outer, inner, margins, u):
    """Signed distance to the nearest of the face's 20 stickers at face points u (positive inside)."""
    m_out, m_cut, radius = margins
    edge = APOTHEM - u @ EDGE_N.T - m_out  # (n, 5)
    o, i = (
        np.stack([cut_distance(f, p, u @ e, u @ np.array([-e[1], e[0]])) for e in EDGE_N], axis=1)
        for f, p in zip(families, (outer, inner))
    )
    best = np.full(len(u), -1.0)
    for k in range(5):
        a, b = (k - 1) % 5, k  # the two edges at vertex k
        parts = (
            [edge[:, a], edge[:, b], o[:, a] - m_cut, o[:, b] - m_cut],  # corner
            [edge[:, b], o[:, b] - m_cut, -o[:, a] - m_cut, i[:, a] - m_cut],  # wing on edge b
            [edge[:, a], o[:, a] - m_cut, -o[:, b] - m_cut, i[:, b] - m_cut],  # wing on edge a
            [-o[:, a] - m_cut, -o[:, b] - m_cut, i[:, a] - m_cut, i[:, b] - m_cut],  # centre
        )
        for d in parts:
            best = np.maximum(best, rounded(np.stack(d, axis=1), radius))
    return best


START = {'cone': None, 'plane': None, 'coneM': []}
# per cut (outer, inner): start, scale, low, high
NUMBERS = {
    ('cone', 0): (np.radians(43), 0.01, 0.55, 0.9),
    ('plane', 0): (0.37, 0.01, 0.2, 0.55),
    ('cone', 1): (np.radians(58), 0.01, 0.85, 1.1),
    ('plane', 1): (0.19, 0.01, 0.0, 0.3),
}
MARGINS0 = [0.04, 0.015, 0.03]
FAMILIES = ['cone+coneM', 'cone+cone', 'cone+plane', 'plane+coneM', 'plane+cone', 'plane+plane']


class Photo:
    def __init__(self, name, samples=22000):
        self.name = name
        self.im, self.mask, self.roi, self.verts = load(name)
        H0, _ = cv2.findHomography(PENT, self.verts)
        self.H0 = H0 / H0[2, 2]
        ys, xs = np.nonzero(self.roi)
        stride = max(1, int(round(np.sqrt(len(xs) / samples))))
        keep = (xs % stride == 0) & (ys % stride == 0)
        self.pix = np.c_[xs[keep], ys[keep]].astype(float)
        self.target = cv2.GaussianBlur(self.mask.astype(np.float32), (0, 0), 1.2)[ys[keep], xs[keep]].astype(float)
        self.size = np.linalg.norm(self.verts - self.verts.mean(axis=0), axis=1).mean() / RC  # pixels per unit

    def H(self, d):
        """The homography: a correction d (8 numbers, of order 0.01) applied before H0."""
        D = np.array([[1 + d[0], d[1], d[2]], [d[3], 1 + d[4], d[5]], [d[6], d[7], 1]])
        return self.H0 @ D

    def model(self, d, families, outer, inner, margins, pix=None, blur=1.6):
        pix = self.pix if pix is None else pix
        u = project(np.linalg.inv(self.H(d)), pix)
        sd = sticker_sdf(families, outer, inner, margins, u)
        return np.clip(0.5 + sd * self.size / blur, 0, 1)

    def dice(self, d, families, outer, inner, margins):
        ys, xs = np.nonzero(self.roi)
        pix = np.c_[xs, ys].astype(float)
        a = self.model(d, families, outer, inner, margins, pix, 1.0) > 0.5
        b = self.mask[ys, xs] > 0
        return 2 * (a & b).sum() / (a.sum() + b.sum())


def solve(photos, family):
    """One pair of cut surfaces and one set of margins for all the photos, one homography each."""
    families = family.split('+')
    nums = [NUMBERS.get((f, i)) for i, f in enumerate(families)]
    counts = [0 if n is None else 1 for n in nums]
    nc = sum(counts)
    used = [n for n in nums if n is not None]

    def split(x):
        cut = iter(x[:nc])
        outer = [next(cut)] if counts[0] else []
        inner = [next(cut)] if counts[1] else []
        return np.array(outer), np.array(inner), x[nc:nc + 3]

    x0 = np.r_[[n[0] for n in used], MARGINS0, np.zeros(8 * len(photos))]
    lo = np.r_[[n[2] for n in used], 0.0, 0.0, 0.003, np.full(8 * len(photos), -0.3)]
    hi = np.r_[[n[3] for n in used], 0.1, 0.06, 0.12, np.full(8 * len(photos), 0.3)]
    xs = np.r_[[n[1] for n in used], 0.005, 0.005, 0.01, np.full(8 * len(photos), 0.01)]

    def residuals(x, group):
        outer, inner, margins = split(x)
        out = []
        for i, p in enumerate(group):
            d = x[nc + 3 + 8 * i:nc + 11 + 8 * i]
            res = p.model(d, families, outer, inner, margins) - p.target
            out.append(res * (100 / np.sqrt(len(res))))
            # the hand-picked corners are good to a few percent of the face
            out.append((project(p.H(d), PENT) - p.verts).ravel() / (0.03 * p.size))
        return np.concatenate(out)

    def run(start, group, bounds_lo, bounds_hi, scales):
        return least_squares(residuals, np.clip(start, bounds_lo, bounds_hi), args=(group,), bounds=(bounds_lo, bounds_hi),
                             x_scale=scales, loss='soft_l1', f_scale=0.5, diff_step=1e-6, max_nfev=80, ftol=1e-6, xtol=1e-6)

    if len(photos) > 1:
        for i, p in enumerate(photos):
            one = nc + 3 + 8
            alone = run(x0[:one], [p], lo[:one], hi[:one], xs[:one])
            x0[nc + 3 + 8 * i:nc + 11 + 8 * i] = alone.x[nc + 3:]
            if i == 0:
                x0[:nc + 3] = alone.x[:nc + 3]
    best = run(x0, photos, lo, hi, xs)
    outer, inner, margins = split(best.x)
    ds = [best.x[nc + 3 + 8 * i:nc + 11 + 8 * i] for i in range(len(photos))]
    return dict(
        outer=outer.tolist(),
        inner=inner.tolist(),
        margins=margins.tolist(),
        cost=float(best.cost),
        dice={p.name: float(p.dice(d, families, outer, inner, margins)) for p, d in zip(photos, ds)},
        H={p.name: p.H(d).tolist() for p, d in zip(photos, ds)},
    )


def describe(family, r):
    def cut(kind, nums):
        if kind == 'coneM':
            return f'coneM({np.degrees(THETA_MID):.2f})'
        return f'cone({np.degrees(nums[0]):.2f})' if kind == 'cone' else f'plane({nums[0]:.4f})'

    o, i = family.split('+')
    m = r['margins']
    return (f'{family:11s} outer {cut(o, r["outer"])} inner {cut(i, r["inner"])} margins edge {m[0]:.3f} cut {m[1]:.3f} '
            f'radius {m[2]:.3f} | cost {r["cost"]:.1f} dice ' + ' '.join(f'{k} {v:.3f}' for k, v in r['dice'].items()))


def main():
    os.makedirs(OUT, exist_ok=True)
    families = sys.argv[1].split(',') if len(sys.argv) > 1 else FAMILIES
    names = FIT_PHOTOS + HELD_OUT
    photos = {n: Photo(n) for n in names}
    for n, p in photos.items():
        m = p.im.copy()
        m[(p.mask > 0) & (p.roi > 0)] = (255, 0, 255)
        cv2.imwrite(os.path.join(OUT, f'mask_{n}.png'), m)
    path = os.path.join(OUT, 'fit.json')
    results = json.load(open(path, encoding='utf-8')) if os.path.exists(path) else {}
    for family in families:
        results[family] = {}
        for label, group in [('both', FIT_PHOTOS)] + [(n, (n,)) for n in names]:
            r = solve([photos[n] for n in group], family)
            results[family][label] = r
            print(f'{label:5s} ' + describe(family, r), flush=True)
            json.dump(results, open(path, 'w', encoding='utf-8'), indent=1)


if __name__ == '__main__':
    main()
