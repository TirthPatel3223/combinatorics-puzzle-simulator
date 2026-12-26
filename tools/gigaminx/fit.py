"""Fit the Gigaminx's two cut depths to face-on photos.

For every pair (CUT_OUTER, CUT_INNER) in fit-out/gigaminx/outlines.json (written by outlines.gen.ts: the
app's own 31 sticker outlines on one face, canonical frame x right, z down, seen from outside) and every
photo, find the homography from the canonical face to the photo that makes the outlines best cover the
photo's sticker mask (colour segmentation of one face), and report Dice overall and per family.

The homography (8 numbers) can only move, scale, rotate and tilt the whole face. It cannot change how wide
the rim row and the second row are next to the centre pentagon, which is what the two depths change. So
Dice over the grid of depths measures them independently of the registration.

    npx vitest run -c tools/gigaminx/vitest.config.ts outlines   # first: fit-out/gigaminx/outlines.json
    python -I tools/gigaminx/fit.py D grid          # the grid in docs/gigaminx.md (outer 0.79-0.86, inner 1/phi-0.65)
    python -I tools/gigaminx/fit.py D all           # every pair in outlines.json (slow: ~10 s a pair)
    python -I tools/gigaminx/fit.py D 0.82,0.635    # one pair

Photos D, E, F, A (dev-assets/gigaminx/photos, sources.md); results in fit-out/gigaminx/fit_<photo>.json.
"""

import json
import os
import sys

import cv2
import numpy as np
from scipy.optimize import minimize

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PHOTOS = os.path.join(ROOT, 'dev-assets', 'gigaminx', 'photos')
OUT = os.path.join(ROOT, 'fit-out', 'gigaminx')

# circumradius of the face pentagon at inradius 1 (edge 0.8981)
RC = 0.8981 / (2 * np.sin(np.pi / 5))
PENT = np.array([[RC * np.sin(2 * np.pi * k / 5), -RC * np.cos(2 * np.pi * k / 5)] for k in range(5)])
FAMILIES = ('centre', 'tcentre', 'xcentre', 'edge', 'wing', 'corner')

# each photo: file, working width, the face's sticker colour test (OpenCV HSV), and a crop circle around
# the face in original pixels (cx, cy, r) that keeps the other faces and the background out of the mask
PHOTO_SET = {
    # Cube4U (2009), black body, white face nearly straight on
    'D': dict(file='D.jpg', width=560, test=lambda h, s, v: (s < 70) & (v > 140),
              verts=[(232, 100), (598, 92), (635, 425), (410, 560), (200, 415)]),
    # the "checkered" and "stars" photos of one black-body Gigaminx: light and dark blue on one face
    'E': dict(file='E.jpg', width=640, test=lambda h, s, v: (h >= 88) & (h <= 116) & (s > 110) & (v > 90),
              verts=[(450, 250), (870, 265), (905, 600), (720, 820), (395, 680)]),
    'F': dict(file='F.jpg', width=640, test=lambda h, s, v: (h >= 88) & (h <= 116) & (s > 110) & (v > 90),
              verts=[(450, 420), (895, 405), (970, 795), (765, 995), (405, 815)]),
    # YuXin, stickerless: white tiles split by darker grooves, found with a black-hat filter
    'A': dict(file='A.jpg', width=600, test=lambda h, s, v: (s < 45) & (v > 190), grooves=(9, 14),
              verts=[(255, 30), (455, 25), (545, 200), (365, 315), (200, 205)]),
}


def load(name):
    cfg = PHOTO_SET[name]
    im = cv2.imread(os.path.join(PHOTOS, cfg['file']))
    sc = cfg['width'] / im.shape[1]
    im = cv2.resize(im, None, fx=sc, fy=sc, interpolation=cv2.INTER_AREA)
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(np.int32)
    m = cfg['test'](hsv[..., 0], hsv[..., 1], hsv[..., 2]).astype(np.uint8) * 255
    if 'grooves' in cfg:
        k, th = cfg['grooves']
        k = max(3, int(round(k * sc)) | 1)
        g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
        bh = cv2.morphologyEx(g, cv2.MORPH_BLACKHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)))
        m[bh > th] = 0
    verts = np.array(cfg['verts'], float) * sc
    c = verts.mean(axis=0)
    crop = np.zeros_like(m)
    cv2.fillPoly(crop, [np.round(c + (verts - c) * 1.06).astype(np.int32)], 255)
    m &= crop
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    return im, m, verts


def warp_pts(H, pts):
    p = np.c_[pts, np.ones(len(pts))] @ H.T
    return p[:, :2] / p[:, 2:3]


def draw(polys, H, shape, scale=4, only=None):
    """Sticker mask of the outlines under H, drawn at `scale` times the photo size and shrunk."""
    big = np.zeros((shape[0] * scale, shape[1] * scale), np.uint8)
    for kind, pts in polys:
        if only and kind != only:
            continue
        q = np.round(warp_pts(H, pts) * scale).astype(np.int32)
        cv2.fillPoly(big, [q], 255)
    return cv2.resize(big, (shape[1], shape[0]), interpolation=cv2.INTER_AREA)


def roi(H, shape, grow=1.04):
    q = warp_pts(H, PENT * grow)
    m = np.zeros(shape, np.uint8)
    cv2.fillPoly(m, [np.round(q).astype(np.int32)], 255)
    return m > 0


