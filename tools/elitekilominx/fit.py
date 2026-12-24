"""Fit the Elite Kilominx's three cut surfaces to photos of a ShengShou Elite Kilominx.

The Master Kilominx's fit (tools/masterkilominx/fit.py) with one more cut. Every face has three cuts about
its axis: two near the face (its first and second layers) and an inner one that goes deep (the Kilominx's
own cut). On the face in view the cut of a neighbouring face is a curve symmetric about the direction to
their shared edge. The families tried, per cut:

    cone    a cone from the puzzle's centre, half-angle theta                       (1 number)
    plane   a plane, as on the Teraminx (a straight line on the face)               (1 number)
    coneM   inner cut only: the cone from the centre through the edge middles       (0 numbers)

With the margins of the stickers and a homography per photo, all are solved together by least squares on the
sticker mask, with a weak pull towards the hand-picked corners of the face. The face has 45 stickers: a 3x3
block at each of its five vertices, whose rows and columns are the layers of the two neighbouring faces there.

    python -I tools/elitekilominx/fit.py                          # every family, on the two fit photos
    python -I tools/elitekilominx/fit.py plane+plane+coneM each   # one family, also on each photo alone

Photos in dev-assets/elite-kilominx/photos (docs/elite-kilominx.md lists them); results in
fit-out/elite-kilominx/. Lengths are in units of the dodecahedron's inradius.
"""

import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor

for v in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS'):
    os.environ.setdefault(v, '1')

import cv2  # noqa: E402
import numpy as np  # noqa: E402
from scipy.optimize import least_squares  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PHOTOS = os.path.join(ROOT, 'dev-assets', 'elite-kilominx', 'photos')
OUT = os.path.join(ROOT, 'fit-out', 'elite-kilominx')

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
# clockwise) and boxes to ignore (the shops' watermarks)
WHITE = lambda h, s, v: (v > 150) & (s < 70)
LIME = lambda h, s, v: (h >= 35) & (h <= 75) & (s > 110) & (v > 110)
BLUE = lambda h, s, v: (h >= 85) & (h <= 112) & (s > 50) & (v > 120)
PHOTO_SET = {
    'k00': dict(width=1100, test=WHITE, verts=[(725, 1345), (1953, 1260), (2289, 2345), (1416, 3145), (468, 2400)]),
    'k01': dict(width=1100, test=WHITE, verts=[(1007, 585), (2314, 590), (2888, 1723), (1835, 2400), (636, 1754)]),
    'k02': dict(width=1100, test=WHITE, verts=[(1471, 1372), (653, 1372), (432, 674), (1044, 235), (1698, 679)]),
    'p03': dict(width=1000, test=WHITE, verts=[(305, 270), (666, 269), (763, 602), (500, 813), (235, 599)],
                ignore=[(0, 440, 1000, 560)]),
    'p02': dict(width=1000, test=LIME, verts=[(344, 276), (707, 276), (769, 625), (498, 822), (230, 618)],
                ignore=[(0, 440, 1000, 560)]),
    'c00': dict(width=3000, test=BLUE, verts=[(592, 150.5), (722, 150.5), (759, 269), (660, 339), (562, 270)],
                ignore=[(550, 283, 780, 318)]),
}
FIT_PHOTOS = ('k00', 'k01')
HELD_OUT = ('k02', 'p03', 'p02', 'c00')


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
        return x - p
    theta = THETA_MID if family == 'coneM' else p
    ca, sa = np.cos(ALPHA), np.sin(ALPHA)
    h = ca + x * sa  # along the axis from the apex
    q = np.sqrt(1 + x * x + y * y)
    f = h / q - np.cos(theta)
    gx = sa / q - h * x / q**3
    gy = -h * y / q**3
    return f / np.maximum(np.hypot(gx, gy), 1e-9)


def rounded(d, radius):
    """Signed distance to the intersection of half-planes (d, one per first index), its corners rounded."""
    short = np.maximum(radius - d, 0)
    norm = np.sqrt((short**2).sum(axis=0))
    return np.where(norm > 0, radius - norm, d.min(axis=0))


