"""Lay the app's renders (render.gen.ts) over the reference photos and measure the agreement.

Writes fit-out/square1/layover-faces.png (the solved faces, rectified, against face-on renders) and
layover-views.png (the three photos against renders through their fitted cameras). Columns: photo,
render, half-and-half, photo with the render's sticker outlines. Dice is of the sticker masks.

  python -I tools/square1/layover.py
"""
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "fit-out" / "square1"
PHOTOS = ROOT / "dev-assets" / "square1"


def face_stickers(img, face):
    b, g, r = [img[..., i].astype(int) for i in range(3)]
    mask = {"front": (r - g > 90) & (r > 150), "right": (b - r > 18) & (b > 55), "top": (g - r > 40) & (g > 90)}[face]
    return cv2.morphologyEx(mask.astype(np.uint8) * 255, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))


def dice(a, b):
    a, b = a > 127, b > 127
    return 2 * (a & b).sum() / (a.sum() + b.sum())


def row(photo, name, mask_photo, label):
    render = cv2.imread(str(OUT / f"{name}.ppm"))
    mask = cv2.imread(str(OUT / f"{name}.pgm"), cv2.IMREAD_GRAYSCALE)
    stickers = np.where(mask == 255, 255, 0).astype(np.uint8)
    outlined = photo.copy()
    contours = cv2.findContours(stickers, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0]
    cv2.drawContours(outlined, contours, -1, (255, 255, 0), 1, cv2.LINE_AA)
    blend = cv2.addWeighted(photo, 0.5, render, 0.5, 0)
    score = dice(mask_photo, stickers)
    strip = np.hstack([photo, np.full((600, 8, 3), 160, np.uint8), render, np.full((600, 8, 3), 160, np.uint8),
                       blend, np.full((600, 8, 3), 160, np.uint8), outlined])
    cv2.rectangle(strip, (0, 0), (330, 26), (255, 255, 255), -1)
    cv2.putText(strip, f"{label}  Dice {score:.3f}", (6, 19), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 0, 0), 1, cv2.LINE_AA)
    print(f"{label}: Dice {score:.3f}")
    return strip


def sheet(rows, name):
    gap = np.full((8, rows[0].shape[1], 3), 160, np.uint8)
    out = rows[0]
    for r in rows[1:]:
        out = np.vstack([out, gap, r])
    cv2.imwrite(str(OUT / name), out)


faces = []
for face in ("front", "right", "top"):
    photo = cv2.imread(str(OUT / f"face-{face}.png"))
    faces.append(row(photo, f"solved-{face}", face_stickers(photo, face), f"{face} face"))
sheet(faces, "layover-faces.png")

views = []
for name in ("solved", "half-slice", "scrambled"):
    photo = cv2.imread(str(PHOTOS / f"{name}.jpg"))
    mask = np.frombuffer((OUT / f"{name}.stickers").read_bytes(), np.uint8).reshape(photo.shape[:2])
    views.append(row(photo, name, mask, name))
sheet(views, "layover-views.png")
