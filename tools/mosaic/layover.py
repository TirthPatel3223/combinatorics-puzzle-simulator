"""Lay the app's rendered meshes over the product photos and score them.

Columns: photo | render | 50/50 | photo with the render's sticker outlines. Scores, all in the pixels of
the same fitted camera: silhouette IoU (the cube's shape), sticker Dice (the whole pattern), and the mean
Dice of single stickers of each family, each compared with the photo just around itself.

    python fit.py --cameras
    npx vitest run -c tools/mosaic/vitest.config.ts render
    python layover.py
"""
import json

import cv2
import numpy as np

from fit import LEFT_OF_CUBE, OUT, PHOTOS, SCALE, sticker_mask

WIDTH = 480
# values written by render.gen.ts
FAMILIES = {"corner": 255, "petal": 224, "edge": 192}

rows = []
for cam in json.loads((OUT / "cameras.json").read_text()):
    name = cam["name"]
    img = cv2.imread(str(PHOTOS / f"{name}.jpg"))
    photo = cv2.resize(img, None, fx=SCALE, fy=SCALE, interpolation=cv2.INTER_CUBIC)
    render = cv2.imread(str(OUT / f"{name}.ppm"))
    mask = cv2.imread(str(OUT / f"{name}.pgm"), cv2.IMREAD_GRAYSCALE)

    # Photo silhouette: everything that is not the white backdrop, holes filled. White stickers are
    # enclosed by black plastic, so filling the outer contour keeps them.
    fg = (photo.min(axis=2) < 232).astype(np.uint8)
    fg[:, : LEFT_OF_CUBE.get(name, 0) * SCALE] = 0
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((9, 9)))
    outer = max(cv2.findContours(fg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)
    sil = np.zeros(fg.shape, np.uint8)
    cv2.drawContours(sil, [outer], -1, 1, cv2.FILLED)
    sil = sil.astype(bool)
    body = mask > 0
    iou = (sil & body).sum() / (sil | body).sum()

    sticker_photo = (cv2.resize(sticker_mask(img), photo.shape[1::-1], interpolation=cv2.INTER_CUBIC) > 0.5) & sil
    sticker_model = mask > 128
    both = sil & body
    a, b = sticker_photo & both, sticker_model & both
    dice = 2 * (a & b).sum() / (a.sum() + b.sum())

    per_family = {}
    for family, value in FAMILIES.items():
        count, labels = cv2.connectedComponents((mask == value).astype(np.uint8))
        scores = []
        for k in range(1, count):
            one = labels == k
            if one.sum() < 150:  # slivers seen almost edge-on
                continue
            near = cv2.dilate(one.astype(np.uint8), np.ones((9, 9))).astype(bool)
            seen = sticker_photo & near
            scores.append(2 * (one & seen).sum() / (one.sum() + seen.sum()))
        per_family[family] = (float(np.mean(scores)), float(np.min(scores)), len(scores))
    print(f"{name:22s} silhouette IoU {iou:.3f}  sticker Dice {dice:.3f}  " +
          "  ".join(f"{f} {m:.3f} (worst {w:.3f}, n={n})" for f, (m, w, n) in per_family.items()))

    blend = cv2.addWeighted(photo, 0.5, render, 0.5, 0)
    lines = photo.copy()
    contours = cv2.findContours(sticker_model.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0]
    cv2.drawContours(lines, contours, -1, (255, 0, 255), 2)
    contours = cv2.findContours(body.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]
    cv2.drawContours(lines, contours, -1, (255, 160, 0), 2)

    ys, xs = np.nonzero(sil | body)
    crop = lambda i: i[max(0, ys.min() - 12): ys.max() + 12, max(0, xs.min() - 12): xs.max() + 12]
    photo, render, blend, lines = map(crop, (photo, render, blend, lines))
    h = round(WIDTH * photo.shape[0] / photo.shape[1])
    row = np.hstack([cv2.resize(i, (WIDTH, h), interpolation=cv2.INTER_AREA) for i in (photo, render, blend, lines)])
    cv2.putText(row, f"{name}  IoU {iou:.3f}  Dice {dice:.3f}", (WIDTH + 8, h - 10), 0, 0.6, (0, 0, 0), 2)
    rows.append(row)
    cv2.imwrite(str(OUT / f"layover-{name}.png"), np.hstack([blend, lines]))

height = max(r.shape[0] for r in rows)
rows = [cv2.copyMakeBorder(r, 0, height - r.shape[0], 0, 0, cv2.BORDER_CONSTANT, value=(255, 255, 255)) for r in rows]
cv2.imwrite(str(OUT / "layover-sheet.png"), np.vstack(rows))
