"""Warp each visible face of a fitted photo into a face-on square.

usage: rectify.py photo [photo ...]   (python -I; run fit_cuts.py first)
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import OUT, PHOTOS, project

SIZE = 800
# face -> (centre, right, up) in model space, for the three faces visible in a fitted photo
FACES = {
    "pz": (np.array([0, 0, 1.0]), np.array([1.0, 0, 0]), np.array([0, 1.0, 0])),
    "px": (np.array([1.0, 0, 0]), np.array([0, 0, -1.0]), np.array([0, 1.0, 0])),
    "py": (np.array([0, 1.0, 0]), np.array([1.0, 0, 0]), np.array([0, 0, -1.0])),
}


def rectify(img: np.ndarray, cam: np.ndarray, face: str, size: int = SIZE) -> np.ndarray:
    c, r, u = FACES[face]
    quad = np.array([c - r + u, c + r + u, c + r - u, c - r - u])
    src = project(quad, cam, (img.shape[1], img.shape[0])).astype(np.float32)
    dst = np.array([[0, 0], [size, 0], [size, size], [0, size]], np.float32)
    H = cv2.getPerspectiveTransform(src, dst)
    return cv2.warpPerspective(img, H, (size, size), flags=cv2.INTER_CUBIC)


if __name__ == "__main__":
    for photo in sys.argv[1:]:
        stem = photo.replace("/", "_")[:-4]
        r = json.loads((OUT / f"{stem}_fit.json").read_text())
        img = cv2.imread(str(PHOTOS / photo))
        tiles = [rectify(img, np.array(r["camera"]), f) for f in FACES]
        for f, t in zip(FACES, tiles):
            cv2.imwrite(str(OUT / f"{stem}_{f}.png"), t)
        gap = np.full((SIZE, 12, 3), 255, np.uint8)
        cv2.imwrite(str(OUT / f"{stem}_faces.png"), np.hstack([tiles[0], gap, tiles[1], gap, tiles[2]]))
        print(OUT / f"{stem}_faces.png")
