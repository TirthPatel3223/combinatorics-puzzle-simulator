"""Fit the cut surfaces to the consensus face-on groove map (face z = +1, u right, v up).

usage: fit_face.py   (python -I; run consensus.py first)
"""

from __future__ import annotations

import sys
from pathlib import Path

import cv2
import numpy as np
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import OUT, snub_axes

SIZE = 800


def face_curves(theta: float, h: float, mirror: bool, n: int = 2880) -> list[np.ndarray]:
    """Pixel polylines of every cut cone on the face z = +1."""
    out = []
    for a in snub_axes(mirror):
        ref = np.array([1.0, 0.0, 0.0]) if abs(a[0]) < 0.9 else np.array([0.0, 1.0, 0.0])
        u = np.cross(ref, a)
        u /= np.linalg.norm(u)
        w = np.cross(a, u)
        phi = np.linspace(0, 2 * np.pi, n, endpoint=False)[:, None]
        d = np.cos(theta) * a + np.sin(theta) * (np.cos(phi) * u + np.sin(phi) * w)
        apex = h * a
        with np.errstate(divide="ignore", invalid="ignore"):
            t = (1.0 - apex[2]) / d[:, 2]
            p = apex + t[:, None] * d
        ok = (d[:, 2] > 1e-6) & (np.abs(p[:, 0]) <= 1.0) & (np.abs(p[:, 1]) <= 1.0)
        px = np.stack([(p[:, 0] + 1) * SIZE / 2, (1 - p[:, 1]) * SIZE / 2], axis=1)
        out.append(px[ok])
    return [c for c in out if len(c) > 5]


def score(dark: np.ndarray, theta: float, h: float, mirror: bool) -> float:
    total, weight = 0.0, 0.0
    for c in face_curves(theta, h, mirror):
        step = np.linalg.norm(np.diff(c, axis=0, append=c[-1:]), axis=1)
        step = np.where(step > 10, 0.0, step)
        margin = np.minimum(c, SIZE - c).min(axis=1) > 18  # skip the cube's bevelled edges
        step = step * margin
        vals = ndimage.map_coordinates(dark, [c[:, 1], c[:, 0]], order=1, mode="nearest")
        total += float(np.sum(vals * step))
        weight += float(np.sum(step))
    return total / max(weight, 1e-9)


if __name__ == "__main__":
    dark = np.load(OUT / "consensus_mean.npy").astype(np.float64)
    dark = cv2.GaussianBlur(dark, (0, 0), 2.0)
    for mirror in (False, True):
        best = max(
            ((score(dark, np.radians(t), h, mirror), t, h) for t in np.arange(24, 42.01, 0.5) for h in np.arange(-0.2, 0.2001, 0.025)),
        )
        s, t0, h0 = best
        fine = max(
            ((score(dark, np.radians(t), h, mirror), t, h) for t in np.arange(t0 - 0.6, t0 + 0.61, 0.1) for h in np.arange(h0 - 0.03, h0 + 0.0301, 0.005)),
        )
        s, t, h = fine
        print(f"mirror={mirror}: score {s:.4f} theta {t:.2f} h {h:.3f}")
        img = cv2.cvtColor(cv2.imread(str(OUT / "consensus_dark.png"), cv2.IMREAD_GRAYSCALE), cv2.COLOR_GRAY2BGR)
        for c in face_curves(np.radians(t), h, mirror):
            for p in c:
                cv2.circle(img, (int(round(p[0])), int(round(p[1]))), 0, (0, 0, 255), -1)
        cv2.imwrite(str(OUT / f"face_fit_{int(mirror)}.png"), img)
