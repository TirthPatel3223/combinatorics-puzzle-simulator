"""Fit the 8x8 Kilominx's cuts and sticker margins to photos of one face each.

On a face every neighbour's cuts draw a family of lines or curves: a flat cut n.x = d draws a straight line,
a cone of half-angle t from the centre a conic. A photo of the face is a homography of that drawing, so the
homography, the four cuts and the width of the grooves are solved together by least squares on a soft mask of
"pixels in the face's own colour". The stickerless ShengShou shows its exact outline (the colour runs to the
edge of the face) and thin grooves, so it gives the cuts; the black stickered one then gives the margins.

    python -I tools/kilominx8/fit.py          # writes fit-out/kilominx-8x8/fit.json and overlays
"""

import json
import os
from concurrent.futures import ProcessPoolExecutor

os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')

import cv2
import numpy as np
from scipy.optimize import least_squares

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PHOTOS = os.path.join(ROOT, 'dev-assets', 'kilominx-8x8', 'photos')
OUT = os.path.join(ROOT, 'fit-out', 'kilominx-8x8')

COS_A, SIN_A = 1 / np.sqrt(5), 2 / np.sqrt(5)  # the angle between adjacent face normals
RIM = np.tan(np.radians(31.7174744))  # the face's own inradius, the solid's being 1
PHI = (1 + np.sqrt(5)) / 2
# towards the five neighbours, image axes (x right, y down): the face is drawn flat side up
EDGE_N = np.array([[np.cos(a), np.sin(a)] for a in np.radians(-90 + 72 * np.arange(5))])
# the corner between neighbours i and i + 1
PENT = np.array([(EDGE_N[i] + EDGE_N[(i + 1) % 5]) * RIM / (1 + np.cos(np.radians(72))) for i in range(5)])

# picks: the face's five corners in the photo, from the upper right one clockwise
PHOTO_SET = {
    'ss_04': dict(file='ss_04.jpg', verts=[(621, 221), (715, 522), (458, 705), (201, 519), (304, 221)]),
    'ac_68': dict(file='ac_68.jpg', verts=[(589, 198.5), (666, 422.5), (472.5, 561), (276, 422.5), (349, 198.5)]),
    'dp_0': dict(file='dailypuzzlescom_0.jpg', verts=[(705, 291), (738, 400), (641, 462.5), (544, 397), (576, 290)], stickered=True),
}
# not used in any fit: only layover.py reads them
HELD_OUT = {
    # one cap is off and a screwdriver is in the hole, with arrows drawn round it: the middle is left out
    'ac_67': dict(file='ac_67.jpg', verts=[(562, 219), (695, 490), (508, 655), (232, 541), (280, 254)], skip_middle=0.33),
    'cb_00': dict(file='cubicle_00.jpg', verts=[(788, 174), (851, 281), (787, 365), (677, 312), (681, 189)], stickered=True),
}


def project(H, u):
    p = np.c_[u, np.ones(len(u))] @ H.T
    return p[:, :2] / p[:, 2:3]


def homography(h):
    return np.append(h, 1.0).reshape(3, 3)


def curves(u, cuts):
    """For every pixel and neighbour: signed distance on the face to each cut, positive on the
    neighbour's side, and its gradient. cuts: list of ('plane', x) or ('cone', angle)."""
    x = u @ EDGE_N.T  # (n, 5)
    dist, grad = [], []
    for kind, v in cuts:
        if kind == 'plane':
            dist.append(x - v)
            grad.append(np.broadcast_to(EDGE_N, (len(u), 5, 2)))
            continue
        # f = P.n - |P| cos t, with P = (u, 1); divided by its gradient's length
        r = np.sqrt((u ** 2).sum(1) + 1)[:, None]
        f = SIN_A * x + COS_A - r * np.cos(v)
        g = SIN_A * EDGE_N[None] - (u / r)[:, None, :] * np.cos(v)
        length = np.linalg.norm(g, axis=2)
        dist.append(f / length)
        grad.append(g / length[..., None])
    return np.array(dist), np.array(grad)


