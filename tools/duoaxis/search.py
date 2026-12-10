"""Which body diagonal and cut offset put the 3x3 cut lines on the photographed grooves?

Run from the repo root: python -I tools/duoaxis/search.py
"""
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from corners import VIEWS  # noqa: E402
from model import DIAGONALS, clip_to_square, face_line, frame  # noqa: E402
from rectify import N, PHOTOS, rectify  # noqa: E402


def groove_map(img):
    """1 on black plastic, 0 on stickers, softened so near misses still score."""
    v = img.max(axis=2).astype(np.float32)
    d = np.clip((110.0 - v) / 50.0, 0, 1)
    return cv2.GaussianBlur(d, (0, 0), 2.5)


def load():
    out = []
    for face, tag, name, corners in VIEWS:
        if (face, tag) == ("D", "E"):  # too oblique and blurred to use
            continue
        out.append((face, tag, groove_map(rectify(cv2.imread(os.path.join(PHOTOS, name)), corners))))
    return out


def sample(m_map, p0, p1, k=120):
    t = np.linspace(0, 1, k)[:, None]
    uv = p0 + (p1 - p0) * t
    uv = uv[(np.abs(uv) < 0.9).all(axis=1)]  # the face rim is black everywhere
    if len(uv) == 0:
        return np.empty(0)
    x = ((uv[:, 0] + 1) / 2 * (N - 1)).astype(int)
    y = ((1 - uv[:, 1]) / 2 * (N - 1)).astype(int)
    return m_map[y, x]


def score(views, m, a):
    vals = []
    for face, _, dmap in views:
        for i in range(3):
            for s in (-1, 1):
                ab, c = face_line(face, m[i], s * a)
                seg = clip_to_square(ab, c)
                if seg is not None:
                    vals.append(sample(dmap, *seg))
    return np.concatenate(vals).mean() if vals else 0.0


def main():
    views = load()
    for diag in DIAGONALS:
        m = frame(diag)
        res = sorted(((score(views, m, a), a) for a in np.arange(0.10, 0.80, 0.005)), reverse=True)
        print(diag, "best", [(round(float(s), 3), round(float(a), 3)) for s, a in res[:4]])


if __name__ == "__main__":
    main()
