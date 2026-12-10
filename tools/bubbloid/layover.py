"""Lay the rendered meshes over the product photos and score them.

Columns: photo | render | 50/50 | photo with the render's sticker outlines. Scores, both ways pixels
of the same fitted camera: silhouette IoU (box and proportions) and sticker Dice (cut pattern).
"""
import json

import cv2
import numpy as np

from rectify import OUT, PHOTOS

WIDTH = 480

rows = []
for cam in json.loads((OUT / "cameras.json").read_text()):
    name = cam["name"]
    img = cv2.imread(str(PHOTOS / f"{name}.jpg"))
    photo = cv2.resize(img, None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC)
    render = cv2.imread(str(OUT / f"{name}.ppm"))
    mask = cv2.imread(str(OUT / f"{name}.pgm"), cv2.IMREAD_GRAYSCALE)

    # Photo silhouette: everything that is not the white backdrop, holes filled. White stickers are
    # enclosed by black plastic, so filling the outer contour keeps them.
    fg = (photo.min(axis=2) < 232).astype(np.uint8)
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((9, 9)))
    outer = max(cv2.findContours(fg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)
    sil = np.zeros(fg.shape, np.uint8)
    cv2.drawContours(sil, [outer], -1, 1, cv2.FILLED)
    sil = sil.astype(bool)
    body = mask > 0
    iou = (sil & body).sum() / (sil | body).sum()

    sticker_photo = (photo.max(axis=2) > 112) & sil
    sticker_model = mask == 255
    both = sil & body
    a, b = sticker_photo & both, sticker_model & both
    dice = 2 * (a & b).sum() / (a.sum() + b.sum())
    print(f"{name:10s} silhouette IoU {iou:.3f}  sticker Dice {dice:.3f}")

    blend = cv2.addWeighted(photo, 0.5, render, 0.5, 0)
    lines = photo.copy()
    cnts = cv2.findContours(sticker_model.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0]
    cv2.drawContours(lines, cnts, -1, (255, 0, 255), 2)
    cnts = cv2.findContours(body.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]
    cv2.drawContours(lines, cnts, -1, (255, 160, 0), 2)
    h = round(WIDTH * photo.shape[0] / photo.shape[1])
    row = np.hstack([cv2.resize(i, (WIDTH, h), interpolation=cv2.INTER_AREA) for i in (photo, render, blend, lines)])
    cv2.putText(row, f"{name}  IoU {iou:.3f}  Dice {dice:.3f}", (WIDTH + 8, h - 10), 0, 0.6, (0, 0, 0), 2)
    cv2.imwrite(str(OUT / f"layover-{name}.png"), np.hstack([cv2.resize(i, (900, round(900 * photo.shape[0] / photo.shape[1]))) for i in (blend, lines)]))
    rows.append(row)

cv2.imwrite(str(OUT / "layover-sheet.png"), np.vstack(rows))