def sticker_sdf(families, cuts, margins, u):
    """Signed distance to the nearest of the face's 45 stickers at face points u (positive inside)."""
    m_out, m_cut, radius = margins
    # bound[r][e]: inside boundary r of edge e's layers (0 the edge itself, 1 to 3 its cuts)
    edge = APOTHEM - u @ EDGE_N.T
    line = [
        np.stack([cut_distance(f, p, u @ e, u @ np.array([-e[1], e[0]])) for e in EDGE_N], axis=1)
        for f, p in zip(families, cuts)
    ]
    # row r of edge e lies short of boundary r and beyond boundary r + 1
    short = [edge - m_out] + [-c - m_cut for c in line[:2]]
    beyond = [c - m_cut for c in line]
    best = np.full(len(u), -1.0)
    for k in range(5):
        a, b = (k - 1) % 5, k  # the two edges at vertex k
        for i in range(3):
            for j in range(3):
                d = np.stack([short[i][:, a], beyond[i][:, a], short[j][:, b], beyond[j][:, b]])
                best = np.maximum(best, rounded(d, radius))
    return best


# per cut: start, scale, low, high
NUMBERS = {
    ('cone', 0): (np.radians(39), 0.01, 0.5, 0.8),
    ('plane', 0): (0.453, 0.01, 0.36, 0.56),
    ('cone', 1): (np.radians(46.5), 0.01, 0.7, 0.93),
    ('plane', 1): (0.305, 0.01, 0.22, 0.4),
    ('cone', 2): (np.radians(58), 0.01, 0.94, 1.1),
    ('plane', 2): (0.19, 0.01, 0.0, 0.3),
}
MARGINS0 = [0.035, 0.018, 0.03]
FAMILIES = [f'{a}+{b}+{c}' for a in ('plane', 'cone') for b in ('plane', 'cone') for c in ('coneM', 'cone', 'plane')]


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
        self.size = np.linalg.norm(self.verts - self.verts.mean(axis=0), axis=1).mean() / RC  # pixels per unit

    def H(self, d):
        """The homography: a correction d (8 numbers, of order 0.01) applied before H0."""
        D = np.array([[1 + d[0], d[1], d[2]], [d[3], 1 + d[4], d[5]], [d[6], d[7], 1]])
        return self.H0 @ D

    def model(self, d, families, cuts, margins, pix=None, blur=2.5):
        pix = self.pix if pix is None else pix
        u = project(np.linalg.inv(self.H(d)), pix)
        return np.clip(0.5 + sticker_sdf(families, cuts, margins, u) * self.size / blur, 0, 1)

    def dice(self, d, families, cuts, margins):
        ys, xs = np.nonzero(self.roi)
        a = self.model(d, families, cuts, margins, np.c_[xs, ys].astype(float), 1.0) > 0.5
        b = self.mask[ys, xs] > 0
        return 2 * (a & b).sum() / (a.sum() + b.sum())