def sticker_sdf(u, cuts, m_out, m_cut, radius, m_cap):
    """Distance inside (positive) the nearest sticker: the 80 of the grid and the cap."""
    n = len(u)
    dist, grad = curves(u, cuts)  # (cuts, n, 5), outermost cut first
    level = (dist > 0).sum(0)  # 0 none, 1 innermost only ... len(cuts) the rim row
    order = np.argsort(-level, axis=1, kind='stable')
    idx = np.arange(n)
    k = len(cuts)
    gaps, normals = [], []
    for which in (0, 1):
        f = order[:, which]
        lv = np.maximum(level[idx, f], 1)
        inner = dist[k - lv, idx, f]
        rim = lv == k
        outer = np.where(rim, RIM - (u * EDGE_N[f]).sum(1) - m_out + m_cut, -dist[np.maximum(k - lv - 1, 0), idx, f])
        near = inner < outer
        g_in = grad[k - lv, idx, f]
        g_out = np.where(rim[:, None], EDGE_N[f], grad[np.maximum(k - lv - 1, 0), idx, f])
        gaps.append(np.where(near, inner, outer))
        normals.append(np.where(near[:, None], g_in, -g_out))
    p1, p2 = (m_cut + radius - g for g in gaps)
    c = (normals[0] * normals[1]).sum(1)
    corner = radius - np.sqrt(np.maximum(p1 ** 2 + p2 ** 2 - 2 * p1 * p2 * c, 0) / np.maximum(1 - c ** 2, 1e-6))
    side = radius - np.maximum(p1, p2)
    # the round corner counts where the pixel is past both tangent points
    use = (p1 - p2 * c > 0) & (p2 - p1 * c > 0)
    quad = np.where(use, corner, side)
    second = level[idx, order[:, 1]]
    out = np.where(second > 0, quad, -0.02)
    cap = level.max(1) == 0
    out = np.where(cap, (-dist[k - 1]).min(1) - m_cap, out)
    outside = (u @ EDGE_N.T).max(1) - RIM
    return np.where(outside > 0, -outside - m_out, out)


