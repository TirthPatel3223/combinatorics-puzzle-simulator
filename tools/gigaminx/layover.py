"""Layover: the app's final face-on render (render.gen.ts) laid over real face-on photos.

For each photo, the homography found by fit.py for the app's cut depths (CUT_OUTER, CUT_INNER in
src/gigaminx/config.ts) carries the canonical face onto the photo. The render of the real meshes is warped by it and compared
with the photo's sticker mask: Dice and IoU overall and per family, and the number of separate stickers
(31 means none split or merged). One sheet per photo: real | render | 50/50 blend | photo + outlines.

    python -I tools/gigaminx/layover.py
"""

import json
import os
import re
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
import fit  # noqa: E402

ROOT = fit.ROOT
OUT = fit.OUT
N = 1200
EXTENT = 0.95
S = N / (2 * EXTENT)
# canonical pixel of the render -> canonical face coordinates (x right, z down)
C = np.array([[1 / S, 0, -N / (2 * S)], [0, 1 / S, -N / (2 * S)], [0, 0, 1.0]])


def read_cut():
    src = open(os.path.join(ROOT, 'src', 'gigaminx', 'config.ts'), encoding='utf-8').read()
    o = float(re.search(r'export const CUT_OUTER = ([0-9.]+);', src).group(1))
    i = float(re.search(r'export const CUT_INNER = ([0-9.]+);', src).group(1))
    return o, i


def iou(a, b):
    a, b = a > 0, b > 0
    u = (a | b).sum()
    return (a & b).sum() / u if u else 0.0


def components(mask, region):
    n, _ = cv2.connectedComponents(((mask > 0) & region).astype(np.uint8))
    return n - 1


def main():
    o, i = read_cut()
    key = f'{o:.2f},{i:.3f}'
    fits = {n: json.load(open(os.path.join(OUT, f'fit_{n}.json'), encoding='utf-8')) for n in fit.PHOTO_SET if os.path.exists(os.path.join(OUT, f'fit_{n}.json'))}
    plastic = cv2.imread(os.path.join(OUT, 'render_plastic.pgm'), 0)
    family = cv2.imread(os.path.join(OUT, 'render_family.pgm'), 0)
    table = {}
    for name in fit.PHOTO_SET:
        if name not in fits or key not in fits[name]:
            print(f'photo {name}: no fit at depths {key}; run fit.py for them')
            continue
        im, mask, _ = fit.load(name)
        H = np.array(fits[name][key]['H'])
        M = H @ C
        h, w = mask.shape
        warp = lambda img, interp=cv2.INTER_LINEAR: cv2.warpPerspective(cv2.GaussianBlur(img, (0, 0), 1.2), M, (w, h), flags=interp)
        pl = warp(plastic)
        model = (pl > 190).astype(np.uint8) * 255
        body = (pl > 40).astype(np.uint8) * 255
        fam = {k: (warp(((family == k) * 255).astype(np.uint8)) > 127).astype(np.uint8) * 255 for k in range(1, 7)}
        region = fit.roi(H, mask.shape, 1.0)
        row = dict(
            dice=fit.dice(model[region], mask[region]),
            iou=iou(model[region], mask[region]),
            model_stickers=components(model, region),
            photo_stickers=components(mask, region),
        )
        for k, nm in enumerate(fit.FAMILIES, start=1):
            near = cv2.dilate(fam[k], np.ones((5, 5), np.uint8)) > 0
            row[nm] = fit.dice(fam[k][region & near], mask[region & near])
        table[name] = row

        # sheet
        ys, xs = np.nonzero(region)
        pad = 12
        x0, x1, y0, y1 = max(0, xs.min() - pad), min(w, xs.max() + pad), max(0, ys.min() - pad), min(h, ys.max() + pad)
        crop = lambda a: a[y0:y1, x0:x1]
        real = crop(im)
        render = np.zeros_like(im)
        render[body > 0] = (40, 40, 40)
        render[model > 0] = (190, 120, 245)  # a pink for the stickers
        blend = cv2.addWeighted(im, 0.5, render, 0.5, 0)
        outl = im.copy()
        for m, col in ((model, (255, 255, 0)), (body, (0, 200, 255))):
            cs, _ = cv2.findContours(m, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
            cv2.drawContours(outl, cs, -1, col, 1)
        panels = []
        for p in (real, crop(render), crop(blend), crop(outl)):
            sc = 520 / p.shape[0]
            panels.append(cv2.resize(p, None, fx=sc, fy=sc, interpolation=cv2.INTER_AREA))
        sheet = np.hstack(panels)
        cv2.putText(sheet, f'photo {name}  depths {key}  dice {row["dice"]:.3f}', (8, 20), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 0), 2)
        cv2.imwrite(os.path.join(OUT, f'layover_{name}.png'), sheet)

    print(f'depths {key}')
    for name, row in table.items():
        print(
            f'photo {name}: dice {row["dice"]:.3f} iou {row["iou"]:.3f} | '
            + ' '.join(f'{k} {row[k]:.3f}' for k in fit.FAMILIES)
            + f' | stickers: model {row["model_stickers"]}, photo {row["photo_stickers"]}'
        )
    json.dump(table, open(os.path.join(OUT, 'layover.json'), 'w', encoding='utf-8'), indent=1)


if __name__ == '__main__':
    main()
