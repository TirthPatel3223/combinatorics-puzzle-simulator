"""Lay the app's CSG 3D stickers (orthographic, face-on) over real DaYan ShuangFeiYan photos.

    npx vitest run -c tools/shuangfeiyan/vitest.config.ts export_mesh
    python -u -I tools/shuangfeiyan/layover.py

Writes fit-out/shuangfeiyan/layover.png and layover_holdout_03_white.png
(columns: photo | 3D render | 50/50 blend | photo + 3D outlines) and prints Dice / IoU scores.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import OUT, PHOTOS
from rectify import rectify

SIZE = 800
SS = 4
BORDER = 16
# Face +Z (Green = F) in canonical frame: match actual photo colors for crisp visual blend!
HOLDOUT_CORNERS_03 = np.array([[454.5, 182.5], [787.5, 181.0], [788.5, 490.5], [456.5, 492.5]], np.float32)


def render_face(stickers: list[dict]) -> np.ndarray:
    """Orthographic raster of F (+Z) face stickers: sticker index + 1 per pixel (0 = black plastic)."""
    big = np.zeros((SIZE * SS, SIZE * SS), np.int32)
    for k, s in enumerate(stickers):
        v = np.array(s["verts"])
        uv = np.stack([(v[:, 0] + 1) / 2, (1 - v[:, 1]) / 2], 1) * SIZE * SS
        for t in s["tris"]:
            cv2.fillConvexPoly(big, np.round(uv[t] * 16).astype(np.int32), int(k + 1), cv2.LINE_8, 4)
    return big[SS // 2 :: SS, SS // 2 :: SS]


def photo_mask(tile: np.ndarray) -> np.ndarray:
    """1 where pixel is a sticker (any color incl white), 0 where black plastic."""
    hsv = cv2.cvtColor(tile, cv2.COLOR_BGR2HSV)
    return (hsv[:, :, 2] > 102) | ((hsv[:, :, 2] > 68) & (hsv[:, :, 1] > 115))


def warp(img: np.ndarray, s: float, dx: int, dy: int) -> np.ndarray:
    m = np.float32([[s, 0, (1 - s) * SIZE / 2 + dx], [0, s, (1 - s) * SIZE / 2 + dy]])
    return cv2.warpAffine(img, m, (SIZE, SIZE), flags=cv2.INTER_NEAREST)


def align(mask: np.ndarray, model: np.ndarray, valid: np.ndarray, start=(1.0, 0, 0)) -> tuple[float, int, int]:
    def score(s: float, dx: int, dy: int) -> float:
        return float(np.mean((warp(model.astype(np.uint8), s, dx, dy) > 0)[valid] == mask[valid]))

    best = (score(*start), *start)
    for ds, step in ((0.008, 5), (0.004, 2), (0.002, 1)):
        moved = True
        while moved:
            moved = False
            _, s, dx, dy = best
            for c in ((s + ds, dx, dy), (s - ds, dx, dy), (s, dx + step, dy), (s, dx - step, dy), (s, dx, dy + step), (s, dx, dy - step)):
                if not (0.94 < c[0] < 1.06 and abs(c[1]) < 35 and abs(c[2]) < 35):
                    continue
                v = score(*c)
                if v > best[0]:
                    best, moved = (v, *c), True
    return best[1], best[2], best[3]


def dice(a: np.ndarray, b: np.ndarray) -> float:
    return float(2 * np.logical_and(a, b).sum() / max(1, a.sum() + b.sum()))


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


def views(cuts: dict, labels_pos: np.ndarray) -> list[tuple[str, np.ndarray, np.ndarray]]:
    init_m = labels_pos > 0
    inner = np.zeros((SIZE, SIZE), bool)
    inner[BORDER:-BORDER, BORDER:-BORDER] = True
    out = []
    for name, info in cuts["cameras"].items():
        if name not in ("cubein_01", "cubein_06"):
            continue
        img = cv2.imread(str(PHOTOS / info["rel"]))
        cam = np.array(info["cam"])
        for f in ("pz", "px"):
            tile = rectify(img, cam, f, SIZE)
            m = photo_mask(tile)
            k = int(np.argmax([float(np.mean((np.rot90(m, j) == init_m)[inner])) for j in range(4)]))
            out.append((f"{name}_{f}", np.ascontiguousarray(np.rot90(tile, k)), np.ones((SIZE, SIZE), bool)))

    # Held-out straight-on White face from ZiiCube DY-3R-ShuangFeiYan-03.JPG (top-right cube)
    img03 = cv2.imread(str(PHOTOS / "ziicube/DY-3R-ShuangFeiYan-03.JPG"))
    dst = np.array([[0, 0], [SIZE, 0], [SIZE, SIZE], [0, SIZE]], np.float32)
    tile03 = cv2.warpPerspective(img03, cv2.getPerspectiveTransform(HOLDOUT_CORNERS_03, dst), (SIZE, SIZE), flags=cv2.INTER_CUBIC)
    m03 = photo_mask(tile03)
    k03 = int(np.argmax([float(np.mean((np.rot90(m03, j) == init_m)[inner])) for j in range(4)]))
    out.append(("holdout_03_white", np.ascontiguousarray(np.rot90(tile03, k03)), np.ones((SIZE, SIZE), bool)))
    return out


if __name__ == "__main__":
    cuts = json.loads((OUT / "cuts.json").read_text())
    stickers = json.loads((OUT / "stickers.json").read_text())
    front = [s for s in stickers if s["face"] == "F"]
    print("stickers on +Z (F) face:", len(front))
    assert len(front) == 21
    labels = render_face(front)
    mirrored = labels[:, ::-1]
    inner = np.zeros((SIZE, SIZE), bool)
    inner[BORDER:-BORDER, BORDER:-BORDER] = True

    rows, all_scores = [], []
    for name, tile, ok in views(cuts, labels):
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
        all_scores.append((d_st, d_gap, float(np.median(ious))))
        print(
            f"{name:18s} scale={s:.3f} shift=({dx:+d},{dy:+d})  "
            f"sticker Dice={d_st:.3f}  groove Dice={d_gap:.3f} (mirrored={d_wrong:.3f})  "
            f"per-sticker IoU median={np.median(ious):.3f}, 10th pct={np.percentile(ious, 10):.3f}"
        )

        # Render with the tile's dominant sticker median color so blend matches real face color visually!
        st_col = np.median(tile[mask], axis=0).astype(np.uint8)
        rendered = np.full((SIZE, SIZE, 3), 22, np.uint8)
        rendered[placed > 0] = st_col
        blend = cv2.addWeighted(tile, 0.5, rendered, 0.5, 0)
        lines = tile.copy()
        for k in np.unique(placed[placed > 0]):
            cs, _ = cv2.findContours((placed == k).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
            cv2.drawContours(lines, cs, -1, (0, 255, 255), 2, cv2.LINE_AA)
        row = [tile, rendered, blend, lines]
        for c, im in zip(("photo", "3D CSG render", "blend", "photo + CSG outlines"), row):
            cv2.putText(im, f"{name}: {c}", (14, 32), cv2.FONT_HERSHEY_SIMPLEX, 0.78, (255, 0, 255), 2, cv2.LINE_AA)
        gap = np.full((SIZE, 10, 3), 255, np.uint8)
        strip = np.hstack([row[0], gap, row[1], gap, row[2], gap, row[3]])
        rows.append(strip)
        cv2.imwrite(str(OUT / f"layover_{name}.png"), strip)

    cv2.imwrite(str(OUT / "layover.png"), np.vstack(rows))
    a = np.array(all_scores)
    print(f"mean over {len(rows)} views: sticker Dice={a[:, 0].mean():.3f}, groove Dice={a[:, 1].mean():.3f}, per-sticker IoU={a[:, 2].mean():.3f}")