class Photo:
    def __init__(self, name, samples=9000):
        cfg = {**PHOTO_SET, **HELD_OUT}[name]
        im = cv2.imread(os.path.join(PHOTOS, cfg['file']))
        v = np.array(cfg['verts'], float)
        lo, hi = v.min(0) - 12, v.max(0) + 12
        x0, y0 = np.floor(lo).astype(int)
        x1, y1 = np.ceil(hi).astype(int)
        sc = max(1.0, 520 / (y1 - y0))
        self.im = cv2.resize(im[y0:y1, x0:x1], None, fx=sc, fy=sc, interpolation=cv2.INTER_CUBIC)
        self.name, self.sc = name, sc
        self.verts = (v - [x0, y0] + 0.5) * sc - 0.5
        self.stickered = cfg.get('stickered', False)
        h, w = self.im.shape[:2]
        self.H0 = cv2.findHomography(PENT, self.verts)[0]
        self.H0 /= self.H0[2, 2]
        # the face's colour, allowed to drift linearly over it
        lab = cv2.cvtColor(self.im, cv2.COLOR_BGR2LAB).astype(float)
        inside = np.zeros((h, w), np.uint8)
        cv2.fillPoly(inside, [np.round(project(self.H0, PENT * 0.97)).astype(np.int32)], 1)
        ys, xs = np.nonzero(inside)
        A = np.c_[np.ones(len(xs)), xs / w, ys / h]
        px = lab[ys, xs]
        keep = np.linalg.norm(px - np.median(px, 0), axis=1) < 40
        for t in (25, 15, 12):
            co = np.linalg.lstsq(A[keep], px[keep], rcond=None)[0]
            keep = np.linalg.norm(px - A @ co, axis=1) < t
        yy, xx = np.mgrid[0:h, 0:w]
        want = np.stack([np.ones((h, w)), xx / w, yy / h], -1) @ co
        off = np.linalg.norm(lab - want, axis=2)
        lo_t, hi_t = (12, 60) if self.stickered else (8, 34)
        self.soft = np.clip((hi_t - off) / (hi_t - lo_t), 0, 1)
        self.mask = (self.soft > 0.5).astype(np.uint8)
        roi = np.zeros((h, w), np.uint8)
        cv2.fillPoly(roi, [np.round(project(self.H0, PENT * 1.0)).astype(np.int32)], 1)
        self.roi = roi
        self.samples = samples

    def pick(self, blur):
        ys, xs = np.nonzero(self.roi)
        step = max(1, len(xs) // self.samples)
        rng = np.random.default_rng(1)
        k = rng.permutation(len(xs))[:len(xs) // step]
        self.pix = np.c_[xs[k], ys[k]].astype(float)
        self.blur = blur
        self.target = cv2.GaussianBlur(self.soft, (0, 0), 0.5 * blur)[ys[k], xs[k]]

    def model(self, h, shape, cuts, pix=None, blur=None):
        pix = self.pix if pix is None else pix
        blur = self.blur if blur is None else blur
        H = homography(h)
        u = project(np.linalg.inv(H), pix)
        size = np.sqrt(abs(np.linalg.det(H[:2, :2])))
        sd = sticker_sdf(u, cuts, *shape)
        return np.clip(0.5 + sd * size / blur, 0, 1)


FAMILIES = {
    'planes + cone through the edge middles': ('plane', False),
    'planes + free cone': ('plane', True),
    'four planes': ('plane', 'plane'),
    'cones + cone through the edge middles': ('cone', False),
    'cones + free cone': ('cone', True),
}
MIDDLE = np.arctan(PHI)
plane_x = lambda d: (d - COS_A) / SIN_A
plane_d = lambda x: COS_A + SIN_A * x


def cuts_of(q, family):
    outer, inner = FAMILIES[family]
    cuts = [(outer, v) for v in q[:3]]
    cuts.append(('cone', MIDDLE) if inner is False else ('plane' if inner == 'plane' else 'cone', q[3]))
    return cuts


def start(family):
    outer, inner = FAMILIES[family]
    x = [0.45, 0.33, 0.21]
    q = x if outer == 'plane' else [np.radians(63.435) - np.arctan(v) for v in x]
    return np.array(list(q) + ([] if inner is False else [0.10 if inner == 'plane' else MIDDLE]))


def solve(photos, family, q0=None, fix_cuts=False, blurs=(9, 4, 1.8)):
    """Shared cuts; each photo its own homography and margins (m_out, m_cut, radius, m_cap)."""
    q = start(family) if q0 is None else np.array(q0)
    nq = 0 if fix_cuts else len(q)
    each = [np.r_[p.H0.ravel()[:8], ([0.022, 0.011, 0.02, 0.012] if p.stickered else [0.002, 0.004, 0.02, 0.006])] for p in photos]
    x = np.r_[q[:nq], np.concatenate(each)]
    scale = np.r_[np.full(nq, 0.005), np.concatenate([np.r_[2, 2, 1, 2, 2, 1, 0.005, 0.005, 0.004, 0.003, 0.006, 0.004] for _ in photos])]
    for blur in blurs:
        for p in photos:
            p.pick(blur)

        def residuals(x):
            cuts = cuts_of(x[:nq] if nq else q, family)
            out = []
            for i, p in enumerate(photos):
                y = x[nq + 12 * i:nq + 12 * (i + 1)]
                shape = np.r_[np.maximum(y[8:12], [0, 0, 0.002, 0])]
                out.append((p.model(y[:8], shape, cuts) - p.target) * 100 / np.sqrt(len(p.pix)))
                out.append(np.minimum(y[8:12], 0) * 1000)
            return np.concatenate(out)

        sol = least_squares(residuals, x, x_scale=scale, loss='soft_l1', f_scale=0.5, diff_step=1e-5, max_nfev=15)
        x = sol.x
    return (x[:nq] if nq else q), [x[nq + 12 * i:nq + 12 * (i + 1)] for i in range(len(photos))], float(sol.cost)


def dice(p, y, cuts):
    ys, xs = np.nonzero(p.roi)
    m = p.model(y[:8], y[8:12], cuts, np.c_[xs, ys].astype(float), 1.0) > 0.5
    b = p.mask[ys, xs] > 0
    return 2 * (m & b).sum() / (m.sum() + b.sum())


def describe(q, family):
    outer, inner = FAMILIES[family]
    s = ' '.join(f'{plane_d(v):.4f}' if outer == 'plane' else f'{np.degrees(v):.2f}' for v in q[:3])
    if inner:
        s += f' | inner {plane_d(q[3]):.4f}' if inner == 'plane' else f' | inner {np.degrees(q[3]):.2f}'
    return s


def overlay(p, y, cuts, name):
    h, w = p.im.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    m = (p.model(y[:8], y[8:12], cuts, np.c_[xx.ravel(), yy.ravel()].astype(float), 1.0) > 0.5).reshape(h, w)
    big = cv2.resize(p.im, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
    cs, _ = cv2.findContours(cv2.resize(m.astype(np.uint8), (2 * w, 2 * h)), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(big, cs, -1, (0, 255, 255), 1)
    soft = cv2.resize((p.soft * 255).astype(np.uint8), (2 * w, 2 * h))
    cv2.imwrite(os.path.join(OUT, name), np.hstack([big, cv2.cvtColor(soft, cv2.COLOR_GRAY2BGR)]))


BEST = 'planes + cone through the edge middles'
MODEL_CUTS = (0.853, 0.750, 0.648)  # src/kilominx8/config.ts; held while the stickered photo gives the margins


def job(task):
    """One independent fit, so that they can run side by side."""
    cv2.setNumThreads(1)
    kind, name = task
    if kind == 'family':
        photos = [Photo('ss_04'), Photo('ac_68')]
        q, ys, cost = solve(photos, name)
        cuts = cuts_of(q, name)
        ds = [float(dice(p, y, cuts)) for p, y in zip(photos, ys)]
        return dict(q=q.tolist(), cost=cost, dice=ds, text=f'cost {cost:.1f} cuts {describe(q, name)} dice {np.round(ds, 3)}')
    p = Photo(name)
    held = kind == 'held'
    q, ys, cost = solve([p], BEST, [plane_x(d) for d in MODEL_CUTS] if held else None, held)
    overlay(p, ys[0], cuts_of(q, BEST), f'fit_{name}{"_held" if held else ""}.png')
    return dict(q=q.tolist(), cost=cost, H=homography(ys[0][:8]).tolist(), margins=ys[0][8:].tolist(),
                text=f'cost {cost:.1f} cuts {describe(q, BEST)} margins (edge, cut, radius, cap) {np.round(ys[0][8:], 4)} '
                     f'dice {dice(p, ys[0], cuts_of(q, BEST)):.3f}')


def main():
    os.makedirs(OUT, exist_ok=True)
    tasks = [('family', f) for f in FAMILIES] + [('photo', n) for n in PHOTO_SET] + [('held', 'dp_0')]
    out = {}
    with ProcessPoolExecutor(max_workers=5) as pool:
        for (kind, name), r in zip(tasks, pool.map(job, tasks)):
            print(f'{name}: {r["text"]}', flush=True)
            out[f'{name}, cuts held' if kind == 'held' else name] = r
    json.dump(out, open(os.path.join(OUT, 'fit.json'), 'w', encoding='utf-8'), indent=1)


if __name__ == '__main__':
    main()
