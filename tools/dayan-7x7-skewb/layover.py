"""Lay the app's rendered meshes over the photos of the real puzzle and score them.

Columns: photo | render | 50/50 | photo with the render's sticker outlines.

Museum photo (black body, stickers stand out): sticker Dice of the whole pattern, and per piece family the
mean Dice of single stickers, each against the photo just around it (so a small registration error does
not count against the shapes).
Shop photo (stickerless, only the gaps between pieces show): correlation of the render's gaps with the
photo's gap map, and the share of the model's gap length that sits on a real gap.

    npx vitest run -c tools/dayan-7x7-skewb/vitest.config.ts export
    python tools/dayan-7x7-skewb/fit.py ; python tools/dayan-7x7-skewb/fit_shop.py
    npx vitest run -c tools/dayan-7x7-skewb/vitest.config.ts render
    python tools/dayan-7x7-skewb/layover.py          # fit-out/dayan-7x7-skewb/layover-sheet.png
"""
import json

import cv2
import numpy as np

from camera import dice
from photos import OUT, groove_map, ignore_region, load, sticker_mask

KINDS = ["tip", "corner", "edge", "centre", "bar", "square"]
WIDTH = 520


def read_pgm(path):
    return cv2.imread(str(path), cv2.IMREAD_GRAYSCALE)


def per_sticker(model, kinds, photo):
    """Mean Dice of single stickers, by family, each against the photo within 9 px of it."""
    count, labels, stats, _ = cv2.connectedComponentsWithStats(model.astype(np.uint8))
    by = {k: [] for k in KINDS}
    for i in range(1, count):
        one = labels == i
        if one.sum() < 150:  # slivers at the silhouette
            continue
        kind = KINDS[int(np.bincount(kinds[one]).argmax()) - 1]
        near = cv2.dilate(one.astype(np.uint8), np.ones((19, 19))).astype(bool)
        by[kind].append(dice(one, photo & near))
    return by


def outlines(mask):
    return cv2.findContours(mask.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0]


def main():
    rows, report = [], {}
    for cam in json.loads((OUT / "cameras.json").read_text()):
        name = cam["name"]
        img = load(name)
        render = cv2.imread(str(OUT / f"{name}.ppm"))
        mask = read_pgm(OUT / f"{name}.pgm")
        kinds = read_pgm(OUT / f"{name}.kind.pgm")
        model = mask > 128
        skip = ignore_region(name, img)
        model &= ~skip
        photo = sticker_mask(name, img)
        line = {}
        if name.startswith("museum"):
            line["sticker Dice"] = dice(model, photo)
            by = per_sticker(model, kinds, photo)
            line["single-sticker Dice by family"] = {k: (round(float(np.mean(v)), 3), len(v)) for k, v in by.items() if v}
            allv = [d for v in by.values() for d in v]
            line["single-sticker Dice mean / worst"] = (round(float(np.mean(allv)), 3), round(float(np.min(allv)), 3))
            diamonds = model & np.isin(kinds, [KINDS.index(k) + 1 for k in ("corner", "centre", "bar", "square")])
            near = cv2.dilate(diamonds.astype(np.uint8), np.ones((19, 19))).astype(bool)
            line["diamond Dice (corner, centre, bar, square pooled, against the photo within 9 px)"] = round(float(dice(diamonds, photo & near)), 3)
            tri = model & np.isin(kinds, [KINDS.index(k) + 1 for k in ("tip", "edge")])
            line["triangle Dice (tip, edge pooled)"] = round(float(dice(tri, photo & cv2.dilate(tri.astype(np.uint8), np.ones((19, 19))).astype(bool))), 3)
            line["connected stickers"] = int(cv2.connectedComponents(model.astype(np.uint8))[0] - 1)
        else:
            gaps = groove_map(img)
            gm = cv2.dilate(gaps.astype(np.uint8), np.ones((5, 5))).astype(bool)
            silh = (mask > 0) & ~skip
            lines_model = silh & ~model  # the render's gaps (plastic between stickers) inside the puzzle
            thin = cv2.ximgproc.thinning((lines_model * 255).astype(np.uint8)) > 0 if hasattr(cv2, "ximgproc") else lines_model
            line["model gap pixels on a photographed gap"] = float((lines_model & gm).sum() / lines_model.sum())
            line["photographed gap pixels explained by a model gap"] = float((gaps & cv2.dilate(lines_model.astype(np.uint8), np.ones((5, 5))).astype(bool) & ~skip).sum() / (gaps & ~skip).sum())
        report[name] = line
        print(name, json.dumps(line))

        shown = np.where((mask > 0)[..., None], render, img)
        blend = cv2.addWeighted(img, 0.5, shown, 0.5, 0)
        lines = img.copy()
        cv2.drawContours(lines, outlines(model), -1, (255, 0, 255), 2)
        ys, xs = np.nonzero(mask > 0)
        crop = lambda i: i[max(0, ys.min() - 16): ys.max() + 16, max(0, xs.min() - 16): xs.max() + 16]
        cols = [crop(i) for i in (img, shown, blend, lines)]
        h = round(WIDTH * cols[0].shape[0] / cols[0].shape[1])
        row = np.hstack([cv2.resize(i, (WIDTH, h), interpolation=cv2.INTER_AREA) for i in cols])
        cv2.putText(row, name, (WIDTH + 8, h - 10), 0, 0.6, (0, 0, 0), 2)
        rows.append(row)
        cv2.imwrite(str(OUT / f"layover-{name}.png"), row)

    height = max(r.shape[0] for r in rows)
    rows = [cv2.copyMakeBorder(r, 0, height - r.shape[0], 0, 0, cv2.BORDER_CONSTANT, value=(255, 255, 255)) for r in rows]
    cv2.imwrite(str(OUT / "layover-sheet.png"), np.vstack(rows))
    (OUT / "layover.json").write_text(json.dumps(report, indent=1))


if __name__ == "__main__":
    main()
