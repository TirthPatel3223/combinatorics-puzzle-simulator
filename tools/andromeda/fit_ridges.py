"""Least-squares fit of the cut surfaces to the groove centre lines of the consensus face.

usage: fit_ridges.py   (python -I; run consensus.py first)
Compares offset cones (half-angle theta, apex h along the axis) with spheres (centre c along the
axis, radius r), each with a free face scale s.
"""

from __future__ import annotations

import sys
from pathlib import Path

import cv2
import numpy as np
from scipy import optimize

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import OUT, snub_axes

SIZE = 800


def thin(mask: np.ndarray) -> np.ndarray:
    """Zhang-Suen thinning of a boolean image."""
    img = mask.astype(np.uint8).copy()
    img[0] = img[-1] = 0
    img[:, 0] = img[:, -1] = 0
    while True:
        removed = 0
        for step in (0, 1):
            p = [np.roll(np.roll(img, dy, 0), dx, 1) for dy, dx in
                 ((1, 0), (1, -1), (0, -1), (-1, -1), (-1, 0), (-1, 1), (0, 1), (1, 1))]
            p2, p3, p4, p5, p6, p7, p8, p9 = p
            b = sum(x.astype(np.int16) for x in p)
            seq = [p2, p3, p4, p5, p6, p7, p8, p9, p2]
            a = sum(((seq[i] == 0) & (seq[i + 1] == 1)).astype(np.int16) for i in range(8))
            if step == 0:
                c = (p2 * p4 * p6 == 0) & (p4 * p6 * p8 == 0)
            else:
                c = (p2 * p4 * p8 == 0) & (p2 * p6 * p8 == 0)
            kill = (img == 1) & (b >= 2) & (b <= 6) & (a == 1) & c
            removed += int(kill.sum())
            img[kill] = 0
        if not removed:
            return img.astype(bool)


def ridge_points() -> np.ndarray:
    """Groove centre-line pixels as face coordinates (u, v) in [-1, 1]."""
    mean = np.load(OUT / "consensus_mean.npy")
    mask = cv2.GaussianBlur(mean, (0, 0), 2.0) > 0.52
    skel = thin(mask)
    ys, xs = np.nonzero(skel)
    keep = (np.minimum(xs, SIZE - 1 - xs) > 30) & (np.minimum(ys, SIZE - 1 - ys) > 30)
    xs, ys = xs[keep], ys[keep]
    img = np.full((SIZE, SIZE), 255, np.uint8)
    img[ys, xs] = 0
    cv2.imwrite(str(OUT / "ridges.png"), img)
    return np.stack([(xs + 0.5) / SIZE * 2 - 1, 1 - (ys + 0.5) / SIZE * 2], axis=1)


def distances(uv: np.ndarray, kind: str, p1: float, p2: float, axes: np.ndarray) -> np.ndarray:
    """In-plane distance (face units) from each point of the face z = 1 to the nearest cut curve."""
    pts = np.concatenate([uv, np.ones((len(uv), 1))], axis=1)
    best = np.full(len(uv), np.inf)
    for a in axes:
        if kind == "cone":
            theta, h = p1, p2
            d = pts - h * a
            n = np.linalg.norm(d, axis=1)
            cosang = np.clip(d @ a / n, -1 + 1e-12, 1 - 1e-12)
            f = np.arccos(cosang) - theta
            # gradient of the angle with respect to the point, restricted to the face plane
            g = -(a[None, :] - cosang[:, None] * d / n[:, None]) / (np.sqrt(1 - cosang**2) * n)[:, None]
        else:
            c, r = p1, p2
            d = pts - c * a
            n = np.linalg.norm(d, axis=1)
            f = n - r
            g = d / n[:, None]
        slope = np.maximum(np.linalg.norm(g[:, :2], axis=1), 1e-9)
        np.minimum(best, np.abs(f) / slope, out=best)
    return best


def fit(uv: np.ndarray, kind: str, p0: list[float], mirror: bool = False) -> tuple[np.ndarray, float, float]:
    axes = snub_axes(mirror)

    def res(x: np.ndarray) -> np.ndarray:
        return np.minimum(distances(uv * x[2], kind, x[0], x[1], axes) / x[2], 0.06)

    r = optimize.least_squares(res, [p0[0], p0[1], 1.0], loss="cauchy", f_scale=0.012)
    d = res(r.x)
    return r.x, float(np.median(d) * SIZE / 2), float(np.mean(d < 0.012))


if __name__ == "__main__":
    uv = ridge_points()
    print("ridge points:", len(uv))
    for h0, t0 in ((0.0, 34.5), (0.2, 40.8), (0.35, 46.1)):
        x, med, frac = fit(uv, "cone", [np.radians(t0), h0])
        print(f"cone   from h={h0:.2f}: theta {np.degrees(x[0]):.3f} h {x[1]:.4f} scale {x[2]:.4f} median {med:.2f}px within-4.8px {frac:.3f}")
    for c0, r0 in ((1.68, 0.97), (2.5, 1.6), (1.4, 0.75)):
        x, med, frac = fit(uv, "sphere", [c0, r0])
        print(f"sphere from c={c0:.2f}: c {x[0]:.4f} r {x[1]:.4f} scale {x[2]:.4f} median {med:.2f}px within-4.8px {frac:.3f}")
    for h in (0.0, 0.1, 0.2, 0.3, 0.4):
        axes = snub_axes(False)

        def res(x: np.ndarray) -> np.ndarray:
            return np.minimum(distances(uv * x[1], "cone", x[0], h, axes) / x[1], 0.06)

        r = optimize.least_squares(res, [np.radians(34.5 + 33 * h), 1.0], loss="cauchy", f_scale=0.012)
        d = res(r.x)
        print(f"fixed h={h:.2f}: theta {np.degrees(r.x[0]):.3f} scale {r.x[1]:.4f} cost {r.cost:.5f} median {np.median(d) * 400:.2f}px within {np.mean(d < 0.012):.3f}")
