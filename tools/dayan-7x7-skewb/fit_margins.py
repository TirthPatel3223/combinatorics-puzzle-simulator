"""Fit the black border (mm) from a cut line and from a cube edge to the museum photo.

For each pair on the grid exported by export.gen.ts the camera is refined from the current one and the
sticker Dice recorded. Prints the table.

    python tools/dayan-7x7-skewb/fit_margins.py
"""
import json

import cv2
import numpy as np
from scipy.optimize import minimize

from camera import dice, rasterise
from fit import build
from photos import OUT, load, sticker_mask

name = "museum-black"
grid = json.loads((OUT / "stickers-grid.json").read_text())
cam = json.loads((OUT / "cameras.json").read_text())[0]
img = load(name)
photo = sticker_mask(name, img)
scale = 0.5
small = cv2.resize(photo.astype(np.uint8), None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA) > 0
p0 = np.r_[cv2.Rodrigues(np.array(cam["R"]).reshape(3, 3))[0][:, 0], cam["t"], cam["f"][0]]
shape = (photo.shape[0] * scale, photo.shape[1] * scale)

results = {}
for key, stickers in grid.items():
    def loss(p):
        R, t, f, c = build(p, shape)
        m, _ = rasterise(stickers, R, t, f * scale, c, small.shape)
        return 1 - dice(m, small)
    res = minimize(loss, p0, method="Powell", options={"xtol": 1e-4, "ftol": 1e-6, "maxfev": 400,
                   "direc": np.diag([0.01, 0.01, 0.01, 0.02, 0.02, 0.15, 60])})
    results[key] = 1 - res.fun
    print(f"margin_edge {key:10s} Dice {1 - res.fun:.4f}", flush=True)
best = max(results, key=results.get)
print("best", best, results[best])
