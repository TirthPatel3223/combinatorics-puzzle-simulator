"""Lay the app's CSG 3D stickers (orthographic, face-on) over real LanLan Butterflower Cube photos.

    npx vitest run -c tools/butterflower/vitest.config.ts export_mesh
    python -u tools/butterflower/layover.py

Writes fit-out/butterflower/layover.png
(columns: photo | 3D render | 50/50 blend | photo + 3D outlines) and prints Dice / IoU scores.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
SCRATCH = Path(r"C:\Users\tirth\.gemini\antigravity-cli\brain\39c20ee7-2873-4d42-b918-72584f2382f9\scratch")
OUT = ROOT / "fit-out" / "butterflower"

SIZE = 800
SS = 4
BORDER = 16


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
    """1 where pixel is a sticker (or logo on sticker), 0 where black plastic."""
    hsv = cv2.cvtColor(tile, cv2.COLOR_BGR2HSV)
    m = (hsv[:, :, 2] > 115) | ((hsv[:, :, 2] > 75) & (hsv[:, :, 1] > 100))
    # Fill tiny holes inside stickers (such as black outline inside the LanLan WTS logo)
    m_u8 = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    # Only fill internal holes (< 200 px) inside a sticker, don't bridge gaps between stickers:
    num, lbl, stats, _ = cv2.connectedComponentsWithStats(1 - m_u8)
    for idx in range(1, num):
        if stats[idx, cv2.CC_STAT_AREA] < 350:
            m[lbl == idx] = True
    return m


def warp(img: np.ndarray, s: float, dx: int, dy: int) -> np.ndarray:
    m = np.float32([[s, 0, (1 - s) * SIZE / 2 + dx], [0, s, (1 - s) * SIZE / 2 + dy]])
    return cv2.warpAffine(img, m, (SIZE, SIZE), flags=cv2.INTER_NEAREST)


def align(mask: np.ndarray, model: np.ndarray, valid: np.ndarray, start=(1.0, 0, 0)) -> tuple[float, int, int]:
    def score(s: float, dx: int, dy: int) -> float:
        return float(np.mean((warp(model.astype(np.uint8), s, dx, dy) > 0)[valid] == mask[valid]))

    best = (score(*start), *start)
    for ds, step in ((0.01, 6), (0.004, 2), (0.002, 1)):
        moved = True
        while moved:
            moved = False
            _, s, dx, dy = best
            for c in ((s + ds, dx, dy), (s - ds, dx, dy), (s, dx + step, dy), (s, dx - step, dy), (s, dx, dy + step), (s, dx, dy - step)):
                if not (0.85 < c[0] < 1.15 and abs(c[1]) < 40 and abs(c[2]) < 40):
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


def load_tile(path: Path, m_crop: int = 40) -> np.ndarray:
    im = cv2.imread(str(path))
    # Crop [m_crop : S - m_crop] and resize to SIZE x SIZE so [-1, 1]^2 fills [0, SIZE]^2
    if m_crop > 0:
        im = im[m_crop : im.shape[0] - m_crop, m_crop : im.shape[1] - m_crop]
    return cv2.resize(im, (SIZE, SIZE), interpolation=cv2.INTER_CUBIC)


if __name__ == "__main__":
    stickers = json.loads((OUT / "stickers.json").read_text())
    front = [s for s in stickers if s["face"] == "F"]
    print("stickers on +Z (F) face:", len(front))
    assert len(front) == 20
    labels = render_face(front)
    # Check connected components of 3D rendered stickers
    n_cc, _ = cv2.connectedComponents((labels > 0).astype(np.uint8), connectivity=4)
    print("3D connected sticker components:", n_cc - 1)
    assert n_cc - 1 == 20

    inner = np.zeros((SIZE, SIZE), bool)
    inner[BORDER:-BORDER, BORDER:-BORDER] = True

    tiles = [
        ("pc_4_yellow", load_tile(SCRATCH / "exact_pc4.png", 40)),
        ("pc_1_yellow", load_tile(SCRATCH / "exact_pc1.png", 40)),
    ]

    rows, scores = [], []
    for name, tile in tiles:
        mask = photo_mask(tile)
        s, dx, dy = align(mask, labels > 0, inner)
        placed = warp(labels.astype(np.uint16), s, dx, dy).astype(np.int32)
        ious = sticker_ious(mask, placed, inner)
        d_st = dice(placed[inner] > 0, mask[inner])
        d_gap = dice(placed[inner] == 0, ~mask[inner])
        scores.append((d_st, d_gap, float(np.median(ious))))
        print(
            f"{name:15s} scale={s:.3f} shift=({dx:+d},{dy:+d})  "
            f"sticker Dice={d_st:.3f}  groove Dice={d_gap:.3f}  "
            f"per-sticker IoU median={np.median(ious):.3f}, min={np.min(ious):.3f}"
        )

        # Render 3D ortho with photo's median sticker color
        st_col = np.median(tile[mask], axis=0).astype(np.uint8)
        render = np.full((SIZE, SIZE, 3), 24, np.uint8)
        render[placed > 0] = st_col
        blend = cv2.addWeighted(tile, 0.5, render, 0.5, 0.0)
        outline = tile.copy()
        edges = cv2.Canny((placed > 0).astype(np.uint8) * 255, 50, 150)
        edges = cv2.dilate(edges, np.ones((2, 2), np.uint8))
        outline[edges > 0] = (0, 255, 0)
        row = np.hstack([tile, render, blend, outline])
        rows.append(row)

    sheet = np.vstack(rows)
    cv2.imwrite(str(OUT / "layover.png"), sheet)
    print(f"Saved {OUT / 'layover.png'}  mean sticker Dice={np.mean([s[0] for s in scores]):.3f}, groove Dice={np.mean([s[1] for s in scores]):.3f}")
