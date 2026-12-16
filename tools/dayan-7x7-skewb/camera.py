"""Pinhole projection of the app's sticker outlines, for fit.py and layover.py."""
import json

import cv2
import numpy as np

from photos import OUT

FACE_N = {"+x": (1, 0, 0), "-x": (-1, 0, 0), "+y": (0, 1, 0), "-y": (0, -1, 0), "+z": (0, 0, 1), "-z": (0, 0, -1)}


def load_stickers():
    return json.loads((OUT / "stickers.json").read_text())


def project(R, t, f, c, X):
    p = X @ R.T + t
    return f * p[:, :2] / p[:, 2:3] + c


def rasterise(stickers, R, t, f, c, shape, scale=1.0, only=None):
    """Sticker mask (bool), and a label image of sticker index + 1, drawn from the camera's side only."""
    h, w = shape
    mask = np.zeros((h, w), np.uint8)
    label = np.zeros((h, w), np.int32)
    centre = -R.T @ t
    for i, s in enumerate(stickers):
        n = np.array(FACE_N[s["face"]], float)
        if n @ (centre - n) <= 0:  # the face points away from the camera
            continue
        if only is not None and s["kind"] not in only:
            continue
        uv = project(R, t, f, c, np.array(s["poly"], float)) * scale
        pts = np.round(uv * 16).astype(np.int32)
        cv2.fillPoly(mask, [pts], 1, lineType=cv2.LINE_AA, shift=4)
        cv2.fillPoly(label, [pts], i + 1, shift=4)
    return mask.astype(bool), label


def dice(a, b):
    s = a.sum() + b.sum()
    return 1.0 if s == 0 else 2 * (a & b).sum() / s
