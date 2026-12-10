"""Lay the app's 3D stickers (orthographic, face-on) over face-on views of the real LanLan puzzle.

    npx vitest run -c tools/andromeda/vitest.config.ts export_mesh
    python -I tools/andromeda/layover.py

Views: the faces of two product photos, rectified from their outline corners, and one straight-on
video frame that played no part in fitting the cuts. Writes fit-out/andromeda/layover.png
(columns: photo | 3D render | 50/50 blend | photo + 3D sticker outlines) and prints Dice / IoU.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from camera import fit_camera
from common import OUT, PHOTOS
from rectify import rectify

SIZE = 800
SS = 4
BORDER = 22  # the real cube's rounded edge, excluded from the scores
COLOURS = {"U": (242, 245, 245), "D": (31, 210, 255), "F": (79, 169, 17), "B": (214, 87, 21), "R": (44, 20, 208), "L": (19, 106, 255)}
HOLDOUT_CORNERS = np.array([[52.5, 40.0], [700.0, 38.0], [695.5, 644.5], [70.5, 655.0]], np.float32)


def render(stickers: list[dict]) -> np.ndarray:
    """Orthographic view of the F face: sticker index + 1 per pixel (0 = black plastic)."""
    big = np.zeros((SIZE * SS, SIZE * SS), np.int32)
    for k, s in enumerate(stickers):
        v = np.array(s["verts"])
        uv = np.stack([(v[:, 0] + 1) / 2, (1 - v[:, 1]) / 2], 1) * SIZE * SS
        for t in s["tris"]:
            cv2.fillConvexPoly(big, np.round(uv[t] * 16).astype(np.int32), int(k + 1), cv2.LINE_8, 4)
    return big[SS // 2 :: SS, SS // 2 :: SS]


def photo_mask(tile: np.ndarray) -> np.ndarray:
    return cv2.cvtColor(tile, cv2.COLOR_BGR2HSV)[:, :, 2] > 100


def align(mask: np.ndarray, model: np.ndarray, valid: np.ndarray, start=(1.0, 0, 0)) -> tuple[float, int, int]:
    """Small scale + shift of the model that best matches the photo (the photo's corners are approximate)."""

    def score(s: float, dx: int, dy: int) -> float:
        return float(np.mean((warp(model.astype(np.uint8), s, dx, dy) > 0)[valid] == mask[valid]))

    best = (score(*start), *start)
    for ds, step in ((0.01, 6), (0.005, 3), (0.002, 1)):
        moved = True
        while moved:
            moved = False
            _, s, dx, dy = best
            for c in ((s + ds, dx, dy), (s - ds, dx, dy), (s, dx + step, dy), (s, dx - step, dy), (s, dx, dy + step), (s, dx, dy - step)):
                if not (0.93 < c[0] < 1.07 and abs(c[1]) < 40 and abs(c[2]) < 40):
                    continue
                v = score(*c)
                if v > best[0]:
                    best, moved = (v, *c), True
    return best[1], best[2], best[3]


def warp(img: np.ndarray, s: float, dx: int, dy: int) -> np.ndarray:
    m = np.float32([[s, 0, (1 - s) * SIZE / 2 + dx], [0, s, (1 - s) * SIZE / 2 + dy]])
    return cv2.warpAffine(img, m, (SIZE, SIZE), flags=cv2.INTER_NEAREST)


def dice(a: np.ndarray, b: np.ndarray) -> float:
    return float(2 * np.logical_and(a, b).sum() / max(1, a.sum() + b.sum()))


def sticker_ious(mask: np.ndarray, labels: np.ndarray, valid: np.ndarray) -> np.ndarray:
    """IoU of every model sticker with the photo sticker (connected region) it mostly covers."""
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


def views() -> list[tuple[str, np.ndarray, np.ndarray]]:
    out = []
    for photo in ("zc_02", "zc_03"):
        img = cv2.imread(str(PHOTOS / "ziicube" / f"{photo}.jpg"))
        cam, _ = fit_camera(img)
        for face in ("pz", "px", "py"):
            tile = rectify(img, cam, face, SIZE)
            out.append((f"{photo} {face}", tile, np.ones((SIZE, SIZE), bool)))
    img = cv2.imread(str(PHOTOS / "holdout" / "faceon_notation_F.jpg"))
    dst = np.array([[0, 0], [SIZE, 0], [SIZE, SIZE], [0, SIZE]], np.float32)
    tile = cv2.warpPerspective(img, cv2.getPerspectiveTransform(HOLDOUT_CORNERS, dst), (SIZE, SIZE), flags=cv2.INTER_CUBIC)
    hsv = cv2.cvtColor(tile, cv2.COLOR_BGR2HSV)
    text = ((hsv[:, :, 1] < 70) & (hsv[:, :, 2] > 180)).astype(np.uint8)
    out.append(("hold-out frame", tile, cv2.dilate(text, np.ones((25, 25), np.uint8)) == 0))
    return out


if __name__ == "__main__":
    stickers = json.loads((OUT / "stickers.json").read_text())
    front = [s for s in stickers if s["face"] == "F"]
    print("stickers on the F face:", len(front))
    labels = render(front)
    mirrored = labels[:, ::-1]
    inner = np.zeros((SIZE, SIZE), bool)
    inner[BORDER:-BORDER, BORDER:-BORDER] = True
    rows, all_scores = [], []
    for name, tile, ok in views():
        valid = inner & ok
        mask = photo_mask(tile)
        s, dx, dy = align(mask, labels > 0, valid)
        placed = warp(labels.astype(np.uint16), s, dx, dy).astype(np.int32)
        ms, mdx, mdy = align(mask, mirrored > 0, valid)
        wrong = warp(mirrored.astype(np.uint16), ms, mdx, mdy) > 0
        ious = sticker_ious(mask, placed, valid)
        d_st = dice(placed[valid] > 0, mask[valid])
        d_gap = dice(placed[valid] == 0, ~mask[valid])
        d_wrong = dice(wrong[valid] == 0, ~mask[valid])
        all_scores.append((d_st, d_gap, np.median(ious)))
        print(f"{name:15s} scale {s:.3f} shift ({dx:+d},{dy:+d})  sticker Dice {d_st:.3f}  groove Dice {d_gap:.3f} (mirrored {d_wrong:.3f})  per-sticker IoU median {np.median(ious):.3f}, 10th pct {np.percentile(ious, 10):.3f}")

        rendered = np.full((SIZE, SIZE, 3), 22, np.uint8)
        rendered[placed > 0] = COLOURS["F"]
        blend = cv2.addWeighted(tile, 0.5, rendered, 0.5, 0)
        lines = tile.copy()
        for k in np.unique(placed[placed > 0]):
            cs, _ = cv2.findContours((placed == k).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
            cv2.drawContours(lines, cs, -1, (255, 255, 0) , 1, cv2.LINE_AA)
        row = [tile, rendered, blend, lines]
        for c, img in zip(("photo", "3D render", "blend", "photo + 3D outlines"), row):
            cv2.putText(img, f"{name}: {c}", (14, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 0, 255), 2, cv2.LINE_AA)
        gap = np.full((SIZE, 10, 3), 255, np.uint8)
        rows.append(np.hstack([row[0], gap, row[1], gap, row[2], gap, row[3]]))
        cv2.imwrite(str(OUT / f"layover_{name.replace(' ', '_')}.png"), rows[-1])
    cv2.imwrite(str(OUT / "layover.png"), np.vstack(rows))
    a = np.array(all_scores)
    print(f"mean over {len(rows)} views: sticker Dice {a[:, 0].mean():.3f}, groove Dice {a[:, 1].mean():.3f}, per-sticker IoU {a[:, 2].mean():.3f}")
