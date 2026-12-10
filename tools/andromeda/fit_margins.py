"""Fit the sticker margins (from the cuts, from the cube edge) and corner radius to the photos.

usage: python -I tools/andromeda/fit_margins.py

The cuts are fixed. A sticker is what stays at least `cut` from every cut circle and `edge` from the
face's edge, opened with a disc of radius `corner` (the same offsets render/csg.ts applies).
"""

from __future__ import annotations

import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import snub_axes
from layover import SIZE, align, dice, photo_mask, views, warp

C, R = 1.6834, 0.9774
MM = SIZE / 57.0  # pixels per millimetre


def cut_distance() -> np.ndarray:
    """Distance (pixels) from every pixel of the face to the nearest cut circle."""
    u = (np.arange(SIZE) + 0.5) / SIZE * 2 - 1
    x, y = np.meshgrid(u, -u)
    best = np.full((SIZE, SIZE), np.inf)
    for a in snub_axes(False):
        h = 1.0 - C * a[2]
        if R * R - h * h <= 0:
            continue
        rho = np.sqrt(R * R - h * h)
        best = np.minimum(best, np.abs(np.hypot(x - C * a[0], y - C * a[1]) - rho))
    return best * SIZE / 2


DIST = cut_distance()


def model(cut: float, edge: float, corner: float) -> np.ndarray:
    k = int(round(corner * MM))
    core = DIST >= (cut + corner) * MM
    b = int(round((edge + corner) * MM))
    frame = np.zeros_like(core)
    frame[b:-b, b:-b] = True
    core = (core & frame).astype(np.uint8)
    disc = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * k + 1, 2 * k + 1))
    return cv2.dilate(core, disc) > 0


if __name__ == "__main__":
    data = []
    held = []
    for name, tile, ok in views():
        valid = np.zeros((SIZE, SIZE), bool)
        valid[10:-10, 10:-10] = True
        # The video frame is kept back from the fit and only scored at the end.
        (held if name.startswith("hold-out") else data).append((name, photo_mask(tile), valid & ok))

    params = [1.0, 1.3, 0.8]
    poses = [(1.0, 0, 0)] * len(data)

    def score(p, poses) -> float:
        m = model(*p).astype(np.uint8)
        vals = []
        for (_, mask, valid), pose in zip(data, poses):
            w = warp(m, *pose) > 0
            vals.append(0.5 * dice(w[valid], mask[valid]) + 0.5 * dice(~w[valid], ~mask[valid]))
        return float(np.mean(vals))

    for rnd in range(3):
        m = model(*params)
        poses = [align(mask, m, valid, pose) for (_, mask, valid), pose in zip(data, poses)]
        for i, steps in ((0, 0.1), (1, 0.15), (2, 0.2)):
            while True:
                trials = [(score([*params[:i], params[i] + d, *params[i + 1 :]], poses), params[i] + d) for d in (-steps, steps) if params[i] + d > 0.1]
                best = max(trials)
                if best[0] <= score(params, poses) + 1e-5:
                    break
                params[i] = best[1]
        print(f"round {rnd}: cut {params[0]:.2f} mm, edge {params[1]:.2f} mm, corner {params[2]:.2f} mm, score {score(params, poses):.4f}")
    for (name, mask, valid), pose in zip(data, poses):
        w = warp(model(*params).astype(np.uint8), *pose) > 0
        print(f"  {name:15s} scale {pose[0]:.3f} shift ({pose[1]:+d},{pose[2]:+d})  sticker Dice {dice(w[valid], mask[valid]):.3f}  groove Dice {dice(~w[valid], ~mask[valid]):.3f}")
    for name, mask, valid in held:
        m = model(*params)
        w = warp(m.astype(np.uint8), *align(mask, m, valid)) > 0
        print(f"  {name:15s} (not used in the fit)  sticker Dice {dice(w[valid], mask[valid]):.3f}  groove Dice {dice(~w[valid], ~mask[valid]):.3f}")
