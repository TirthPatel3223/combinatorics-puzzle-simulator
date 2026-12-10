"""Lay the app's real 3D sticker meshes over photos of the real LanLan Master Clover Cube.

    npx vitest run -c tools/masterclover/vitest.config.ts export_mesh
    python -I tools/masterclover/layover.py

Reads dev-assets/master-clover/photos/ (gitignored reference photos) and writes to
fit-out/masterclover/:
  layover.png        one row per photographed face: photo | 3D render | 50/50 blend | photo + 3D outlines
  layover_cube.png   the outlines drawn back onto the three-face product photo
Two cameras are used: a retail product shot (three faces) and a hand-held video frame.

Control: export a deliberately wrong model and score it the same way, for example
    SMALL_RADIUS=0.67 STICKERS_OUT=wrong.json npx vitest run -c tools/masterclover/vitest.config.ts export_mesh
    python -I tools/masterclover/layover.py --stickers wrong.json --no-images
It must score clearly below the real model, or the layover proves nothing.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
PHOTOS = ROOT / "dev-assets" / "master-clover" / "photos"
OUT = ROOT / "fit-out" / "masterclover"

SIZE = 800
SS = 4
BORDER = 16

# Face corners (top-left, top-right, bottom-right, bottom-left) picked by hand in each photo.
PRODUCT = "nation-01.webp"
VIDEO = "yt-junkcuber-115s.jpg"
FACES = [
    ("product yellow", PRODUCT, [(299, 274), (596, 189), (586, 464), (299, 583)]),
    ("product green", PRODUCT, [(128, 156), (299, 274), (299, 583), (131, 433)]),
    ("product red", PRODUCT, [(128, 156), (402, 81), (596, 189), (299, 274)]),
    ("video blue", VIDEO, [(512.5, 183.75), (737.5, 198.75), (736, 377.5), (481, 364)]),
]
SQUARE = np.float32([[0, 0], [SIZE, 0], [SIZE, SIZE], [0, SIZE]])


def render_face(stickers: list[dict]) -> np.ndarray:
    """Orthographic raster of the F (+Z) face stickers: sticker index + 1 per pixel, 0 = plastic."""
    big = np.zeros((SIZE * SS, SIZE * SS), np.int32)
    for k, s in enumerate(stickers):
        v = np.array(s["verts"])
        uv = np.stack([(v[:, 0] + 1) / 2, (1 - v[:, 1]) / 2], 1) * SIZE * SS
        for t in s["tris"]:
            cv2.fillConvexPoly(big, np.round(uv[t] * 16).astype(np.int32), int(k + 1), cv2.LINE_8, 4)
    return big[SS // 2 :: SS, SS // 2 :: SS]


def rectify(photo: np.ndarray, corners: np.ndarray) -> np.ndarray:
    h = cv2.getPerspectiveTransform(np.float32(corners), SQUARE)
    return cv2.warpPerspective(photo, h, (SIZE, SIZE), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


def photo_mask(tile: np.ndarray) -> np.ndarray:
    """True where a pixel is sticker, False where black plastic (small holes such as logo ink filled)."""
    hsv = cv2.cvtColor(tile, cv2.COLOR_BGR2HSV)
    m = (hsv[:, :, 2] > 105) | ((hsv[:, :, 2] > 75) & (hsv[:, :, 1] > 100))
    num, lbl, stats, _ = cv2.connectedComponentsWithStats((~m).astype(np.uint8), connectivity=4)
    for idx in range(1, num):
        if stats[idx, cv2.CC_STAT_AREA] < 350:
            m[lbl == idx] = True
    return m


def dice(a: np.ndarray, b: np.ndarray) -> float:
    return float(2 * np.logical_and(a, b).sum() / max(1, a.sum() + b.sum()))


def agreement(photo: np.ndarray, corners: np.ndarray, model: np.ndarray, inner: np.ndarray) -> float:
    return float(np.mean(photo_mask(rectify(photo, corners))[inner] == (model[inner] > 0)))


def refine(photo: np.ndarray, corners: np.ndarray, model: np.ndarray, inner: np.ndarray, cap: float) -> np.ndarray:
    """Registration only: nudge the four hand-picked corners (at most `cap` px) to line the face up."""
    start = np.array(corners, np.float64)
    best = start.copy()
    score = agreement(photo, best, model, inner)
    for step in (4.0, 2.0, 1.0, 0.5):
        moved = True
        while moved:
            moved = False
            for i in range(4):
                for d in ((step, 0), (-step, 0), (0, step), (0, -step)):
                    cand = best.copy()
                    cand[i] += d
                    if np.abs(cand - start).max() > cap:
                        continue
                    v = agreement(photo, cand, model, inner)
                    if v > score + 1e-5:
                        best, score, moved = cand, v, True
    return best


def sticker_ious(mask: np.ndarray, labels: np.ndarray, valid: np.ndarray) -> np.ndarray:
    opened = cv2.erode(mask.astype(np.uint8), np.ones((3, 3), np.uint8))
    _, comp = cv2.connectedComponents(opened, connectivity=4)
    comp = cv2.dilate(comp.astype(np.uint16), np.ones((3, 3), np.uint8)).astype(np.int32)
    comp[~mask] = 0
    out = []
    for k in np.unique(labels[labels > 0]):
        a = (labels == k) & valid
        hit = comp[a]
        hit = hit[hit > 0]
        if not hit.size:
            out.append(0.0)
            continue
        b = (comp == np.bincount(hit).argmax()) & valid
        out.append(float((a & b).sum() / (a | b).sum()))
    return np.array(out)


def outlines(labels: np.ndarray) -> np.ndarray:
    edges = cv2.Canny((labels > 0).astype(np.uint8) * 255, 50, 150)
    return cv2.dilate(edges, np.ones((2, 2), np.uint8)) > 0


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--stickers", default="stickers.json", help="sticker export in fit-out/masterclover")
    ap.add_argument("--cap", type=float, default=30.0, help="largest corner nudge in photo pixels")
    ap.add_argument("--no-images", action="store_true", help="scores only (used for control runs)")
    args = ap.parse_args()
    stickers = json.loads((OUT / args.stickers).read_text())
    front = [s for s in stickers if s["face"] == "F"]
    labels = render_face(front)
    islands = cv2.connectedComponents((labels > 0).astype(np.uint8), connectivity=4)[0] - 1
    print(f"3D sticker meshes on one face: {len(front)}, separate sticker islands: {islands}")
    assert islands == 20 or args.no_images

    inner = np.zeros((SIZE, SIZE), bool)
    inner[BORDER:-BORDER, BORDER:-BORDER] = True

    rows, scores = [], []
    overlay = cv2.imread(str(PHOTOS / PRODUCT))
    for name, file, corners in FACES:
        photo = cv2.imread(str(PHOTOS / file))
        raw = photo_mask(rectify(photo, np.array(corners)))
        d_raw = dice(labels[inner] > 0, raw[inner])
        fitted = refine(photo, np.array(corners), labels, inner, args.cap)
        tile = rectify(photo, fitted)
        mask = photo_mask(tile)
        d_st = dice(labels[inner] > 0, mask[inner])
        d_gap = dice(labels[inner] == 0, ~mask[inner])
        ious = sticker_ious(mask, labels, inner)
        shift = np.abs(fitted - np.array(corners)).max()
        scores.append((d_st, d_gap))
        print(
            f"{name:15s} sticker Dice={d_st:.3f} (hand corners {d_raw:.3f}, moved <= {shift:.1f} px)  "
            f"groove Dice={d_gap:.3f}  per-sticker IoU median={np.median(ious):.3f} min={ious.min():.3f}"
        )

        colour = np.median(tile[mask], axis=0).astype(np.uint8)
        render = np.full((SIZE, SIZE, 3), 24, np.uint8)
        render[labels > 0] = colour
        blend = cv2.addWeighted(tile, 0.5, render, 0.5, 0.0)
        marked = tile.copy()
        marked[outlines(labels)] = (255, 0, 255)
        row = np.hstack([tile, render, blend, marked])
        cv2.putText(row, f"{name}  Dice {d_st:.3f}", (12, 34), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (255, 255, 255), 2)
        rows.append(row)

        if file == PRODUCT:
            back = cv2.getPerspectiveTransform(SQUARE, np.float32(fitted))
            warped = cv2.warpPerspective(
                outlines(labels).astype(np.uint8) * 255, back, (overlay.shape[1], overlay.shape[0])
            )
            overlay[warped > 60] = (255, 0, 255)

    print(f"mean sticker Dice={np.mean([s[0] for s in scores]):.3f}, groove Dice={np.mean([s[1] for s in scores]):.3f}")
    if args.no_images:
        return
    cv2.imwrite(str(OUT / "layover.png"), np.vstack(rows))
    cv2.imwrite(str(OUT / "layover_cube.png"), cv2.resize(overlay, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC))
    print(f"saved {OUT / 'layover.png'} and layover_cube.png")


if __name__ == "__main__":
    main()
