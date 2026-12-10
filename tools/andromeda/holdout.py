"""Hold-out check: lay the fitted spheres over a face-on frame that was not used in the fit.

The frame is PeteTheGeek196's notation diagram (video 1NrKB7J1nro, about 3:35), a straight-on view of
the production cube's F face. Only the four face corners are picked by hand; nothing is refitted.

usage: holdout.py   (python -I)
"""

from __future__ import annotations

import sys
from pathlib import Path

import cv2
import numpy as np
from scipy import optimize

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import OUT, PHOTOS, snub_axes
from fit_ridges import distances, thin

SPHERE_C, SPHERE_R = 1.6834, 0.9774
# TL, TR, BR, BL corners of the F face, hand-picked in the 1467 x 812 frame.
CORNERS = np.array([[52.5, 40.0], [700.0, 38.0], [695.5, 644.5], [70.5, 655.0]], np.float32)
SIZE = 800

if __name__ == "__main__":
    img = cv2.imread(str(PHOTOS / "holdout" / "faceon_notation_F.jpg"))
    dst = np.array([[0, 0], [SIZE, 0], [SIZE, SIZE], [0, SIZE]], np.float32)
    face = cv2.warpPerspective(img, cv2.getPerspectiveTransform(CORNERS, dst), (SIZE, SIZE), flags=cv2.INTER_CUBIC)

    over = face.copy()
    for a in snub_axes(False):
        d = 1.0 - SPHERE_C * a[2]
        rr = SPHERE_R**2 - d * d
        if rr <= 0:
            continue
        centre = (int(round((SPHERE_C * a[0] + 1) * SIZE / 2 * 16)), int(round((1 - SPHERE_C * a[1]) * SIZE / 2 * 16)))
        cv2.circle(over, centre, int(round(np.sqrt(rr) * SIZE / 2 * 16)), (255, 255, 255), 1, cv2.LINE_AA, 4)
    OUT.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(OUT / "holdout_overlay.png"), np.hstack([face, over]))

    # Groove centre lines of the frame, skipping the red and white notation labels.
    hsv = cv2.cvtColor(face, cv2.COLOR_BGR2HSV)
    sticker_or_label = (hsv[:, :, 2] > 90).astype(np.uint8)
    labels = ((hsv[:, :, 1] < 70) & (hsv[:, :, 2] > 180)).astype(np.uint8)
    labels = cv2.dilate(labels, np.ones((31, 31), np.uint8))
    # A glossy highlight runs along each groove in this frame; close it so a groove has one centre line.
    dark = cv2.morphologyEx(1 - sticker_or_label, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
    ys, xs = np.nonzero(thin(cv2.GaussianBlur(dark.astype(np.float32), (0, 0), 2.0) > 0.55))
    keep = (np.minimum(xs, SIZE - xs) > 36) & (np.minimum(ys, SIZE - ys) > 36) & (labels[ys, xs] == 0)
    uv = np.stack([(xs[keep] + 0.5) / SIZE * 2 - 1, 1 - (ys[keep] + 0.5) / SIZE * 2], axis=1)
    for name, c, r, mirror in (("fitted spheres", SPHERE_C, SPHERE_R, False), ("mirror image", SPHERE_C, SPHERE_R, True)):
        axes = snub_axes(mirror)
        d = distances(uv, "sphere", c, r, axes) * SIZE / 2
        print(f"{name:15s} as picked        : median {np.median(d):.2f} px, within 6 px {np.mean(d < 6):.3f}  (n={len(d)}, face = {SIZE} px)")

        # The corners sit on rounded bevels, so allow a small scale and shift (spheres stay fixed).
        def res(x: np.ndarray) -> np.ndarray:
            return np.minimum(distances(uv * x[0] + x[1:3], "sphere", c, r, axes) / x[0], 0.06)

        x = optimize.least_squares(res, [1.0, 0.0, 0.0], loss="cauchy", f_scale=0.012).x
        d = res(x) * SIZE / 2
        print(f"{name:15s} scale+shift only : median {np.median(d):.2f} px, within 6 px {np.mean(d < 6):.3f}  scale {x[0]:.4f} shift {np.round(x[1:3] * SIZE / 2, 1)} px")
