"""Pose + focal length of a corner-view photo from its six outline corners."""

from __future__ import annotations

import sys
from pathlib import Path

import cv2
import numpy as np
from scipy import optimize

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import PHOTOS, project
from hexagon import hexagon, silhouette

# Visible faces are called +y (top), +z (left of the near corner) and +x (right of it).
HEX_MODEL = np.array([[-1, 1, 1], [-1, 1, -1], [1, 1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], float)


def fit_camera(img: np.ndarray) -> tuple[np.ndarray, float]:
    h, w = img.shape[:2]
    obs = hexagon(silhouette(img))
    best = None
    for f in (1.5 * w, 3 * w, 6 * w, 12 * w):
        K = np.array([[f, 0, w / 2], [0, f, h / 2], [0, 0, 1]], float)
        ok, r, t = cv2.solvePnP(HEX_MODEL, obs, K, None, flags=cv2.SOLVEPNP_ITERATIVE)
        if not ok:
            continue
        p0 = np.concatenate([r.ravel(), t.ravel(), [f]])
        res = optimize.least_squares(
            lambda c: (project(HEX_MODEL, c, (w, h)) - obs).ravel(), p0, method="lm", x_scale="jac"
        )
        rms = float(np.sqrt(np.mean(res.fun**2)))
        if res.x[5] > 0 and (best is None or rms < best[1]):
            best = (res.x, rms)
    assert best is not None
    return best


if __name__ == "__main__":
    for name in sys.argv[1:]:
        img = cv2.imread(str(PHOTOS / name))
        cam, rms = fit_camera(img)
        print(name, "rms", round(rms, 2), "f", round(cam[6]), "t", np.round(cam[3:6], 2))
