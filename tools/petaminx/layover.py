"""Layover: the app's final face-on render (render.gen.ts) laid over real photos.

Each photo's face is registered by its outline alone (the homography of fitlines.py: the five edges where
the face meets its neighbours), which does not depend on any cut depth, so the piece shapes and row
widths are an independent check. The render of the real meshes is warped by it and compared with the
photo's tile mask (the face's colour, minus the dark gaps): Dice and IoU overall and per family, and the
number of separate tiles (101 means none split or merged). One sheet per photo:
real | render | 50/50 blend | photo + outlines.

    python -I tools/petaminx/fitlines.py                                   # the registrations
    npx vitest run -c tools/petaminx/vitest.config.ts render               # the render
    python -I tools/petaminx/layover.py
"""

import json
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import faces  # noqa: E402

OUT = faces.OUT
N = 1800
S = N / faces.SPAN
# render pixel -> canonical face
C = np.array([[1 / S, 0, -N / (2 * S)], [0, 1 / S, -N / (2 * S)], [0, 0, 1.0]])
FAMILIES = ('centre', 't3', 't2', 't1', 'x3', 'x2', 'x1', 'o12a', 'o12b', 'o13a', 'o13b', 'o23a', 'o23b',
            'edge', 'wing3', 'wing2', 'wing1', 'corner')
# each photo's tile colour (OpenCV HSV) and how dark a gap is (black-hat of the grey image)
MASKS = {
    'Y': dict(test=lambda h, s, v: (s < 60) & (v > 150), gap=9),
    'G': dict(test=lambda h, s, v: (s < 60) & (v > 70), gap=14),
    'S': dict(test=lambda h, s, v: (s < 60) & (v > 150), gap=12),
}
# working size: the face's side in pixels after shrinking the photo (never enlarged)
SIDE = 620


def load(name, H):
    im = faces.load(name)
    a, b = faces.PENT[2], faces.PENT[3]
    p = np.c_[[a, b], [1, 1]] @ H.T
    p = p[:, :2] / p[:, 2:]
    sc = min(1.0, SIDE / np.linalg.norm(p[0] - p[1]))
    if sc < 1:
        im = cv2.resize(im, None, fx=sc, fy=sc, interpolation=cv2.INTER_AREA)
    H = np.diag([sc, sc, 1]) @ H
    side = np.linalg.norm(p[0] - p[1]) * sc
    cfg = MASKS[name]
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(np.int32)
    m = cfg['test'](hsv[..., 0], hsv[..., 1], hsv[..., 2]).astype(np.uint8) * 255
    grey = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    k = max(5, int(side / 45) | 1)
    bh = cv2.morphologyEx(grey, cv2.MORPH_BLACKHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)))
    m[bh > cfg['gap']] = 0
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    return im, m, H


def warp_pts(H, pts):
    p = np.c_[pts, np.ones(len(pts))] @ H.T
    return p[:, :2] / p[:, 2:3]


def region_of(H, shape):
    m = np.zeros(shape, np.uint8)
    cv2.fillPoly(m, [np.round(warp_pts(H, faces.PENT * 0.995)).astype(np.int32)], 255)
    return m > 0


def dice(a, b):
    a, b = a > 0, b > 0
    d = a.sum() + b.sum()
    return 2.0 * (a & b).sum() / d if d else 0.0


def iou(a, b):
    a, b = a > 0, b > 0
    u = (a | b).sum()
    return (a & b).sum() / u if u else 0.0


def components(mask, region):
    n, _, stats, _ = cv2.connectedComponentsWithStats(((mask > 0) & region).astype(np.uint8), connectivity=4)
    return int((stats[1:, cv2.CC_STAT_AREA] >= 12).sum())


def draw(polys, H, shape, scale=3):
    big = np.zeros((shape[0] * scale, shape[1] * scale), np.uint8)
    for pts in polys:
        cv2.fillPoly(big, [np.round(warp_pts(H, np.array(pts)) * scale).astype(np.int32)], 255)
    return cv2.resize(big, (shape[1], shape[0]), interpolation=cv2.INTER_AREA)


def main():
    fits = json.load(open(os.path.join(OUT, 'lines.json')))
    plastic = cv2.imread(os.path.join(OUT, 'render_plastic.pgm'), 0)
    family = cv2.imread(os.path.join(OUT, 'render_family.pgm'), 0)
    variants = json.load(open(os.path.join(OUT, 'outlines.json')))
    table = {}
    for name in MASKS:
        im, mask, H = load(name, np.array(fits[name]['H']))
        cv2.imwrite(os.path.join(OUT, f'mask_{name}.png'), mask)
        h, w = mask.shape
        M = H @ C
        sigma = max(0.0, 0.35 / np.sqrt(abs(np.linalg.det(M[:2, :2]))))

        def warp(img):
            return cv2.warpPerspective(cv2.GaussianBlur(img, (0, 0), max(0.5, sigma)), M, (w, h), flags=cv2.INTER_LINEAR)

        pl = warp(plastic)
        model = (pl > 165).astype(np.uint8) * 255
        body = (pl > 40).astype(np.uint8) * 255
        region = region_of(H, mask.shape)
        row = dict(dice=dice(model[region], mask[region]), iou=iou(model[region], mask[region]),
                   model_tiles=components(model, region), photo_tiles=components(mask, region),
                   perturbed={k: dice(draw(v, H, mask.shape)[region] > 127, mask[region]) for k, v in variants.items()})
        for k, fam in enumerate(FAMILIES, start=1):
            f = warp(((family == k) * 255).astype(np.uint8)) > 127
            near = cv2.dilate(f.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
            row[fam] = dice(f[region & near], mask[region & near])
        table[name] = row

        ys, xs = np.nonzero(region)
        pad = 10
        x0, x1, y0, y1 = max(0, xs.min() - pad), min(w, xs.max() + pad), max(0, ys.min() - pad), min(h, ys.max() + pad)
        render = np.zeros_like(im)
        render[body > 0] = (40, 40, 40)
        render[model > 0] = (190, 120, 245)  # a pink for the stickers
        blend = cv2.addWeighted(im, 0.5, render, 0.5, 0)
        outl = im.copy()
        cs, _ = cv2.findContours(model, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
        cv2.drawContours(outl, cs, -1, (255, 0, 255), 1)
        panels = []
        for p in (im, render, blend, outl):
            p = p[y0:y1, x0:x1]
            sc = 620 / p.shape[0]
            panels.append(cv2.resize(p, None, fx=sc, fy=sc, interpolation=cv2.INTER_CUBIC if sc > 1 else cv2.INTER_AREA))
        sheet = np.hstack(panels)
        cv2.putText(sheet, f'photo {name}  dice {row["dice"]:.3f}', (8, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 160, 0), 2)
        cv2.imwrite(os.path.join(OUT, f'layover_{name}.png'), sheet)

    for name, row in table.items():
        print(f'photo {name}: dice {row["dice"]:.3f} iou {row["iou"]:.3f} tiles model {row["model_tiles"]} photo {row["photo_tiles"]}')
        print('   ' + ' '.join(f'{k} {row[k]:.3f}' for k in FAMILIES))
        print('   outlines: ' + '  '.join(f'[{k}] {v:.3f}' for k, v in row['perturbed'].items()))
    json.dump(table, open(os.path.join(OUT, 'layover.json'), 'w'), indent=1)


if __name__ == '__main__':
    main()
