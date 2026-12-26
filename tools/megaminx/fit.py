"""Fit the Megaminx cut depth to face-on photos.

For every cut depth in fit-out/megaminx/outlines.json (written by outlines.gen.ts: the app's own sticker
outlines on one face, canonical frame x right, z down, seen from outside) and every photo, find the
homography from the canonical face to the photo that makes the outlines best cover the photo's sticker
mask (colour segmentation of one face), and report Dice overall and per family (centre, edge, corner).

The homography has 8 free numbers; they can only move, scale, rotate and tilt the whole face. They cannot
change how big the centre pentagon is next to the edge and corner stickers, which is what the cut depth
changes. So Dice as a function of the cut depth is an independent measure of it.

    python -I tools/megaminx/fit.py            # fit every photo, print the curve, write fit-out/megaminx/fit.json
"""

import json
import os
import sys

import cv2
import numpy as np
from scipy.optimize import minimize

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PHOTOS = os.path.join(ROOT, 'dev-assets', 'megaminx', 'photos')
OUT = os.path.join(ROOT, 'fit-out', 'megaminx')

# circumradius of the face pentagon at inradius 1 (edge 0.8981)
RC = 0.8981 / (2 * np.sin(np.pi / 5))
PENT = np.array([[RC * np.sin(2 * np.pi * k / 5), -RC * np.cos(2 * np.pi * k / 5)] for k in range(5)])

# each photo: file, working width in px, hue range (OpenCV) of the face's stickers, min saturation / value
PHOTO_SET = {
    'A': dict(file='Combination_Puzzle_Dodecahedron_Rubik.jpg', width=640, hue=(150, 178), smin=60, vmin=130),
    'B': dict(file='Megaminx_solved_cubemeister_com.jpg', width=720, hue=(150, 178), smin=60, vmin=130),
    # held out: not used to choose the depth; a green face, held in a hand
    'C': dict(file='Megaminx1.jpg', width=640, hue=(40, 85), smin=90, vmin=100),
}


def load(name):
    cfg = PHOTO_SET[name]
    im = cv2.imread(os.path.join(PHOTOS, cfg['file']))
    sc = cfg['width'] / im.shape[1]
    im = cv2.resize(im, None, fx=sc, fy=sc, interpolation=cv2.INTER_AREA)
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    m = ((h >= cfg['hue'][0]) & (h <= cfg['hue'][1]) & (s >= cfg['smin']) & (v >= cfg['vmin'])).astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    return im, m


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


def fit_one(polys, mask, sigma=2.0, init=None):
    """Best homography for one set of outlines: five starting rotations, similarity then full."""
    shape = mask.shape
    soft = cv2.GaussianBlur(mask.astype(np.float32) / 255, (0, 0), sigma)
    ys, xs = np.nonzero(mask)
    cx, cy = xs.mean(), ys.mean()
    model0 = sum(cv2.contourArea(np.float32(p)) for _, p in polys)
    s0 = np.sqrt(len(xs) / model0)

    def loss_h(p, region=None):
        H = full(p)
        if abs(H[2, 0]) > 1.5 or abs(H[2, 1]) > 1.5:
            return 10.0
        r = roi(H, shape)
        mm = cv2.GaussianBlur(draw(polys, H, shape, 2).astype(np.float32) / 255, (0, 0), sigma)
        a, b = soft[r], mm[r]
        return 1 - 2 * (a * b).sum() / ((a * a).sum() + (b * b).sum() + 1e-9)

    best = (9, None)
    if init is not None:
        r2 = minimize(loss_h, init.ravel()[:8], method='Nelder-Mead', options=dict(xatol=1e-4, fatol=1e-6, maxiter=1200, adaptive=True))
        return full(r2.x)
    for k in range(5):
        th = 2 * np.pi * k / 5
        x0 = [th, np.log(s0), cx, cy]
        f = lambda q: loss_h(sim(*q).ravel()[:8])
        r1 = minimize(f, x0, method='Nelder-Mead', options=dict(xatol=1e-3, fatol=1e-5, maxiter=400, initial_simplex=None))
        if r1.fun < best[0] + 0.15:
            p0 = sim(*r1.x).ravel()[:8]
            r2 = minimize(loss_h, p0, method='Nelder-Mead', options=dict(xatol=1e-4, fatol=1e-6, maxiter=1500, adaptive=True))
            if r2.fun < best[0]:
                best = (r2.fun, full(r2.x))
    return best[1]


def score(polys, H, mask):
    shape = mask.shape
    r = roi(H, shape, 1.0)
    out = {}
    m = draw(polys, H, shape)
    out['all'] = dice(m[r], mask[r])
    for kind in ('centre', 'edge', 'corner'):
        mk = draw(polys, H, shape, only=kind)
        # family score: the model's family against the photo mask near it (dilate the family by its own size)
        near = cv2.dilate(mk, np.ones((9, 9), np.uint8)) > 0
        out[kind] = dice(mk[r & near], mask[r & near])
    return out


def main():
    """python fit.py PHOTO [LOW:HIGH]  -- fit one photo over cut depths LOW..HIGH (default: all)."""
    outlines = json.load(open(os.path.join(OUT, 'outlines.json')))
    cuts = sorted(outlines, key=float)
    name = sys.argv[1]
    if len(sys.argv) > 2:
        lo, hi = (float(v) for v in sys.argv[2].split(':'))
        cuts = [c for c in cuts if lo - 1e-9 <= float(c) <= hi + 1e-9]
    im, mask = load(name)
    cv2.imwrite(os.path.join(OUT, f'mask_{name}.png'), mask)
    path = os.path.join(OUT, f'fit_{name}.json')
    result = json.load(open(path)) if os.path.exists(path) else {}
    print(f'photo {name}: sticker mask {int((mask > 0).sum())} px, {mask.shape[1]}x{mask.shape[0]}')
    prevH = None
    for c in cuts:
        polys = [(o['kind'], np.array(o['pts'])) for o in outlines[c]]
        H = fit_one(polys, mask, init=prevH)
        prevH = H
        sc = score(polys, H, mask)
        result[c] = dict(H=H.tolist(), **sc)
        json.dump(result, open(path, 'w'))
        print(f'  cut {c}: dice {sc["all"]:.3f}  centre {sc["centre"]:.3f} edge {sc["edge"]:.3f} corner {sc["corner"]:.3f}', flush=True)


if __name__ == '__main__':
    main()
