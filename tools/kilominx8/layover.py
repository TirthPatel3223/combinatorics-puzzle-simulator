"""Layover: the app's final face-on render (render.gen.ts) laid over real face-on photos.

The only thing fitted here is where the face sits in the photo: a homography (move, scale, rotate, tilt) that
carries the rendered face onto the picture, found by aligning the two masks. It cannot bend a row or change
its width against the others, which is what the model decides. On the black puzzle the masks are the stickers;
on the stickerless one the flat coloured plastic, which the render marks too. Scores: Dice and IoU, overall
and for each family of pieces, and the number of separate pieces of colour. The two wrong models are aligned
and scored the same way. One sheet per photo: real | render | 50/50 blend | photo + render outlines.

    npx vitest run -c tools/kilominx8/vitest.config.ts render
    python -I tools/kilominx8/layover.py

ss_04 and ac_68 gave the cuts, dp_0 only the sticker margins; ac_67 and cb_00 were used in no fit.
"""

import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fit  # noqa: E402

OUT = fit.OUT
N, EXTENT = 1200, 0.8
S = N / (2 * EXTENT)
C = np.array([[1 / S, 0, -N / (2 * S)], [0, 1 / S, -N / (2 * S)], [0, 0, 1.0]])  # render pixel -> face
KINDS = ['corner', 'wing1', 'wing2', 'wing3', 'x1', 'x2', 'x3', 'o12a', 'o12b', 'o13a', 'o13b', 'o23a', 'o23b', 'cap']
FAMILY = {'corner': ['corner'], 'wing': ['wing1', 'wing2', 'wing3'], 'x-centre': ['x1', 'x2', 'x3'],
          'oblique': [k for k in KINDS if k[0] == 'o'], 'cap': ['cap']}


def align(render, p, roi):
    W = (p.H0 @ C).astype(np.float32)
    W /= W[2, 2]
    for blur in (15, 7, 3):
        _, W = cv2.findTransformECC(render.astype(np.float32), p.soft.astype(np.float32), W, cv2.MOTION_HOMOGRAPHY,
                                    (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 150, 1e-7), roi * 255, blur)
    return W.astype(float)


def score(name):
    """One photo: its sheet, its scores and a line of text."""
    cv2.setNumThreads(2)
    read = lambda n: cv2.imread(os.path.join(OUT, n + '.pgm'), 0)
    renders = {n: read(n) for n in ('render', 'render_planes', 'render_cone')}
    family = read('family')
    p = fit.Photo(name)
    cfg = {**fit.PHOTO_SET, **fit.HELD_OUT}[name]
    h, w = p.mask.shape
    level = 200 if p.stickered else 120
    row = {}
    for key, img in renders.items():
        mask = img > level
        roi = cv2.dilate(p.roi, np.ones((9, 9), np.uint8))
        if 'skip_middle' in cfg:
            cv2.fillPoly(roi, [np.round(fit.project(p.H0, fit.PENT * cfg['skip_middle'] * 1.25)).astype(np.int32)], 0)
        M = align(cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 0.8), p, roi)
        to_face = M @ np.linalg.inv(C)
        region = np.zeros((h, w), np.uint8)
        cv2.fillPoly(region, [np.round(fit.project(to_face, fit.PENT * 0.99)).astype(np.int32)], 1)
        if 'skip_middle' in cfg:
            cv2.fillPoly(region, [np.round(fit.project(to_face, fit.PENT * cfg['skip_middle'] * 1.25)).astype(np.int32)], 0)
        warp = lambda m: cv2.warpPerspective(cv2.GaussianBlur((m * 255).astype(np.uint8), (0, 0), 0.8), M, (w, h)) > 127
        model = warp(mask)
        a, b = model & (region > 0), (p.mask > 0) & (region > 0)
        d = lambda a, b: round(float(2 * (a & b).sum() / max(1, a.sum() + b.sum())), 3)
        r = dict(dice=d(a, b), iou=round(float((a & b).sum() / (a | b).sum()), 3))
        row[key] = r
        if key != 'render':
            continue
        near = {f: cv2.dilate(warp(mask & np.isin(family, [KINDS.index(k) + 1 for k in ks])).astype(np.uint8),
                              np.ones((3, 3), np.uint8)) > 0 for f, ks in FAMILY.items()}
        r['family'] = {f: d(a & m, b & m) for f, m in near.items() if (a & m).sum() > 50}
        count = lambda m: sum(s[4] > 30 for s in cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=4)[2][1:])
        r['count'] = [int(count(a)), int(count(b))]
        r['px'] = round(float(np.sqrt(region.sum())) / p.sc)
        drawn = np.zeros_like(p.im)
        drawn[warp(img > 40)] = (45, 45, 45)
        drawn[model] = (190, 120, 245)
        outlined = p.im.copy()
        cs, _ = cv2.findContours(model.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
        cv2.drawContours(outlined, cs, -1, (0, 255, 255), 1)
        sheet = np.hstack([cv2.resize(i, (round(w * 620 / h), 620), interpolation=cv2.INTER_AREA)
                           for i in (p.im, drawn, cv2.addWeighted(p.im, 0.5, drawn, 0.5, 0), outlined)])
        cv2.imwrite(os.path.join(OUT, f'layover_{name}.png'), sheet)
    r = row['render']
    return row, (f"{name}{'  (held out)' if name in fit.HELD_OUT else ''}: dice {r['dice']} iou {r['iou']} {r['family']} pieces "
                 f"model/photo {r['count']} | planes off {row['render_planes']['dice']}, cone off {row['render_cone']['dice']}")


def main():
    names = [*fit.PHOTO_SET, *fit.HELD_OUT]
    table = {}
    with ProcessPoolExecutor(max_workers=5) as pool:
        for name, (row, text) in zip(names, pool.map(score, names)):
            table[name] = row
            print(text, flush=True)
    json.dump(table, open(os.path.join(OUT, 'layover.json'), 'w', encoding='utf-8'), indent=1)


if __name__ == '__main__':
    main()
