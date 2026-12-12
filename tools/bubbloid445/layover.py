"""Lay the face-on render over a real photo of the same face and score it.

    python layover.py <photo> <face> x1,y1 x2,y2 x3,y3 x4,y4

<photo> is a file in dev-assets/bubbloid4x4x5/photos/ (name without extension), <face> is F, R (the 4x5
faces) or U (the 4x4 face), and the four points are the face's corners in the photo, in pixels, in the
order top-left, top-right, bottom-right, bottom-left (U: the front edge is the bottom one). The photo is
warped to the face-on frame of render.gen.ts, then:

  * silhouette IoU: the plastic box outline against the photo's (not the backdrop), which tests the
    proportions (a 4x5 face is S : S+1 = 0.828);
  * sticker Dice: the model's sticker mask against the photo's bright pixels.

Writes fit-out/bubbloid445/layover-<photo>-<face>.png: [photo | render | 50/50 | photo + outlines].
Scores are only meaningful for a photo taken straight on, of the puzzle solved or scrambled (any
position fills the same sticker shapes) and with the face filling the picture.

    python layover.py --selftest        # warps the render itself by a known homography, expects Dice ~ 1
"""
import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
PHOTOS = ROOT / "dev-assets" / "bubbloid4x4x5" / "photos"
OUT = ROOT / "fit-out" / "bubbloid445"
MARGIN, PPU = 0.25, 100
S = 2 * (1 + np.sqrt(2))
FACE_UNITS = {"F": (S, S + 1), "R": (S, S + 1), "U": (S, S)}   # width, height in d


def load_render(face):
    colour = cv2.imread(str(OUT / f"{face}.ppm"))
    mask = cv2.imread(str(OUT / f"{face}.pgm"), cv2.IMREAD_GRAYSCALE)
    if colour is None or mask is None:
        sys.exit("run the render first: npx vitest run -c tools/bubbloid445/vitest.config.ts render")
    return colour, mask


def rectify(img, corners, face):
    w, h = FACE_UNITS[face]
    m = MARGIN * PPU
    W, H = w * PPU, h * PPU
    dst = np.float32([(m, m), (m + W, m), (m + W, m + H), (m, m + H)])
    M = cv2.getPerspectiveTransform(np.float32(corners), dst)
    return cv2.warpPerspective(img, M, (round(W + 2 * m), round(H + 2 * m)), flags=cv2.INTER_CUBIC,
                               borderValue=(255, 255, 255))


def score(rect, render, mask):
    body = mask > 0
    fg = (rect.min(axis=2) < 232).astype(np.uint8)
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((9, 9)))
    cnts = cv2.findContours(fg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]
    sil = np.zeros(fg.shape, np.uint8)
    cv2.drawContours(sil, [max(cnts, key=cv2.contourArea)], -1, 1, cv2.FILLED)
    sil = sil.astype(bool)
    iou = (sil & body).sum() / (sil | body).sum()
    sticker_photo = (rect.max(axis=2) > 112) & sil
    sticker_model = mask == 255
    both = sil & body
    a, b = sticker_photo & both, sticker_model & both
    dice = 2 * (a & b).sum() / (a.sum() + b.sum())
    return iou, dice, sticker_model, body


def sheet(name, face, rect, render, sticker_model, body, iou, dice):
    blend = cv2.addWeighted(rect, 0.5, render, 0.5, 0)
    lines = rect.copy()
    cnts = cv2.findContours(sticker_model.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0]
    cv2.drawContours(lines, cnts, -1, (255, 0, 255), 1)
    cnts = cv2.findContours(body.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]
    cv2.drawContours(lines, cnts, -1, (255, 160, 0), 1)
    row = np.hstack([rect, render, blend, lines])
    cv2.putText(row, f"{name} {face}  IoU {iou:.3f}  Dice {dice:.3f}", (8, row.shape[0] - 10), 0, 0.6, (0, 0, 0), 2)
    out = OUT / f"layover-{name}-{face}.png"
    cv2.imwrite(str(out), row)
    print(f"{name} {face}: silhouette IoU {iou:.3f}  sticker Dice {dice:.3f}  -> {out}")


if __name__ == "__main__":
    if sys.argv[1:2] == ["--selftest"]:
        # Pipeline check only: NOT evidence about the real puzzle.
        for face in ("F", "U"):
            render, mask = load_render(face)
            H = np.array([[0.93, 0.07, 30], [-0.05, 0.95, 18], [0.00008, -0.00004, 1]], float)
            fake = cv2.warpPerspective(render, H, (render.shape[1] + 80, render.shape[0] + 60), borderValue=(255, 255, 255))
            w, h = FACE_UNITS[face]
            m = MARGIN * PPU
            quad = np.float32([(m, m), (m + w * PPU, m), (m + w * PPU, m + h * PPU), (m, m + h * PPU)])
            corners = cv2.perspectiveTransform(quad[None], H)[0]
            rect = rectify(fake, corners, face)
            iou, dice, sm, body = score(rect, render, mask)
            sheet("selftest", face, rect, render, sm, body, iou, dice)
    else:
        name, face = sys.argv[1], sys.argv[2]
        corners = [tuple(float(v) for v in a.split(",")) for a in sys.argv[3:7]]
        photo = next(p for p in PHOTOS.glob(f"{name}.*"))
        img = cv2.imread(str(photo))
        render, mask = load_render(face)
        rect = rectify(img, corners, face)
        iou, dice, sm, body = score(rect, render, mask)
        sheet(name, face, rect, render, sm, body, iou, dice)
