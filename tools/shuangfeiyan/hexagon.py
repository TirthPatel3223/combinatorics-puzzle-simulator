"""Find the six outline corners of the cube in a studio photo (white background, black body)."""

from __future__ import annotations

import cv2
import numpy as np


def silhouette(img: np.ndarray) -> np.ndarray:
    h, w = img.shape[:2]
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    # Include both dark plastic body (V < 85) and saturated colored stickers (S > 70) while masking corner watermarks.
    fg = ((hsv[:, :, 2] < 85) | (hsv[:, :, 1] > 70)).astype(np.uint8) * 255
    fg[int(h * 0.80):, int(w * 0.65):] = 0
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((7, 7), np.uint8))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(fg)
    best = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    comp = (lab == best).astype(np.uint8) * 255
    cnts, _ = cv2.findContours(comp, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    return max(cnts, key=cv2.contourArea)[:, 0, :].astype(np.float64)


def hexagon(cnt: np.ndarray) -> np.ndarray:
    """Approximate to 6 vertices, then refit each side with Huber regression and intersect neighbours."""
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
    c = verts.mean(axis=0)
    ang = np.arctan2(verts[:, 1] - c[1], verts[:, 0] - c[0])
    return verts[np.argsort(ang)]
