"""Average the six rectified faces (x 4 quarter turns) into one face-on groove map.

usage: consensus.py   (python -I). Writes fit-out/andromeda/consensus_dark.png and consensus_rgb.png.
"""

from __future__ import annotations

import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from camera import fit_camera
from common import OUT, PHOTOS
from rectify import FACES, rectify

SOURCES = ("ziicube/zc_02.jpg", "ziicube/zc_03.jpg")
SIZE = 800


def plastic_mask(tile: np.ndarray) -> np.ndarray:
    """1 where the pixel is black plastic, 0 where it is sticker (any colour, white included)."""
    hsv = cv2.cvtColor(tile, cv2.COLOR_BGR2HSV).astype(np.float64)
    return np.clip((115.0 - hsv[:, :, 2]) / 50.0, 0.0, 1.0)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    masks, colours = [], []
    for photo in SOURCES:
        img = cv2.imread(str(PHOTOS / photo))
        cam, rms = fit_camera(img)
        for face in FACES:
            tile = rectify(img, cam, face, SIZE)
            m = plastic_mask(tile)
            for k in range(4):
                masks.append(np.rot90(m, k))
                colours.append(np.rot90(tile, k))
    stack = np.stack(masks)
    dark = np.median(stack, axis=0)
    mean = stack.mean(axis=0)
    cv2.imwrite(str(OUT / "consensus_dark.png"), np.round(255 * (1 - mean)).astype(np.uint8))
    cv2.imwrite(str(OUT / "consensus_binary.png"), np.where(dark > 0.5, 0, 255).astype(np.uint8))
    cv2.imwrite(str(OUT / "consensus_rgb.png"), np.median(np.stack(colours), axis=0).astype(np.uint8))
    np.save(OUT / "consensus_mean.npy", mean.astype(np.float32))
    agree = np.mean([np.mean((a > 0.5) == (dark > 0.5)) for a in masks])
    print("faces x rotations:", len(masks), " mean pixel agreement with median:", round(float(agree), 4))
