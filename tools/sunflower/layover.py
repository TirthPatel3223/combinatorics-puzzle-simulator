"""Lay the app's CSG 3D stickers (orthographic, face-on) over real LanLan Sunflower Cube photos.

    npx vitest run -c tools/sunflower/vitest.config.ts export_mesh
    python -u -I tools/sunflower/layover.py

Writes fit-out/sunflower/layover.png and layover_zii2_white.png / layover_zii0_yellow.png
(columns: photo | 3D render | 50/50 blend | photo + 3D outlines) and prints Dice / IoU scores.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
PHOTOS = ROOT / "dev-assets" / "sunflower" / "photos"
OUT = ROOT / "fit-out" / "sunflower"

SIZE = 600
SS = 4
BORDER = 16


def render_face(stickers: list[dict], target_face: str = "F") -> tuple[np.ndarray, list[str]]:
    """Orthographic raster of `target_face` stickers: sticker index + 1 per pixel (0 = black plastic)."""
    face_stickers = [s for s in stickers if s["face"] == target_face]
    big = np.zeros((SIZE * SS, SIZE * SS), np.int32)
    shapes: list[str] = []
    for k, s in enumerate(face_stickers):
        v = np.array(s["verts"])
        if target_face == "F":
            uv = np.stack([(v[:, 0] + 1) / 2, (1 - v[:, 1]) / 2], 1) * SIZE * SS
        elif target_face == "U":
            uv = np.stack([(v[:, 0] + 1) / 2, (v[:, 2] + 1) / 2], 1) * SIZE * SS
        else:
            uv = np.stack([(v[:, 0] + 1) / 2, (1 - v[:, 2]) / 2], 1) * SIZE * SS
        shapes.append(s["shape"])
        for t in s["tris"]:
            cv2.fillConvexPoly(big, np.round(uv[t] * 16).astype(np.int32), int(k + 1), cv2.LINE_8, 4)
    return big[SS // 2 :: SS, SS // 2 :: SS], shapes


def refine_corners_d4(img: np.ndarray, init_pts: np.ndarray, mask_fn, valid_fn) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Refine the 4 face corner coordinates by maximizing D4-fold sticker symmetry."""
    pts = init_pts.copy().astype(np.float64)
    dst = np.float32([[0, 0], [SIZE, 0], [SIZE, SIZE], [0, SIZE]])

    def score(p: np.ndarray) -> float:
        w = cv2.warpPerspective(img, cv2.getPerspectiveTransform(np.float32(p), dst), (SIZE, SIZE))
        m = mask_fn(w)
        val = valid_fn(w)
        s = 0.0
        for fn in (lambda x: np.rot90(x, 1), lambda x: np.rot90(x, 2), np.fliplr, np.flipud, lambda x: x.T):
            v = val & fn(val)
            s += np.logical_and(m & v, fn(m) & v).sum() / max(1, np.logical_or(m & v, fn(m) & v).sum())
        return s / 5.0

    best = score(pts)
    for step in (10, 5, 2, 1):
        changed = True
        while changed:
            changed = False
            for i in range(4):
                for dx, dy in ((step, 0), (-step, 0), (0, step), (0, -step)):
                    cand = pts.copy()
                    cand[i] += [dx, dy]
                    sc = score(cand)
                    if sc > best + 1e-4:
                        best, pts, changed = sc, cand, True
    warped = cv2.warpPerspective(img, cv2.getPerspectiveTransform(np.float32(pts), dst), (SIZE, SIZE))
    return warped, mask_fn(warped), valid_fn(warped)


def warp_affine(img: np.ndarray, s: float, dx: int, dy: int) -> np.ndarray:
    m = np.float32([[s, 0, (1 - s) * SIZE / 2 + dx], [0, s, (1 - s) * SIZE / 2 + dy]])
    return cv2.warpAffine(img, m, (SIZE, SIZE), flags=cv2.INTER_NEAREST)


def align(mask: np.ndarray, model: np.ndarray, valid: np.ndarray) -> tuple[float, int, int]:
    def score(s: float, dx: int, dy: int) -> float:
        return float(np.mean((warp_affine(model.astype(np.uint8), s, dx, dy) > 0)[valid] == mask[valid]))

    best = (score(1.0, 0, 0), 1.0, 0, 0)
    for ds, step in ((0.008, 4), (0.004, 2), (0.002, 1)):
        moved = True
        while moved:
            moved = False
            _, s, dx, dy = best
            for c in (
                (s + ds, dx, dy), (s - ds, dx, dy),
                (s, dx + step, dy), (s, dx - step, dy),
                (s, dx, dy + step), (s, dx, dy - step),
            ):
                if not (0.94 < c[0] < 1.06 and abs(c[1]) < 30 and abs(c[2]) < 30):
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
        if a.sum() < 20:
            out.append(float("nan"))
            continue
        hit = comp[a]
        hit = hit[hit > 0]
        if not hit.size:
            out.append(0.0)
            continue
        b = (comp == np.bincount(hit).argmax()) & valid
        out.append(float((a & b).sum() / (a | b).sum()))
    return np.array(out)


