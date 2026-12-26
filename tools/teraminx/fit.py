"""Fit the Teraminx's three cut depths to face-on photos.

For a triple (CUTS[0], CUTS[1], CUTS[2]) and a photo, find the homography from the canonical face to the
photo that makes the app's own 61 sticker outlines (outlines.gen.ts) best cover the photo's sticker mask
(colour segmentation of one face), and report Dice overall and per family.

The homography (8 numbers) can only move, scale, rotate and tilt the whole face. It cannot change how wide
the three rows are next to each other and the centre pentagon, which is what the depths set.

    npx vitest run -c tools/teraminx/vitest.config.ts outlines   # first: fit-out/teraminx/outlines.json
    python -I tools/teraminx/fit.py M search           # coordinate descent over the depth grid
    python -I tools/teraminx/fit.py M 0.880,0.760,0.631  # one triple (or several, ; separated)

Photos M, N, S, W (dev-assets/teraminx/photos, sources.md); results in fit-out/teraminx/fit_<photo>.json.
"""

import json
import os
import sys

import cv2
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PHOTOS = os.path.join(ROOT, 'dev-assets', 'teraminx', 'photos')
OUT = os.path.join(ROOT, 'fit-out', 'teraminx')

# circumradius of the face pentagon at inradius 1 (edge 0.8981)
RC = 0.8981 / (2 * np.sin(np.pi / 5))
PENT = np.array([[RC * np.sin(2 * np.pi * k / 5), -RC * np.cos(2 * np.pi * k / 5)] for k in range(5)])
FAMILIES = ('centre', 'xinner', 'tinner', 'obliqueA', 'obliqueB', 'xouter', 'touter', 'edge', 'midwing', 'wing', 'corner')

# each photo: file, working width, the face's sticker colour test (OpenCV HSV), and the face's five corners
# picked by hand (original pixels, clockwise on the page), which also crop the mask to the face
PHOTO_SET = {
    # ShengShou Teraminx, black body, in the Commons "Megaminx family" photo: red face
    'M': dict(file='M.png', width=1200, test=lambda h, s, v: ((h <= 6) | (h >= 165)) & (s > 140) & (v > 90),
              verts=[(560, 122), (978, 122), (1152, 510), (835, 722), (462, 495)]),
    # the same puzzle, yellow face
    'N': dict(file='M.png', width=1200, test=lambda h, s, v: (h >= 20) & (h <= 36) & (s > 140) & (v > 120),
              verts=[(455, 490), (832, 720), (690, 988), (262, 925), (125, 630)]),
    # ShengShou, white body (thecubicle product photo): green face
    'S': dict(file='S.jpg', width=900, test=lambda h, s, v: (h >= 28) & (h <= 55) & (s > 110) & (v > 110),
              verts=[(324, 110), (566, 110), (625, 293), (450, 455), (270, 293)]),
    # MF8 Teraminx, black body (Commons): white face; the plastic face is slightly domed
    'W': dict(file='W.jpg', width=1008, test=lambda h, s, v: (s < 80) & (v > 140),
              verts=[(482, 160), (808, 383), (692, 772), (272, 762), (158, 383)]),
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


def draw(polys, H, shape, scale=3, only=None):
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


# canonical template: the face drawn head-on, TS px per model unit, centred in a TN px square
TN = 900
TS = TN / 1.9
C = np.array([[1 / TS, 0, -TN / (2 * TS)], [0, 1 / TS, -TN / (2 * TS)], [0, 0, 1.0]])  # template px -> canonical


def fit_one(polys, mask, init):
    """Best homography for one set of outlines, by ECC alignment of their drawing to the photo's mask."""
    template = draw(polys, np.linalg.inv(C), (TN, TN), 2).astype(np.float32)
    image = mask.astype(np.float32)
    W = (init @ C).astype(np.float32)
    W /= W[2, 2]
    for blur in (9, 3):
        _, W = cv2.findTransformECC(
            template, image, W, cv2.MOTION_HOMOGRAPHY,
            (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 300, 1e-7), None, blur,
        )
    H = W.astype(float) @ np.linalg.inv(C)
    return H / H[2, 2]


def score(polys, H, mask):
    shape = mask.shape
    r = roi(H, shape, 1.0)
    out = {'all': dice(draw(polys, H, shape)[r], mask[r])}
    for kind in FAMILIES:
        mk = draw(polys, H, shape, only=kind)
        near = cv2.dilate(mk, np.ones((7, 7), np.uint8)) > 0
        out[kind] = dice(mk[r & near], mask[r & near])
    return out


def outlines_for(keys):
    """The app's outlines for these depth triples, built by outlines.gen.ts when not already on disk."""
    path = os.path.join(OUT, 'outlines.json')
    have = json.load(open(path, encoding='utf-8')) if os.path.exists(path) else {}
    missing = [k for k in keys if k not in have]
    if missing:
        sys.exit(f'no outlines for {missing}; add them to want.json and rerun outlines.gen.ts')
    return have


def key_of(d):
    return ','.join(f'{v:.3f}' for v in d)


def main():
    outlines = json.load(open(os.path.join(OUT, 'outlines.json'), encoding='utf-8'))
    name = sys.argv[1]
    arg = sys.argv[2] if len(sys.argv) > 2 else 'search'
    im, mask, crop = load(name)
    cv2.imwrite(os.path.join(OUT, f'mask_{name}.png'), mask)
    path = os.path.join(OUT, f'fit_{name}.json')
    result = json.load(open(path, encoding='utf-8')) if os.path.exists(path) else {}
    print(f'photo {name}: sticker mask {int((mask > 0).sum())} px, {mask.shape[1]}x{mask.shape[0]}', flush=True)
    # One registration at a middling triple, from the hand-picked corners; every triple starts from it, so
    # all are compared from the same place rather than from wherever the last one ended.
    ref = '0.880,0.757,0.631'
    H0, _ = cv2.findHomography(PENT, crop)  # the pattern has 5-fold symmetry: any corner order start will do
    Href = fit_one([(o['kind'], np.array(o['pts'])) for o in outlines[ref]], mask, H0 / H0[2, 2])

    def evaluate(c):
        if c not in result:
            polys = [(o['kind'], np.array(o['pts'])) for o in outlines[c]]
            H = fit_one(polys, mask, Href)
            sc = score(polys, H, mask)
            result[c] = dict(H=H.tolist(), **sc)
            json.dump(result, open(path, 'w', encoding='utf-8'))
            print(f'  {c}: dice {sc["all"]:.4f}  ' + ' '.join(f'{k} {sc[k]:.2f}' for k in FAMILIES), flush=True)
        return result[c]['all']

    if arg != 'search':
        for c in arg.split(';'):
            evaluate(c)
        return
    best = [float(v) for v in ref.split(',')]
    for step in (0.012, 0.006):
        while True:
            moved = False
            for i in range(3):
                for sign in (1, -1):
                    while True:
                        cand = list(best)
                        cand[i] += sign * step
                        k = key_of(cand)
                        if k not in outlines or evaluate(k) <= evaluate(key_of(best)) + 5e-4:
                            break
                        best, moved = cand, True
            if not moved:
                break
    print(f'photo {name} best {key_of(best)} dice {evaluate(key_of(best)):.4f}', flush=True)


if __name__ == '__main__':
    main()
