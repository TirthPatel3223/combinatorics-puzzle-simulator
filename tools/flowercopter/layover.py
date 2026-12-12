"""Lay the app's real 3D CSG sticker meshes over photos of the real LanLan Flower Copter.

    npx vitest run -c tools/flowercopter/vitest.config.ts export_mesh
    python -u tools/flowercopter/layover.py

Reads dev-assets/flower-copter/photos/ (gitignored reference photos) and writes to
fit-out/flowercopter/layover.png:
  [Real Rectified Photo | 3D Ortho Render | 50/50 Alpha Layover | Photo + Crisp 3D Sticker Outlines]
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import cv2
import numpy as np
from scipy.optimize import minimize

ROOT = Path(__file__).resolve().parents[2]
PHOTOS = ROOT / "dev-assets" / "flower-copter" / "photos"
OUT = ROOT / "fit-out" / "flowercopter"

SIZE = 600
SS = 4
BORDER = 12


def render_face(stickers: list[dict]) -> np.ndarray:
    """Orthographic raster of F (+Z) face stickers: sticker index + 1 per pixel (0 = plastic)."""
    big = np.zeros((SIZE * SS, SIZE * SS), np.int32)
    for k, s in enumerate(stickers):
        v = np.array(s["verts"])
        uv = np.stack([(v[:, 0] + 1) / 2, (1 - v[:, 1]) / 2], 1) * SIZE * SS
        for t in s["tris"]:
            cv2.fillConvexPoly(big, np.round(uv[t] * 16).astype(np.int32), int(k + 1), cv2.LINE_8, 4)
    return big[SS // 2 :: SS, SS // 2 :: SS]


def fill_logo_holes(mask_u8: np.ndarray, max_area: int = 2800) -> np.ndarray:
    num, lbl, stats, _ = cv2.connectedComponentsWithStats((1 - mask_u8).astype(np.uint8), connectivity=4)
    out = mask_u8.copy()
    for idx in range(1, num):
        if stats[idx, cv2.CC_STAT_AREA] < max_area:
            out[lbl == idx] = 1
    return out


def load_rectified_faces() -> list[tuple[str, np.ndarray, np.ndarray]]:
    SQUARE = np.float32([[0, 0], [SIZE, 0], [SIZE, SIZE], [0, SIZE]])
    specs = []

    im1 = cv2.imread(str(PHOTOS / "pc_1.jpg"))
    h1, w1 = im1.shape[:2]
    roi1 = im1[int(h1 * 0.30) : int(h1 * 0.72), int(w1 * 0.28) : int(w1 * 0.72)]
    hsv1 = cv2.cvtColor(roi1, cv2.COLOR_BGR2HSV)
    m1 = ((hsv1[:, :, 0] >= 15) & (hsv1[:, :, 0] <= 42) & (hsv1[:, :, 1] > 80) & (hsv1[:, :, 2] > 80)).astype(np.uint8)
    specs.append(("pc1_yellow", roi1, m1, np.float32([[117.2, 572.0], [1269.3, 571.6], [1192.7, 1522.8], [166.1, 1536.6]])))

    im2 = cv2.imread(str(PHOTOS / "cubezz_3.jpg"))
    hsv2 = cv2.cvtColor(im2, cv2.COLOR_BGR2HSV)
    m2 = ((hsv2[:, :, 0] >= 15) & (hsv2[:, :, 0] <= 42) & (hsv2[:, :, 1] > 70) & (hsv2[:, :, 2] > 90)).astype(np.uint8)
    specs.append(("cubezz3_yellow", im2, m2, np.float32([[7, 68], [301, 80], [295, 422], [16, 388]])))

    im3 = cv2.imread(str(PHOTOS / "cubezz_5.jpg"))
    hsv3 = cv2.cvtColor(im3, cv2.COLOR_BGR2HSV)
    m3_raw = ((hsv3[:, :, 1] < 60) & (hsv3[:, :, 2] > 170)).astype(np.uint8)
    _, lbl = cv2.connectedComponents(m3_raw, connectivity=4)
    border_lbl = set(lbl[0, :]) | set(lbl[-1, :]) | set(lbl[:, 0]) | set(lbl[:, -1])
    m3 = np.where(np.isin(lbl, list(border_lbl)), 0, m3_raw).astype(np.uint8)
    specs.append(("cubezz5_white", im3, m3, np.float32([[7, 69], [307, 81], [302, 427], [14, 391]])))

    im4 = cv2.imread(str(PHOTOS / "cubezz_7.jpg"))
    hsv4 = cv2.cvtColor(im4, cv2.COLOR_BGR2HSV)
    m4 = ((hsv4[:, :, 0] >= 15) & (hsv4[:, :, 0] <= 42) & (hsv4[:, :, 1] > 70) & (hsv4[:, :, 2] > 90)).astype(np.uint8)
    specs.append(("cubezz7_yellow", im4, m4, np.float32([[176, 100], [442, 61], [405, 333], [189, 439]])))

    im5 = cv2.imread(str(PHOTOS / "cubezz_9.jpg"))
    hsv5 = cv2.cvtColor(im5, cv2.COLOR_BGR2HSV)
    m5 = ((hsv5[:, :, 0] <= 18) & (hsv5[:, :, 1] > 80) & (hsv5[:, :, 2] > 90)).astype(np.uint8)
    specs.append(("cubezz9_orange", im5, m5, np.float32([[173, 102], [442, 57], [406, 334], [184, 442]])))

    out = []
    target_margin = 16.5  # ~1.56 mm on 57 mm edge at 600 px
    for name, img, raw_m, init_c in specs:
        def loss_c(p: np.ndarray) -> float:
            c = init_c + p.reshape(4, 2)
            if np.abs(p).max() > 18:
                return 1e6
            H = cv2.getPerspectiveTransform(np.float32(c), SQUARE)
            m = cv2.warpPerspective(raw_m.astype(np.float32), H, (SIZE, SIZE), flags=cv2.INTER_LINEAR)
            by, bx = np.where(m > 0.5)
            if len(bx) < 1000:
                return 1e6
            sym = np.mean((m - np.rot90(m)) ** 2) + np.mean((m - np.fliplr(m)) ** 2) + np.mean((m - np.flipud(m)) ** 2)
            m_pen = (
                (bx.min() - target_margin) ** 2
                + ((SIZE - 1 - bx.max()) - target_margin) ** 2
                + (by.min() - target_margin) ** 2
                + ((SIZE - 1 - by.max()) - target_margin) ** 2
            ) * 1.5e-4
            return float(sym + m_pen)

        res = minimize(loss_c, np.zeros(8), method="Powell", options={"maxiter": 250})
        H = cv2.getPerspectiveTransform(np.float32(init_c + res.x.reshape(4, 2)), SQUARE)
        tile = cv2.warpPerspective(img, H, (SIZE, SIZE), flags=cv2.INTER_CUBIC)
        mask = (cv2.warpPerspective(raw_m.astype(np.float32), H, (SIZE, SIZE), flags=cv2.INTER_LINEAR) > 0.5).astype(np.uint8)
        mask = fill_logo_holes(mask) > 0
        out.append((name, tile, mask))
    return out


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


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--stickers", default="stickers.json")
    ap.add_argument("--no-images", action="store_true")
    args = ap.parse_args()

    st_path = Path(args.stickers)
    if not st_path.is_absolute():
        st_path = OUT / st_path
    stickers = json.loads(st_path.read_text())
    front = [s for s in stickers if s["face"] == "F"]
    print(f"3D stickers on +Z (F) face: {len(front)}")
    assert len(front) == 20
    labels = render_face(front)
    n_cc, _ = cv2.connectedComponents((labels > 0).astype(np.uint8), connectivity=4)
    print(f"3D connected sticker components: {n_cc - 1}")
    assert n_cc - 1 == 20

    inner = np.zeros((SIZE, SIZE), bool)
    inner[BORDER:-BORDER, BORDER:-BORDER] = True

    faces = load_rectified_faces()
    rows, scores = [], []
    for name, tile, mask in faces:
        # Small similarity scale/shift check (max +-2% scale, +-12px shift)
        best = (dice(labels[inner] > 0, mask[inner]), 1.0, 0, 0)
        for s in (0.985, 0.992, 1.0, 1.008, 1.015):
            for dx in range(-8, 9, 4):
                for dy in range(-8, 9, 4):
                    m = np.float32([[s, 0, (1 - s) * SIZE / 2 + dx], [0, s, (1 - s) * SIZE / 2 + dy]])
                    w = cv2.warpAffine((labels > 0).astype(np.uint8), m, (SIZE, SIZE), flags=cv2.INTER_NEAREST) > 0
                    d = dice(w[inner], mask[inner])
                    if d > best[0]:
                        best = (d, s, dx, dy)
        _, s, dx, dy = best
        m = np.float32([[s, 0, (1 - s) * SIZE / 2 + dx], [0, s, (1 - s) * SIZE / 2 + dy]])
        placed = cv2.warpAffine(labels.astype(np.uint16), m, (SIZE, SIZE), flags=cv2.INTER_NEAREST).astype(np.int32)

        d_st = dice(placed[inner] > 0, mask[inner])
        d_gap = dice(placed[inner] == 0, ~mask[inner])
        ious = sticker_ious(mask, placed, inner)
        scores.append((d_st, d_gap, float(np.median(ious))))
        print(
            f"{name:16s} scale={s:.3f} shift=({dx:+d},{dy:+d})  "
            f"sticker Dice={d_st:.3f}  groove Dice={d_gap:.3f}  "
            f"per-sticker IoU median={np.median(ious):.3f}, min={np.min(ious):.3f}"
        )

        if not args.no_images:
            st_col = np.median(tile[mask], axis=0).astype(np.uint8)
            render = np.full((SIZE, SIZE, 3), 24, np.uint8)
            render[placed > 0] = st_col
            blend = cv2.addWeighted(tile, 0.5, render, 0.5, 0.0)
            outline = tile.copy()
            edges = cv2.Canny((placed > 0).astype(np.uint8) * 255, 50, 150)
            edges = cv2.dilate(edges, np.ones((2, 2), np.uint8))
            outline[edges > 0] = (255, 0, 255)
            row = np.hstack([tile, render, blend, outline])
            cv2.putText(row, f"{name}  Dice {d_st:.3f}", (12, 32), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (255, 255, 255), 2)
            rows.append(row)

    print(
        f"MEAN across {len(faces)} photos: sticker Dice={np.mean([x[0] for x in scores]):.3f}, "
        f"groove Dice={np.mean([x[1] for x in scores]):.3f}, median IoU={np.mean([x[2] for x in scores]):.3f}"
    )
    if not args.no_images:
        cv2.imwrite(str(OUT / "layover.png"), np.vstack(rows))
        print(f"Saved {OUT / 'layover.png'}")


if __name__ == "__main__":
    main()