def sim(theta, ls, tx, ty):
    s = np.exp(ls)
    c, sn = np.cos(theta), np.sin(theta)
    return np.array([[s * c, -s * sn, tx], [s * sn, s * c, ty], [0, 0, 1.0]])


def full(p):
    return np.array([[p[0], p[1], p[2]], [p[3], p[4], p[5]], [p[6], p[7], 1.0]])


def dice(a, b):
    a, b = a > 0, b > 0
    d = a.sum() + b.sum()
    return 2.0 * (a & b).sum() / d if d else 0.0


def make_loss(polys, mask, sigma):
    shape = mask.shape
    soft = cv2.GaussianBlur(mask.astype(np.float32) / 255, (0, 0), sigma)

    def loss_h(p):
        H = full(p)
        if abs(H[2, 0]) > 0.6 or abs(H[2, 1]) > 0.6:
            return 10.0
        mm = cv2.GaussianBlur(draw(polys, H, shape, 2).astype(np.float32) / 255, (0, 0), sigma)
        return 1 - 2 * (soft * mm).sum() / ((soft * soft).sum() + (mm * mm).sum() + 1e-9)

    return loss_h


def fit_one(polys, mask, crop, init=None):
    """Best homography for one set of outlines: from `init`, or from the hand-picked corners in `crop`."""
    if init is not None:
        H = init
        for sigma in (2.0, 1.0):
            loss = make_loss(polys, mask, sigma)
            r = minimize(loss, H.ravel()[:8], method='Nelder-Mead', options=dict(xatol=1e-4, fatol=1e-6, maxiter=700, adaptive=True))
            H = full(r.x)
        return H, r.fun
    # `crop` is the face's five corners picked by hand, clockwise on the page: try each way round
    best = (9, None)
    for k in range(5):
        H0, _ = cv2.findHomography(PENT, np.roll(crop, -k, axis=0))
        H, fun = fit_one(polys, mask, crop, H0 / H0[2, 2])
        if fun < best[0]:
            best = (fun, H)
    return best[1], best[0]


def score(polys, H, mask):
    shape = mask.shape
    r = roi(H, shape, 1.0)
    out = {'all': dice(draw(polys, H, shape)[r], mask[r])}
    for kind in FAMILIES:
        mk = draw(polys, H, shape, only=kind)
        near = cv2.dilate(mk, np.ones((7, 7), np.uint8)) > 0
        out[kind] = dice(mk[r & near], mask[r & near])
    return out


def main():
    outlines = json.load(open(os.path.join(OUT, 'outlines.json'), encoding='utf-8'))
    name = sys.argv[1]
    arg = sys.argv[2] if len(sys.argv) > 2 else 'all'
    if arg == 'coarse':  # every second hundredth
        pairs = [c for c in sorted(outlines) if all(round(float(v) * 100) % 2 == 0 for v in c.split(','))]
    elif arg == 'all':
        pairs = sorted(outlines)
    elif arg == 'grid':  # the region the first pass found: outer 0.79-0.86, inner from 1/phi to 0.65
        pairs = [c for c in sorted(outlines) if 0.785 < float(c.split(',')[0]) < 0.865 and float(c.split(',')[1]) <= 0.651]
    elif arg == 'phi':  # the inner cut at 1/phi (every outer depth), and a few deeper inner cuts to compare
        pairs = [c for c in sorted(outlines) if c.endswith(',0.619')]
        pairs += [f'{o:.2f},{i:.3f}' for i in (0.63, 0.65) for o in (0.80, 0.82, 0.84, 0.86)]
    else:
        pairs = arg.split(';')
    im, mask, crop = load(name)
    cv2.imwrite(os.path.join(OUT, f'mask_{name}.png'), mask)
    path = os.path.join(OUT, f'fit_{name}.json')
    result = json.load(open(path, encoding='utf-8')) if os.path.exists(path) else {}
    print(f'photo {name}: sticker mask {int((mask > 0).sum())} px, {mask.shape[1]}x{mask.shape[0]}', flush=True)
    # The registration is found once, at a middling pair, from the hand-picked corners (the pattern has
    # the face's 5-fold symmetry, so which corner goes first does not matter). Every pair then starts from
    # it, so all pairs are compared from the same place rather than from wherever the last one ended.
    H0, _ = cv2.findHomography(PENT, crop)
    H0 /= H0[2, 2]
    ref = '0.82,0.630'
    Href, _ = fit_one([(o['kind'], np.array(o['pts'])) for o in outlines[ref]], mask, crop, init=H0)
    Href, _ = fit_one([(o['kind'], np.array(o['pts'])) for o in outlines[ref]], mask, crop, init=Href)
    for c in pairs:
        if c in result and arg != 'grid':
            continue
        polys = [(o['kind'], np.array(o['pts'])) for o in outlines[c]]
        H, _ = fit_one(polys, mask, crop, init=Href)
        sc = score(polys, H, mask)
        result[c] = dict(H=H.tolist(), **sc)
        json.dump(result, open(path, 'w', encoding='utf-8'))
        print(f'  {c}: dice {sc["all"]:.3f}  ' + ' '.join(f'{k} {sc[k]:.2f}' for k in FAMILIES), flush=True)


if __name__ == '__main__':
    main()
