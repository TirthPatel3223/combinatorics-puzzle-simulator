"""Warp each visible face of a fitted photo into a face-on square."""

from __future__ import annotations

import cv2
import numpy as np

from common import project

SIZE = 800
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
