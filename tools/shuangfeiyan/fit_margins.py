"""Fit sticker margins (cut, edge, corner radius in mm) against rectified faces of ShuangFeiYan photos.

usage: python -I tools/shuangfeiyan/fit_margins.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import EDGE_MM, OUT, PHOTOS, hex_axes, pent_axes
from rectify import FACES, SIZE, rectify

MM = SIZE / EDGE_MM
BORDER = 16


def cut_distance(cP: float, rP: float, cH: float, rH: float) -> np.ndarray:
    """Distance (pixels) from every pixel on the +Z face to the nearest cut circle (P + H)."""
    u = (np.arange(SIZE) + 0.5) / SIZE * 2 - 1
    x, y = np.meshgrid(u, -u)
    best = np.full((SIZE, SIZE), np.inf)
    for axes, C, R in ((pent_axes(), cP, rP), (hex_axes(), cH, rH)):
        for a in axes:
            h = 1.0 - C * a[2]
            r2 = R * R - h * h
            if r2 <= 0:
                continue
            rho = np.sqrt(r2)
            best = np.minimum(best, np.abs(np.hypot(x - C * a[0], y - C * a[1]) - rho))
    return best * (SIZE / 2)


def sticker_mask_model(dist_px: np.ndarray, cut: float, edge: float, corner: float) -> np.ndarray:
    k = max(1, int(round(corner * MM)))
    core = dist_px >= (cut + corner) * MM
    b = max(1, int(round((edge + corner) * MM)))
    frame = np.zeros_like(core)
    frame[b:-b, b:-b] = True
    core = (core & frame).astype(np.uint8)
    disc = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * k + 1, 2 * k + 1))
    return cv2.dilate(core, disc) > 0


def photo_sticker_mask(tile: np.ndarray) -> np.ndarray:
    """True where pixel is colored or white sticker, False on black plastic grooves."""
    hsv = cv2.cvtColor(tile, cv2.COLOR_BGR2HSV)
    # Stickers are either bright (white/yellow/orange/red/green: V > 102) or clearly saturated colored (Blue: V > 65 & S > 110).
    return (hsv[:, :, 2] > 102) | ((hsv[:, :, 2] > 68) & (hsv[:, :, 1] > 115))


def dice(a: np.ndarray, b: np.ndarray) -> float:
    return float(2 * np.logical_and(a, b).sum() / max(1, a.sum() + b.sum()))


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


def canonical_face_tile(tile: np.ndarray, par: int, face: str) -> np.ndarray:
    """Bring any visible face into canonical +Z solved orientation (where (+1, +1) is an H corner and P lies on (-1, +1))."""
    # For par=+1: pz=(+Z) already has (+1,+1,+1)=H! px=(+X) and py=(+Y) cyclic permute (+X,+Y,+Z) so rotating +Z/-Z brings H=(+1,+1)!
    #Wait: check px & py in rectify.py:
    # pz: r=+X, u=+Y, normal=+Z -> corners (+r,+u) = (+1,+1,+1)=H, (-r,+u)=(-1,+1,+1)=PPP. P axes on +Z are (-1,+1) [top-left] & (+1,-1) [bot-right]!
    # Wait: let's check both par=+1 px/py and par=-1 automatically in view collection by rotating 0 or 90 deg to best match!
    return tile


def collect_views(cuts: dict, dist_px: np.ndarray) -> list[tuple[str, np.ndarray, np.ndarray]]:
    init_m = sticker_mask_model(dist_px, 0.85, 1.35, 0.85)
    valid = np.zeros((SIZE, SIZE), bool)
    valid[BORDER:-BORDER, BORDER:-BORDER] = True
    views = []

    for name, info in cuts["cameras"].items():
        img = cv2.imread(str(PHOTOS / info["rel"]))
        cam = np.array(info["cam"])
        for f in FACES:
            tile = rectify(img, cam, f, SIZE)
            m = photo_sticker_mask(tile)
            # Pick rotation k in {0, 1, 2, 3} that matches canonical +Z chirality (top-left/bot-right P centers)
            scores = [float(np.mean((np.rot90(m, k) == init_m)[valid])) for k in range(4)]
            k_best = int(np.argmax(scores))
            rot_m = np.rot90(m, k_best)
            views.append((f"{name}_{f}", rot_m, valid.copy()))

    # Hold-out straight-on White face from DY-3R-ShuangFeiYan-03.JPG (top-right cube)
    img03 = cv2.imread(str(PHOTOS / "ziicube/DY-3R-ShuangFeiYan-03.JPG"))
    # Exact 4 corners refined for White front face in 03.JPG
    src03 = np.array([[454.5, 182.5], [787.5, 181.0], [788.5, 490.5], [456.5, 492.5]], np.float32)
    dst03 = np.array([[0, 0], [SIZE, 0], [SIZE, SIZE], [0, SIZE]], np.float32)
    tile03 = cv2.warpPerspective(img03, cv2.getPerspectiveTransform(src03, dst03), (SIZE, SIZE), flags=cv2.INTER_CUBIC)
    m03 = photo_sticker_mask(tile03)
    # Exclude only the small printed black DaYan ink logo inside UL pentagon (#6) when measuring hold-out physical cutout:
    # Mask center approx u in [-0.62, -0.22], v in [0.10, 0.48] -> wait let's evaluate both raw AND logo-free!
    k_best = int(np.argmax([float(np.mean((np.rot90(m03, k) == init_m)[valid])) for k in range(4)]))
    views.append(("holdout_03_white", np.rot90(m03, k_best), valid.copy()))
    return views


if __name__ == "__main__":
    cuts = json.loads((OUT / "cuts.json").read_text())
    dist_px = cut_distance(cuts["C_P"], cuts["R_P"], cuts["C_H"], cuts["R_H"])
    views = collect_views(cuts, dist_px)
    train = [v for v in views if not v[0].startswith("holdout")]
    held = [v for v in views if v[0].startswith("holdout")]

    params = [0.85, 1.35, 0.85]
    poses = [(1.0, 0, 0)] * len(train)

    def eval_score(p, ps) -> float:
        m = sticker_mask_model(dist_px, *p).astype(np.uint8)
        vals = []
        for (_, mask, valid), pose in zip(train, ps):
            w = warp(m, *pose) > 0
            vals.append(0.5 * dice(w[valid], mask[valid]) + 0.5 * dice(~w[valid], ~mask[valid]))
        return float(np.mean(vals))

    for rnd in range(3):
        m = sticker_mask_model(dist_px, *params)
        poses = [align(mask, m, valid, pose) for (_, mask, valid), pose in zip(train, poses)]
        for i, step in ((0, 0.08), (1, 0.12), (2, 0.12)):
            while True:
                cur = eval_score(params, poses)
                trials = [
                    (eval_score([*params[:i], params[i] + d, *params[i + 1 :]], poses), params[i] + d)
                    for d in (-step, step)
                    if params[i] + d > 0.15
                ]
                best = max(trials)
                if best[0] <= cur + 1e-5:
                    break
                params[i] = best[1]
        print(f"round {rnd}: cut={params[0]:.2f} mm, edge={params[1]:.2f} mm, corner={params[2]:.2f} mm, score={eval_score(params, poses):.4f}")

    m = sticker_mask_model(dist_px, *params).astype(np.uint8)
    for (name, mask, valid), pose in zip(train, poses):
        w = warp(m, *pose) > 0
        print(f"  {name:18s} scale={pose[0]:.3f} shift=({pose[1]:+d},{pose[2]:+d})  sticker Dice={dice(w[valid], mask[valid]):.3f}  groove Dice={dice(~w[valid], ~mask[valid]):.3f}")
    for name, mask, valid in held:
        pose = align(mask, m, valid)
        w = warp(m, *pose) > 0
        print(f"  {name:18s} scale={pose[0]:.3f} shift=({pose[1]:+d},{pose[2]:+d})  sticker Dice={dice(w[valid], mask[valid]):.3f}  groove Dice={dice(~w[valid], ~mask[valid]):.3f}")

    margins = {"cut_mm": round(params[0], 3), "edge_mm": round(params[1], 3), "corner_mm": round(params[2], 3)}
    (OUT / "margins.json").write_text(json.dumps(margins, indent=2))
    print("Saved:", OUT / "margins.json", margins)
