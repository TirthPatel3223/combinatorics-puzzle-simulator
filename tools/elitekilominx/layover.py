"""Layover: the app's final face-on render (render.gen.ts) laid over real face-on photos.

The only thing fitted here is where the face sits in the photo: a homography (move, scale, rotate, tilt)
that carries the rendered face onto the picture, found by aligning the two sticker masks. It cannot bend a
sticker's curved sides or change their widths against the black star, which are what the model decides.
Scores: Dice and IoU of the sticker masks, overall and for each of the 45 stickers (grouped by their
distance from the middle of the face), and the number of separate stickers (45 means none split or merged). The wrong model
(inner cone 3 degrees narrow, planes 1.3 mm out) is aligned and scored the same way. One sheet per
photo: real | render | 50/50 blend | photo + render outlines.

    npx vitest run -c tools/elitekilominx/vitest.config.ts render
    python -I tools/elitekilominx/layover.py

k00 and k01 are the photos the cuts were chosen on; the other four were held out of that (p02 shows
another face, c00 is another shop's photo, and k02 has its front layer part way through a turn).
"""

import json
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
import fit  # noqa: E402

OUT = fit.OUT
N = 1200
EXTENT = 0.8
S = N / (2 * EXTENT)
# pixel of the render -> face coordinates (x right, y down)
C = np.array([[1 / S, 0, -N / (2 * S)], [0, 1 / S, -N / (2 * S)], [0, 0, 1.0]])


# (the outermost come as they do on the face: midwings nearest, then wings, then corners)
FAMILIES = (('xinner', 0, 5), ('oblique', 5, 15), ('xouter', 15, 20), ('midwing', 20, 30), ('wing', 30, 40), ('corner', 40, 45))


def align(render, mask, roi, H0):
    """Homography face -> photo that lays the render's stickers over the photo's sticker mask."""
    template = ((render > 190) * 1.0).astype(np.float32)
    image = mask.astype(np.float32)
    W = (H0 @ C).astype(np.float32)
    W /= W[2, 2]
    for blur in (7, 3):
        _, W = cv2.findTransformECC(
            template, image, W, cv2.MOTION_HOMOGRAPHY,
            (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-7), roi * 255, blur,
        )
    return W.astype(float)


def scores(render, mask, roi, M):
    h, w = mask.shape
    warp = lambda img: cv2.warpPerspective(cv2.GaussianBlur(img, (0, 0), 0.8), M, (w, h), flags=cv2.INTER_LINEAR)
    model = warp(((render > 190) * 255).astype(np.uint8)) > 127
    body = warp(((render > 40) * 255).astype(np.uint8)) > 127
    region = roi > 0
    a, b = model & region, (mask > 0) & region
    n, labels, stats, centres = cv2.connectedComponentsWithStats(a.astype(np.uint8))
    # each sticker's family by its distance from the middle of the face
    middle = fit.project(M @ np.linalg.inv(C), np.zeros((1, 2)))[0]
    found = []
    for k in range(1, n):
        if stats[k, cv2.CC_STAT_AREA] < 50:
            continue
        one = labels == k
        near = cv2.dilate(one.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
        found.append((np.linalg.norm(centres[k] - middle), 2 * (one & b).sum() / (one.sum() + (b & near).sum())))
    found.sort()
    stickers = {name: round(float(min(v for _, v in found[i:j])), 3) for name, i, j in
                FAMILIES} if len(found) == 45 else 'not all in view'
    count = lambda m: sum(1 for s in cv2.connectedComponentsWithStats(m.astype(np.uint8))[2][1:] if s[cv2.CC_STAT_AREA] > 60)
    return dict(
        dice=2 * (a & b).sum() / (a.sum() + b.sum()),
        iou=(a & b).sum() / (a | b).sum(),
        stickers=stickers,
        model_stickers=count(a),
        photo_stickers=count(b),
    ), model, body


def main():
    renders = {n: cv2.imread(os.path.join(OUT, n + '.pgm'), 0) for n in ('render', 'render_wrong')}
    fits = json.load(open(os.path.join(OUT, 'fit.json'), encoding='utf-8'))['plane+plane+coneM']
    table = {}
    for name in fit.FIT_PHOTOS + fit.HELD_OUT:
        im, mask, roi, verts = fit.load(name)
        H0 = np.array(fits[name]['H'][name]) if name in fits else fit.Photo(name).H0
        row = {}
        for key, render in renders.items():
            M = align(render, mask, roi, H0)
            # score inside the face's own outline, as the alignment places it
            region = np.zeros_like(roi)
            cv2.fillPoly(region, [np.round(fit.project(M @ np.linalg.inv(C), fit.PENT * 0.985)).astype(np.int32)], 1)
            for x0, y0, x1, y1 in fit.PHOTO_SET[name].get('ignore', []):
                sc = fit.PHOTO_SET[name]['width'] / cv2.imread(os.path.join(fit.PHOTOS, name + '.jpg')).shape[1]
                region[int(y0 * sc):int(y1 * sc), int(x0 * sc):int(x1 * sc)] = 0
            row[key], model, body = scores(render, mask, region, M)
            if key != 'render':
                continue
            ys, xs = np.nonzero(roi)
            x0, x1, y0, y1 = xs.min() - 14, xs.max() + 14, ys.min() - 14, ys.max() + 14
            crop = lambda a: a[max(0, y0):y1, max(0, x0):x1]
            drawn = np.zeros_like(im)
            drawn[body] = (40, 40, 40)
            drawn[model] = (190, 120, 245)  # pink for the model's stickers
            blend = cv2.addWeighted(im, 0.5, drawn, 0.5, 0)
            outlined = im.copy()
            contours, _ = cv2.findContours(model.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
            cv2.drawContours(outlined, contours, -1, (255, 0, 255) if name in fit.FIT_PHOTOS else (255, 255, 0), 2)
            panels = []
            for p in (im, drawn, blend, outlined):
                p = crop(p)
                panels.append(cv2.resize(p, (round(p.shape[1] * 560 / p.shape[0]), 560), interpolation=cv2.INTER_AREA))
            sheet = np.hstack(panels)
            cv2.putText(sheet, f'{name} dice {row[key]["dice"]:.3f}', (8, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 140, 0), 2)
            cv2.imwrite(os.path.join(OUT, f'layover_{name}.png'), sheet)
        table[name] = row
        r, w = row['render'], row['render_wrong']
        held = 'held out' if name in fit.HELD_OUT else 'fitted'
        print(f'{name} ({held}): dice {r["dice"]:.3f} iou {r["iou"]:.3f} lowest sticker of each family {r["stickers"]} '
              f'count model {r["model_stickers"]} photo {r["photo_stickers"]} | wrong model dice {w["dice"]:.3f}')
    json.dump(table, open(os.path.join(OUT, 'layover.json'), 'w', encoding='utf-8'), indent=1)


if __name__ == '__main__':
    main()
