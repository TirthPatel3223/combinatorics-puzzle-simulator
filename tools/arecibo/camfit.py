"""Finds how the flat top lies in a photo: the outline of the coloured area is fitted to the outline of the model's circles, then
the grooves to the dark lines. Writes the homographies and pictures of the model's grooves over the photos.
python camfit.py <dev-assets/hkcircles> <out>"""
import json
import math
import sys
from pathlib import Path

import cv2
import numpy as np
from scipy.optimize import least_squares

from arcs import points
from model import build

A, OUT = Path(sys.argv[1]), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
# puzzle, file, degrees the photo is turned from the model (clockwise seen on the picture is negative)
PHOTOS = {
    'arecibo-1': ('arecibo', 'photozip/Photo/Cubitero/Arecibo.jpg', 0),
    'arecibo-plus-1': ('arecibo-plus', 'photozip/Photo/James/Arecibo Plus.jpg', 0),
    'rainbow-1': ('rainbow-arecibo', 'photozip/Photo/James/Rainbow Arecibo.jpg', 30),
    'rainbow-2': ('rainbow-arecibo', 'photos/rainbow-4.jpg', 30),
    'rainbow-3': ('rainbow-arecibo', 'photos/rainbow-2.jpg', 30),
    'rainbow-4': ('rainbow-arecibo', 'photos/rainbow-1.jpg', 30),
    'rainbow-plus-1': ('rainbow-arecibo-plus', 'photozip/Photo/James/Rainbow Arecibo Plus.jpg', 30),
    'pyramium-1': ('pyramium', 'photozip/Photo/James/Pyramium.jpg', 0),
}


def coloured(img):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    pale = (hsv[..., 1] < 90) & (hsv[..., 2] > 225)
    m = ((hsv[..., 2] > 75) & (hsv[..., 1] > 70)).astype(np.uint8)
    k = max(3, round(img.shape[0] / 90)) | 1
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)))
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    del pale
    return max(cs, key=cv2.contourArea)[:, 0, :].astype(float)


def back(h, p):
    q = np.c_[p, np.ones(len(p))] @ h.T
    return q[:, :2] / q[:, 2:]


def fit(name):
    puzzle, file, turn = PHOTOS[name]
    img = cv2.imread(str(A / file))
    big = 1200 / max(img.shape)
    img = cv2.resize(img, None, fx=big, fy=big, interpolation=cv2.INTER_CUBIC)
    circles, _, pieces = build(puzzle)
    w = np.exp(1j * math.radians(turn))
    c = np.array([[(z * w).real, (z * w).imag] for z in circles])
    edge = coloured(img)
    mid, size = edge.mean(0), None
    span = (edge.max(0) - edge.min(0))
    want = c.max(0) - c.min(0) + 2
    size = (span / want)
    # photo -> model
    h0 = np.array([[1 / size[0], 0, -(edge.min(0)[0] + edge.max(0)[0]) / 2 / size[0] + (c.max(0) + c.min(0))[0] / 2], [0, -1 / size[1], (edge.min(0)[1] + edge.max(0)[1]) / 2 / size[1] + (c.max(0) + c.min(0))[1] / 2], [0, 0, 1]])
    del mid

    def of(v):
        h = np.append(v, 1).reshape(3, 3)
        return h @ np.diag([1 / 1200, 1 / 1200, 1])
    v0 = (h0 @ np.diag([1200, 1200, 1])).ravel()[:8]

    def res(v):
        q = back(of(v), edge)
        return np.min(np.hypot(*(q[:, None] - c[None]).transpose(2, 0, 1)), 1) - 1
    s = least_squares(res, v0, loss='soft_l1', f_scale=0.01)
    lines = np.concatenate([np.array([[(z * w).real, (z * w).imag] for z in points(l, 0.03)]) for l in pieces])
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)
    # What is darker than its surroundings.
    dark = np.clip(cv2.morphologyEx(gray, cv2.MORPH_CLOSE, np.ones((13, 13))) - gray, 0, 60)
    smooth = cv2.GaussianBlur(dark, (0, 0), 5)
    inner = np.min(np.hypot(*(lines[:, None] - c[None]).transpose(2, 0, 1)), 1) < 0.985
    use = lines[inner]

    def look(v, field):
        p = back(np.linalg.inv(of(v)), use)
        return cv2.remap(field, p[:, 0].astype(np.float32)[None], p[:, 1].astype(np.float32)[None], cv2.INTER_LINEAR)[0]

    def both(v):
        return np.r_[res(v) * 3, (30 - look(v, smooth)) / 30 * 0.12]
    s2 = least_squares(both, s.x, loss='linear', diff_step=1e-5)
    h = of(s2.x)
    inv = np.linalg.inv(h)
    over = img.copy()
    for l in pieces:
        p = back(inv, np.array([[(z * w).real, (z * w).imag] for z in points(l, 0.03)]))
        cv2.polylines(over, [np.round(p * 8).astype(np.int32)], True, (255, 0, 255), 1, cv2.LINE_AA, 3)
    cv2.imwrite(str(OUT / f'{name}.png'), np.hstack([img, over]))
    print(name, 'outline', round(float(np.abs(res(s2.x)).mean()), 4), 'grooves', round(float(look(s.x, dark).mean()), 2), '->', round(float(look(s2.x, dark).mean()), 2))
    return {'puzzle': puzzle, 'file': file, 'turn': turn, 'scale': big, 'h': h.tolist()}


if __name__ == '__main__':
    out = {n: fit(n) for n in (sys.argv[3:] or PHOTOS)}
    (OUT / 'cams.json').write_text(json.dumps(out))
