"""Lays Algol's cut lines over the two photos: python algolfit.py <dev-assets/hkcircles> <out>"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from scipy.optimize import least_squares

from algol import G, layout
from arcs import points
from camfit import back

A, OUT = Path(sys.argv[1]), Path(sys.argv[2])
# file: middles of the discs, half height of a disc, whether the puzzle lies turned over
PHOTOS = {'algol-1': ('photos/algol-4537.jpg', (275, 370), (527, 371), 172, True), 'algol-2': ('photos/algol-4538.jpg', (276, 392), (531, 392), 191, False)}
# Marked by eye: the middles of both hubs, and where the rims cross above and below.
CROSS = (1 - G * G / 4) ** 0.5
MARKS = {'algol-1': [(276, 377), (527, 377), (411, 249), (405, 512)], 'algol-2': [(275, 398), (530, 399), (404, 249), (421, 553)]}


def fit(name):
    file, a, b, high, over = PHOTOS[name]
    img = cv2.imread(str(A / file))
    pieces = [np.array([[z.real, -z.imag if over else z.imag] for z in points(l, 0.02)]) for _, l, _ in layout()]
    k = 120
    size = (int(3.6 * k), int(2.4 * k))

    def mask(p, inset):
        m = np.zeros(size[::-1], np.uint8)
        for q in p:
            one = np.zeros_like(m)
            cv2.fillPoly(one, [np.round((q * [1, -1] + [1.8, 1.2]) * k * 8).astype(np.int32)], 255, cv2.LINE_AA, 3)
            m = np.maximum(m, cv2.erode(one, np.ones((inset, inset))))
        return m
    want = cv2.GaussianBlur(mask(pieces, 5).astype(np.float32) / 255, (0, 0), 3)
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    sat = cv2.GaussianBlur(np.clip(hsv[..., 1].astype(np.float32) / 150, 0, 1), (0, 0), 2)
    wide = (b[0] - a[0]) / G
    m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    h0 = np.array([[wide, 0, m[0]], [0, -high, m[1]], [0, 0, 1]])
    ys, xs = np.mgrid[0:size[1]:4, 0:size[0]:4]
    grid = np.c_[xs.ravel() / k - 1.8, 1.2 - ys.ravel() / k]
    near = np.min(np.hypot(grid[:, 0:1] - [[-G / 2, G / 2]], grid[:, 1:2]), 1)
    hub = near < 0.36
    use = (near < 1.12) & ~hub & ~((grid[:, 0] < -1.05))
    # Triangles have a hole.
    grid = grid[use]
    w = want[ys.ravel()[use], xs.ravel()[use]]

    def of(v):
        return np.append(v * [100, 100, 100, 100, 100, 100, .1, .1], 1).reshape(3, 3)

    def res(v):
        p = back(of(v), grid)
        return cv2.remap(sat, p[:, 0].astype(np.float32)[None], p[:, 1].astype(np.float32)[None], cv2.INTER_LINEAR)[0] - w
    sat8 = ((hsv[..., 1] > 95) & (hsv[..., 0] > 78) & (hsv[..., 0] < 165)).astype(np.uint8)
    cut = np.zeros_like(sat8)
    cut[a[1] - high - 14:a[1] + high + 14, int(a[0] - wide - 12):int(b[0] + wide + 12)] = 1
    sat8 = cv2.morphologyEx(sat8 * cut, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31)))
    edge = max(cv2.findContours(sat8, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)[:, 0].astype(float)
    if not over:
        edge = edge[edge[:, 0] > 150]

    def rim(v):
        q = back(np.linalg.inv(of(v)), edge)
        return np.min(np.hypot(q[:, 0:1] - [[-G / 2, G / 2]], q[:, 1:2]), 1) - 0.985
    marks = np.float64(MARKS[name])
    known = np.array([[-G / 2, 0], [G / 2, 0], [0, CROSS], [0, -CROSS]])
    near_marks = lambda v: ((back(of(v), known) - marks) / 100).ravel()
    v0 = h0.ravel()[:8] / [100, 100, 100, 100, 100, 100, .1, .1]
    v0 = least_squares(lambda v: np.r_[near_marks(v) * 40, rim(v)], v0, loss='soft_l1', f_scale=0.05, diff_step=1e-4).x
    draw = cv2.resize(img, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
    for q in pieces:
        cv2.polylines(draw, [np.round(back(of(v0), q) * 32).astype(np.int32)], True, (0, 0, 255), 1, cv2.LINE_AA, 4)
    cv2.imwrite(str(OUT / f'{name}-a.png'), draw)
    h0 = of(v0)
    s = least_squares(lambda v: np.r_[res(v) * 0.3, rim(v), near_marks(v) * 10], h0.ravel()[:8] / [100, 100, 100, 100, 100, 100, .1, .1], loss='soft_l1', f_scale=0.2, diff_step=1e-4)
    h = of(s.x)
    draw = cv2.resize(img, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
    for q in pieces:
        cv2.polylines(draw, [np.round(back(h, q) * 16).astype(np.int32)], True, (0, 0, 255), 1, cv2.LINE_AA, 3)
    cv2.imwrite(str(OUT / f'{name}.png'), draw)
    print(name, 'mean error', round(float(np.abs(res(h0.ravel()[:8] / [100, 100, 100, 100, 100, 100, .1, .1])).mean()), 3), '->', round(float(np.abs(res(s.x)).mean()), 3))
    return {'puzzle': 'algol', 'file': file, 'over': over, 'h': np.linalg.inv(h).tolist()}


(OUT / 'algolcams.json').write_text(json.dumps({n: fit(n) for n in PHOTOS}))
