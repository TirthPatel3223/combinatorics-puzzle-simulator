"""Per-face registration of the museum photo: after the camera fit, each visible face may shift and scale a
little in its own plane (a real cube is not a perfect cube and the photo has a lens), to see how much of the
remaining mismatch is registration rather than shape. Writes fit-out/.../faces.json (used by layover scores).

    python tools/dayan-7x7-skewb/fit_faces.py
"""
import json

import cv2
import numpy as np
from scipy.optimize import minimize

from camera import FACE_N, dice, load_stickers, project
from facemodel import face_frame
from fit import build
from photos import OUT, load, sticker_mask

name = "museum-black"
img = load(name); photo = sticker_mask(name, img)
stickers = load_stickers()
cam = json.loads((OUT / "cameras.json").read_text())[0]
R = np.array(cam["R"]).reshape(3, 3); t = np.array(cam["t"]); f = cam["f"][0]; c = np.array(cam["c"])
centre = -R.T @ t
visible = [fc for fc, nv in FACE_N.items() if np.array(nv) @ (centre - np.array(nv)) > 0]
print("visible faces", visible)


def raster(params, faces=None, scale=0.5, shape=None):
    mask = np.zeros(shape, np.uint8)
    for s in stickers:
        fc = s["face"]
        if fc not in visible: continue
        k = visible.index(fc)
        dx, dy, a, b, c2, d2 = params[6 * k: 6 * k + 6]
        n, pa, qa = face_frame(fc)
        X = np.array(s["poly"], float)
        rel = X - n
        p, q = rel @ pa, rel @ qa
        p2, q2 = p * (1 + a) + q * b + dx, p * c2 + q * (1 + d2) + dy
        X2 = (X @ n)[:, None] * n + p2[:, None] * pa + q2[:, None] * qa
        uv = project(R, t, f, c, X2) * scale
        cv2.fillPoly(mask, [np.round(uv * 16).astype(np.int32)], 1, lineType=cv2.LINE_AA, shift=4)
    return mask.astype(bool)


scale = 0.5
small = cv2.resize(photo.astype(np.uint8), None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA) > 0
loss = lambda p: 1 - dice(raster(p, scale=scale, shape=small.shape), small)
p0 = np.zeros(6 * len(visible))
print("start", 1 - loss(p0))
r = minimize(loss, p0, method="Powell", options=dict(xtol=1e-5, ftol=1e-7, maxfev=6000, direc=np.diag([0.02, 0.02, 0.01, 0.01, 0.01, 0.01] * len(visible))))
print("after per-face shift/scale: Dice", 1 - r.fun)
for fc, k in zip(visible, range(len(visible))):
    print(fc, "shift", np.round(r.x[6 * k: 6 * k + 2], 4), "affine (a, b, c, d)", np.round(r.x[6 * k + 2: 6 * k + 6], 4))
json.dump(dict(visible=visible, params=r.x.tolist()), open(OUT / "faces.json", "w"))
