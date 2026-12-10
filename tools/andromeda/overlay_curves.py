"""Draw a candidate cut set over a solved photo.  usage: overlay_curves.py photo theta_deg apex_h mirror out.png"""

from __future__ import annotations

import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from camera import fit_camera
from common import OUT, PHOTOS, cone_curve, project, snub_axes, surface_normal, visible


def draw(img: np.ndarray, cam: np.ndarray, theta: float, apex_h: float, mirror: bool, color=(255, 255, 255)) -> np.ndarray:
    out = img.copy()
    size = (img.shape[1], img.shape[0])
    for a in snub_axes(mirror):
        pts = cone_curve(a, theta, apex_h, 1440)
        vis = visible(pts, surface_normal(pts), cam)
        uv = project(pts, cam, size)
        for i in range(len(pts)):
            j = (i + 1) % len(pts)
            if vis[i] and vis[j] and np.linalg.norm(uv[i] - uv[j]) < 20:
                cv2.line(out, tuple(np.round(uv[i]).astype(int)), tuple(np.round(uv[j]).astype(int)), color, 1, cv2.LINE_AA)
    return out


if __name__ == "__main__":
    photo, theta, h, mirror, name = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
    OUT.mkdir(parents=True, exist_ok=True)
    img = cv2.imread(str(PHOTOS / photo))
    cam, rms = fit_camera(img)
    print("rms", rms)
    cv2.imwrite(str(OUT / name), draw(img, cam, np.radians(theta), h, bool(mirror)))
    print(OUT / name)
