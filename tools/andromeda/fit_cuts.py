"""Fit camera, cone half-angle and apex position so the predicted cuts land on the black grooves.

usage: fit_cuts.py photo [photo ...]   (python -I)
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import cv2
import numpy as np
from scipy import ndimage, optimize

sys.path.insert(0, str(Path(__file__).resolve().parent))
from camera import fit_camera
from common import OUT, PHOTOS, cone_curve, project, snub_axes, surface_normal, visible
from overlay_curves import draw

AXES = snub_axes(mirror=True)


def groove_image(img: np.ndarray, sigma: float) -> np.ndarray:
    v = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)[:, :, 2].astype(np.float64)
    dark = np.clip((120.0 - v) / 80.0, 0.0, 1.0)
    # Remove the broad (low-frequency) darkness so big black areas don't attract the curves.
    dark -= 0.5 * cv2.GaussianBlur(dark, (0, 0), 9.0)
    return cv2.GaussianBlur(dark, (0, 0), sigma)


def curve_points(theta: float, h: float, n: int = 540) -> np.ndarray:
    return np.concatenate([cone_curve(a, theta, h, n) for a in AXES])


def score(params: np.ndarray, groove: np.ndarray, size: tuple[int, int]) -> float:
    cam, theta, h = params[:7], params[7], params[8]
    pts = curve_points(theta, h)
    # Stay clear of the cube's own edges, where the bevel is dark in every model.
    inner = np.sort(np.abs(pts), axis=1)[:, 1] < 0.955
    pts = pts[inner]
    keep = visible(pts, surface_normal(pts), cam, 0.2)
    uv = project(pts[keep], cam, size)
    vals = ndimage.map_coordinates(groove, [uv[:, 1], uv[:, 0]], order=1, mode="constant")
    # Weight by on-screen spacing so each stretch of curve counts by its length in the photo.
    step = np.linalg.norm(np.diff(uv, axis=0, prepend=uv[-1:]), axis=1)
    step = np.where(step > 8, 0.0, step)
    return float(np.sum(vals * step) / max(1e-9, np.sum(step)))


def fit(photo: str) -> dict:
    img = cv2.imread(str(PHOTOS / photo))
    size = (img.shape[1], img.shape[0])
    cam0, rms = fit_camera(img)
    scale = size[0] / 900.0
    x = np.concatenate([cam0, [np.radians(31.76), 0.0]])
    # Parameter steps: rotation, translation, focal length, half-angle, apex offset.
    steps = np.array([0.02, 0.02, 0.02, 0.04, 0.04, cam0[5] * 0.02, cam0[6] * 0.02, 0.02, 0.04])
    for sigma in (4.0 * scale, 2.2 * scale, 1.4 * scale):
        groove = groove_image(img, sigma)
        for _ in range(3):
            res = optimize.minimize(
                lambda z: -score(x + z * steps, groove, size),
                np.zeros(9),
                method="Powell",
                options={"xtol": 1e-3, "ftol": 1e-6, "maxiter": 40, "direc": np.eye(9)},
            )
            x = x + res.x * steps
        print(f"  sigma {sigma:.1f}: score {-res.fun:.4f} theta {np.degrees(x[7]):.2f} h {x[8]:.4f}", flush=True)
    return {
        "photo": photo,
        "hexagon_rms": rms,
        "camera": x[:7].tolist(),
        "theta_deg": float(np.degrees(x[7])),
        "apex_h": float(x[8]),
        "score": float(-res.fun),
    }


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for photo in sys.argv[1:]:
        print(photo, flush=True)
        r = fit(photo)
        stem = photo.replace("/", "_")[:-4]
        (OUT / f"{stem}_fit.json").write_text(json.dumps(r, indent=1))
        img = cv2.imread(str(PHOTOS / photo))
        out = draw(img, np.array(r["camera"]), np.radians(r["theta_deg"]), r["apex_h"], True)
        cv2.imwrite(str(OUT / f"{stem}_fit.png"), out)
        print(" ", json.dumps({k: r[k] for k in ("theta_deg", "apex_h", "score")}))
