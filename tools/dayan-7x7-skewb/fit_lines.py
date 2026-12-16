"""Fit the groove positions a1 < a2 < a3 (x +- y = +-a), the borders and the camera to the museum photo,
with the face pattern as free parameters instead of the app's cuts. Expect 1/3, 1, 5/3.

    python tools/dayan-7x7-skewb/fit_lines.py
"""
import json
import sys

import cv2
import numpy as np
from scipy.optimize import minimize

from camera import dice
from facemodel import render
from fit import build
from photos import OUT, load, sticker_mask

name = sys.argv[1] if len(sys.argv) > 1 else "museum-black"
cam = next(c for c in json.loads((OUT / "cameras.json").read_text()) if c["name"] == name)
img = load(name)
photo = sticker_mask(name, img)
scale = 0.5
small = cv2.resize(photo.astype(np.uint8), None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA) > 0
shape = (photo.shape[0] * scale, photo.shape[1] * scale)
p0 = np.r_[cv2.Rodrigues(np.array(cam["R"]).reshape(3, 3))[0][:, 0], cam["t"], cam["f"][0]]


def unpack(x):
    return x[:7], x[7:10], x[10], x[11]


def loss(x, lines_fixed=None):
    cp, lines, m, e = unpack(x)
    if lines_fixed is not None:
        lines = lines_fixed
    if cp[5] <= 0 or not (0 < lines[0] < lines[1] < lines[2] < 2) or m < 0 or e < 0:
        return 2.0
    R, t, f, c = build(cp, shape)
    mask = render(R, t, f * scale, c, small.shape, lines, m, e, rnd=0.03)
    return 1 - dice(mask, small)


x0 = np.r_[p0, [1 / 3, 1.0, 5 / 3], 0.07, 0.12]
print("start (app's cuts, guessed borders): Dice", 1 - loss(x0))
steps = np.r_[[0.01, 0.01, 0.01, 0.02, 0.02, 0.15, 60], [0.02, 0.02, 0.02], 0.02, 0.03]
best = x0
for rnd in range(3):
    res = minimize(loss, best, method="Powell", options={"xtol": 1e-4, "ftol": 1e-7, "maxfev": 1500,
                                                          "direc": np.diag(steps / (1 + rnd))})
    best = res.x
    print(f"round {rnd}: Dice {1 - res.fun:.4f}  lines {np.round(best[7:10], 4)}  margin {best[10]:.3f}  edge {best[11]:.3f}", flush=True)
cp, lines, m, e = unpack(best)
print("fitted lines", lines, "ratio to 1/3, 1, 5/3:", lines / np.array([1 / 3, 1, 5 / 3]))
print("margin (half-edges) ->", m * 29.5, "mm; edge", e * 29.5, "mm")
json.dump(dict(x=best.tolist()), open(OUT / f"fit-lines-{name}.json", "w"))
# what the free fit gains over the app's lines, and what a wrong pitch costs
for label, ls in (("app lines", [1 / 3, 1, 5 / 3]), ("pitch 0.5 (Elite)", [.25, .75, 1.25]), ("pitch 0.8", [.4, 1.2, 2.0 - 1e-3]), ("no tip cut (outer groove removed)", [1 / 3, 1, 1.0 + 1e-3])):
    ls = np.array(ls)
    print(f"{label:20s} Dice with the fitted camera/borders: {1 - loss(best, ls):.4f}")