def solve(photos, family):
    """One set of cut surfaces and margins for all the photos, one homography each."""
    families = family.split('+')
    nums = [NUMBERS.get((f, i)) for i, f in enumerate(families)]
    used = [n for n in nums if n is not None]
    nc = len(used)

    def split(x):
        cut = iter(x[:nc])
        return [None if n is None else next(cut) for n in nums], x[nc:nc + 3]

    x0 = np.r_[[n[0] for n in used], MARGINS0, np.zeros(8 * len(photos))]
    lo = np.r_[[n[2] for n in used], 0.0, 0.0, 0.003, np.full(8 * len(photos), -0.3)]
    hi = np.r_[[n[3] for n in used], 0.1, 0.06, 0.1, np.full(8 * len(photos), 0.3)]
    xs = np.r_[[n[1] for n in used], 0.005, 0.005, 0.01, np.full(8 * len(photos), 0.01)]

    def residuals(x, group, blur):
        cuts, margins = split(x)
        out = []
        for i, p in enumerate(group):
            d = x[nc + 3 + 8 * i:nc + 11 + 8 * i]
            res = p.model(d, families, cuts, margins, blur=blur) - p.target
            out.append(res * (100 / np.sqrt(len(res))))
            # the hand-picked corners are good to a few percent of the face
            out.append((project(p.H(d), PENT) - p.verts).ravel() / (0.03 * p.size))
        return np.concatenate(out)

    def run(start, group, n, blur, evals):
        return least_squares(residuals, np.clip(start, lo[:n], hi[:n]), args=(group, blur), bounds=(lo[:n], hi[:n]),
                             x_scale=xs[:n], loss='soft_l1', f_scale=0.5, diff_step=1e-6, max_nfev=evals, ftol=1e-6, xtol=1e-6)

    # each photo alone first, from a wide blur, to place its face; then all of them together
    one = nc + 3 + 8
    for i, p in enumerate(photos):
        start = np.r_[x0[:nc + 3], np.zeros(8)]
        for blur in (12, 5):
            start = run(start, [p], one, blur, 25).x
        x0[nc + 3 + 8 * i:nc + 11 + 8 * i] = start[nc + 3:]
        if i == 0:
            first = start[:nc + 3]
    x0[:nc + 3] = first
    best = run(x0, photos, len(x0), 1.6, 40)
    cuts, margins = split(best.x)
    ds = [best.x[nc + 3 + 8 * i:nc + 11 + 8 * i] for i in range(len(photos))]
    return dict(
        cuts=[None if c is None else float(c) for c in cuts],
        margins=margins.tolist(),
        cost=float(best.cost),
        dice={p.name: float(p.dice(d, families, cuts, margins)) for p, d in zip(photos, ds)},
        H={p.name: p.H(d).tolist() for p, d in zip(photos, ds)},
    )


def describe(family, r):
    def cut(kind, p):
        if kind == 'coneM':
            return f'coneM({np.degrees(THETA_MID):.2f})'
        # a plane as its depth n.x, which is what the model's config uses
        return f'cone({np.degrees(p):.2f})' if kind == 'cone' else f'plane({np.cos(ALPHA) + p * np.sin(ALPHA):.4f})'

    m = r['margins']
    return (f'{family:17s} ' + ' '.join(cut(k, p) for k, p in zip(family.split('+'), r['cuts']))
            + f' margins edge {m[0]:.4f} cut {m[1]:.4f} radius {m[2]:.4f} | cost {r["cost"]:.1f} dice '
            + ' '.join(f'{k} {v:.3f}' for k, v in r['dice'].items()))


def task(args):
    family, group = args
    return solve([Photo(n) for n in group], family)


def main():
    os.makedirs(OUT, exist_ok=True)
    families = sys.argv[1].split(',') if len(sys.argv) > 1 else FAMILIES
    names = FIT_PHOTOS + HELD_OUT
    for n in names:
        im, mask, roi, _ = load(n)
        im[(mask > 0) & (roi > 0)] = (255, 0, 255)
        cv2.imwrite(os.path.join(OUT, f'mask_{n}.png'), im)
    jobs = [(f, 'both', FIT_PHOTOS) for f in families]
    if 'each' in sys.argv[2:]:
        jobs += [(f, n, (n,)) for f in families for n in names] + [(f, 'all', names) for f in families]
    path = os.path.join(OUT, 'fit.json')
    results = json.load(open(path, encoding='utf-8')) if os.path.exists(path) else {}
    with ProcessPoolExecutor(8) as pool:
        for (family, label, _), r in zip(jobs, pool.map(task, [(f, g) for f, _, g in jobs])):
            results.setdefault(family, {})[label] = r
            print(f'{label:5s} ' + describe(family, r), flush=True)
    json.dump(results, open(path, 'w', encoding='utf-8'), indent=1)


if __name__ == '__main__':
    main()
