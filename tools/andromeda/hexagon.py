"""Find the six outline corners of the cube in a studio photo (light background)."""

from __future__ import annotations

import sys

import cv2
import numpy as np

from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import OUT, PHOTOS


def silhouette(img: np.ndarray) -> np.ndarray:
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    fg = ((hsv[:, :, 2] < 120) | (hsv[:, :, 1] > 90)).astype(np.uint8) * 255
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(fg)
    best = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    comp = (lab == best).astype(np.uint8) * 255
    cnts, _ = cv2.findContours(comp, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    return max(cnts, key=cv2.contourArea)[:, 0, :].astype(np.float64)


def hexagon(cnt: np.ndarray) -> np.ndarray:
    """Approximate to 6 vertices, then refit each side to the contour and intersect neighbours."""
    hull = cv2.convexHull(cnt.astype(np.float32))
    eps = 1.0
    while True:
        poly = cv2.approxPolyDP(hull, eps, True)[:, 0, :]
        if len(poly) <= 6:
            break
        eps += 0.5
    lines = []
    for i in range(6):
        a, b = poly[i].astype(float), poly[(i + 1) % 6].astype(float)
        d = b - a
        L = np.linalg.norm(d)
        d /= L
        nrm = np.array([-d[1], d[0]])
        s = (cnt - a) @ d
        h = (cnt - a) @ nrm
        sel = (s > 0.12 * L) & (s < 0.88 * L) & (np.abs(h) < 9)
        vx, vy, x0, y0 = cv2.fitLine(cnt[sel].astype(np.float32), cv2.DIST_HUBER, 0, 0.01, 0.01).ravel()
        lines.append((np.array([x0, y0], float), np.array([vx, vy], float)))
    verts = []
    for i in range(6):
        (p, u), (q, v) = lines[i - 1], lines[i]
        t = np.linalg.solve(np.stack([u, -v], axis=1), q - p)[0]
        verts.append(p + t * u)
    verts = np.array(verts)
    # Start at the top-left-most corner and go clockwise on screen.
    c = verts.mean(axis=0)
    ang = np.arctan2(verts[:, 1] - c[1], verts[:, 0] - c[0])
    verts = verts[np.argsort(ang)]
    return verts


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[1:]:
        img = cv2.imread(str(PHOTOS / name))
        v = hexagon(silhouette(img))
        vis = img.copy()
        cv2.polylines(vis, [v.astype(np.int32).reshape(-1, 1, 2)], True, (255, 0, 255), 1)
        for i, p in enumerate(v):
            cv2.circle(vis, (int(round(p[0])), int(round(p[1]))), 4, (255, 0, 255), 1)
            cv2.putText(vis, str(i), (int(p[0]) + 5, int(p[1])), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 0, 255), 2)
        out = OUT / (name.replace("/", "_")[:-4] + "_hex.png")
        cv2.imwrite(str(out), vis)
        print(name, np.round(v, 1).tolist(), out)