def make_strip(tile: np.ndarray, labels: np.ndarray, color_bgr: tuple[int, int, int]) -> np.ndarray:
    render = np.full((SIZE, SIZE, 3), 24, np.uint8)
    render[labels > 0] = color_bgr
    edge = (labels > 0).astype(np.uint8)
    ctrs, _ = cv2.findContours(edge, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    blend = cv2.addWeighted(tile, 0.5, render, 0.5, 0)
    outlined = tile.copy()
    cv2.drawContours(outlined, ctrs, -1, (0, 255, 255), 2)
    return np.hstack([tile, render, blend, outlined])


def main() -> None:
    stickers = json.loads((OUT / "stickers.json").read_text())
    labels_raw, shapes = render_face(stickers, "F")
    n_comp = len(np.unique(labels_raw[labels_raw > 0]))
    print(f"3D model face stickers: {n_comp} (expected 17)")

    inner = np.zeros((SIZE, SIZE), bool)
    inner[BORDER:-BORDER, BORDER:-BORDER] = True

    # 1) abnormalcube blog_structure.jpg (dead face-on Yellow face)
    bs = cv2.imread(str(PHOTOS / "blog_structure.jpg"))
    def mask_blog(w: np.ndarray) -> np.ndarray:
        b, g, r = w[:, :, 0].astype(int), w[:, :, 1].astype(int), w[:, :, 2].astype(int)
        is_red = (r > 130) & (g < 80) & (b < 80)
        return (r > 140) & (g > 130) & (b < 110) & (~is_red)
    def val_blog(w: np.ndarray) -> np.ndarray:
        b, g, r = w[:, :, 0].astype(int), w[:, :, 1].astype(int), w[:, :, 2].astype(int)
        is_red = (r > 130) & (g < 80) & (b < 80)
        v = inner.copy()
        v[is_red] = False
        v[210:390, 210:390] = False  # yellow star annotation in blog photo
        return v
    tile_b, mask_b, valid_b = refine_corners_d4(bs, np.array([[82., 76.], [314., 74.], [319., 311.], [82., 311.]]), mask_blog, val_blog)

    # 2) ziicube_orig_2.jpg (White face)
    z2 = cv2.imread(str(PHOTOS / "ziicube_orig_2.jpg"))
    def mask_w2(w: np.ndarray) -> np.ndarray:
        hsv = cv2.cvtColor(w, cv2.COLOR_BGR2HSV)
        return (hsv[:, :, 2] > 165) & (hsv[:, :, 1] < 55)
    def val_w2(_w: np.ndarray) -> np.ndarray:
        v = inner.copy()
        v[540:, 400:] = False
        return v
    tile_w2, mask_w2_res, valid_w2 = refine_corners_d4(z2, np.array([[70., 250.], [564., 315.], [550., 822.], [72., 708.]]), mask_w2, val_w2)

    # 3) ziicube_orig_0.jpg (Yellow face)
    z0 = cv2.imread(str(PHOTOS / "ziicube_orig_0.jpg"))
    def mask_y0(w: np.ndarray) -> np.ndarray:
        hsv = cv2.cvtColor(w, cv2.COLOR_BGR2HSV)
        return (hsv[:, :, 0] >= 16) & (hsv[:, :, 0] <= 42) & (hsv[:, :, 1] > 90) & (hsv[:, :, 2] > 120)
    def val_y0(_w: np.ndarray) -> np.ndarray:
        v = inner.copy()
        v[210:390, 210:390] = False
        v[530:, :200] = False
        return v
    tile_y0, mask_y0_res, valid_y0 = refine_corners_d4(z0, np.array([[308., 344.], [814., 240.], [788., 742.], [332., 868.]]), mask_y0, val_y0)

    OUT.mkdir(parents=True, exist_ok=True)
    cases = [
        ("blog_structure", tile_b, mask_b, valid_b, (0, 215, 255), "layover.png"),
        ("ziicube_orig_2_white", tile_w2, mask_w2_res, valid_w2, (240, 244, 244), "layover_zii2_white.png"),
        ("ziicube_orig_0_yellow", tile_y0, mask_y0_res, valid_y0, (0, 215, 255), "layover_zii0_yellow.png"),
    ]

    dices = []
    for name, tile, mask, valid, bgr, out_name in cases:
        s, dx, dy = align(mask, labels_raw, valid)
        aligned = warp_affine(labels_raw.astype(np.uint16), s, dx, dy).astype(np.int32)
        pred = aligned > 0
        d = dice(pred[valid], mask[valid])
        ious = sticker_ious(mask, aligned, valid)
        dices.append(d)
        by_family: dict[str, list[float]] = {}
        for fam, iou in zip(shapes, ious):
            if not np.isnan(iou):
                by_family.setdefault(fam, []).append(float(iou))
        fam_str = " ".join(f"{k}={np.mean(v):.3f}" for k, v in sorted(by_family.items()))
        print(f"{name:22s}: scale={s:.4f} shift=({dx:+d},{dy:+d})  Dice={d:.4f}  IoU_mean={np.nanmean(ious):.4f}  [{fam_str}]")
        cv2.imwrite(str(OUT / out_name), make_strip(tile, aligned, bgr))

    print(f"Mean 3-photo CSG layover Dice = {np.mean(dices):.4f}")


if __name__ == "__main__":
    main()
