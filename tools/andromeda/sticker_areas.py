"""Photo sticker area of each of the 8 sticker types, and the cut margin that reproduces it.

usage: python -I tools/andromeda/sticker_areas.py
"""

from __future__ import annotations

import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fit_margins import DIST, MM, model
from layover import SIZE, align, photo_mask, views, warp

# The 32 regions between the cuts, and the shape-face each is.
_, REGIONS = cv2.connectedComponents((DIST > 1.0).astype(np.uint8), connectivity=4)
info = []
for k in range(1, REGIONS.max() + 1):
    ys, xs = np.nonzero(REGIONS == k)
    if len(ys) < 150:  # the specks at the face centre
        REGIONS[REGIONS == k] = 0
        continue
    c = np.array([(xs.mean() + 0.5) / SIZE * 2 - 1, 1 - (ys.mean() + 0.5) / SIZE * 2])
    info.append((k, len(ys) / MM**2, float(np.hypot(*c)), float(DIST[ys, xs].max() / MM)))
# Regions of one type are the 4 rotations of one another: same area, same distance from the centre.
types: list[list[tuple]] = []
for r in sorted(info, key=lambda r: (r[1], r[2])):
    for t in types:
        if abs(t[0][1] - r[1]) < 4 and abs(t[0][2] - r[2]) < 0.03:
            t.append(r)
            break
    else:
        types.append([r])

areas: dict[int, list[float]] = {i: [] for i in range(len(types))}
base = model(1.5, 1.0, 0.4)
for name, tile, ok in views():
    mask = photo_mask(tile) & ok
    s, dx, dy = align(photo_mask(tile), base, ok)
    placed = warp(REGIONS.astype(np.uint16), s, dx, dy).astype(np.int32)
    n, comp, stats, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(mask.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), connectivity=4)
    for i, t in enumerate(types):
        for r in t:
            hit = comp[placed == r[0]]
            hit = hit[hit > 0]
            if not hit.size:
                continue
            j = np.bincount(hit).argmax()
            inside = np.mean(placed[comp == j] == r[0])
            x, y, w, h = stats[j, :4]
            if inside > 0.9 and x > 3 and y > 3 and x + w < SIZE - 3 and y + h < SIZE - 3:
                areas[i].append(stats[j, cv2.CC_STAT_AREA] / s**2 / MM**2)

for i, t in enumerate(types):
    region, inradius = t[0][1], t[0][3]
    a = float(np.median(areas[i])) if areas[i] else float("nan")
    one = REGIONS == t[0][0]
    best = None
    for m in np.arange(0.5, 2.01, 0.05):
        r = min(0.8, max(0.15, 0.35 * (inradius - m)))
        k = int(round(r * MM))
        core = (one & (DIST >= (m + r) * MM)).astype(np.uint8)
        got = cv2.dilate(core, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * k + 1, 2 * k + 1))).sum() / MM**2
        if best is None or abs(got - a) < best[0]:
            best = (abs(got - a), m, got)
    print(f"type {i}: {len(t)} per face, region {region:6.1f} mm2 inradius {inradius:4.2f} mm | photo sticker {a:6.1f} mm2 (n={len(areas[i]):2d}) | cut margin that gives it {best[1]:.2f} mm")
