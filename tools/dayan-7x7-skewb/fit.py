"""Fit one pinhole camera per photo to the app's sticker outlines, then write the cameras.

The cut geometry is NOT fitted here: it is the app's (src/dayan7skewb/config.ts). Only the camera
(rotation, translation, focal length) moves, so the sticker pattern stays an independent check.

    npx vitest run -c tools/dayan-7x7-skewb/vitest.config.ts export
    python tools/dayan-7x7-skewb/fit.py
"""
import json

import cv2
import numpy as np
from scipy.optimize import minimize

from camera import dice, load_stickers, rasterise
from photos import OUT, PHOTO_FILES, load, sticker_mask

# Rough pixel picks of the seven visible cube vertices (in the photo's own pixels, after enlarging).
# near = (1,1,1) with +z on the left, +x on the right, +y on top.
CUBE = {"near": (1, 1, 1), "top": (-1, 1, -1), "ul": (-1, 1, 1), "ur": (1, 1, -1), "ll": (-1, -1, 1),
        "lr": (1, -1, -1), "bottom": (1, -1, 1)}
PICKS = {
    "museum-black": dict(near=(525, 425), top=(520, 10), ul=(38, 200), ur=(1012, 188), ll=(40, 870),
                         lr=(1002, 880), bottom=(535, 1035)),
}


# azimuth (from +z towards +x), elevation and the cube's width in pixels, read off each photo
START = {"museum-black": (np.pi / 4, np.arctan(1 / np.sqrt(2)), 975), "museum-clear": (np.pi / 4, 0.55, 920), "cubicle-stickerless": (np.pi / 4, 0.38, 470)}


def build(params, shape):
    rvec, tvec, f = params[:3], params[3:6], params[6]
    R = cv2.Rodrigues(rvec)[0]
    c = np.array([shape[1] / 2, shape[0] / 2])
    return R, tvec, f, c


def initial(name, shape):
    """Looking at the cube from the (1, 1, 1) side at the photo's azimuth and elevation, from a distance
    that fills the photo."""
    az, el, span = START[name]
    f = 2500.0
    d = np.array([np.cos(el) * np.sin(az), np.sin(el), np.cos(el) * np.cos(az)])  # camera side
    z = -d  # forward
    x = np.cross(z, [0, 1, 0]); x /= np.linalg.norm(x)  # right
    y = np.cross(z, x)  # down
    R = np.array([x, y, z])
    D = f * 2 * np.sqrt(2) * np.cos(az - np.pi / 4) / span if False else f * 2 * np.sqrt(2) / span
    t = -R @ (D * d)
    return np.r_[cv2.Rodrigues(R)[0][:, 0], t, f]


def fit(name, stickers, photo, scale=0.5):
    shape = photo.shape
    small = cv2.resize(photo.astype(np.uint8), None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA) > 0
    blurred = cv2.GaussianBlur(small.astype(np.float32), (0, 0), 3) > 0.5

    def loss(p):
        if p[5] <= 0 or p[6] < 300:
            return 2.0
        R, t, f, c = build(p, (shape[0] * scale, shape[1] * scale))
        m, _ = rasterise(stickers, R, t, f * scale, c, small.shape)
        return 1 - dice(m, small)

    p0 = initial(name, shape)
    best = (loss(p0), p0)
    print(f"  start Dice {1 - best[0]:.3f}")
    for rnd in range(4):
        step = np.array([0.02, 0.02, 0.02, 0.03, 0.03, 0.3, 120]) / (1 + rnd)
        res = minimize(loss, best[1], method="Powell", options={"xtol": 1e-4, "ftol": 1e-6, "maxfev": 1500,
                                                                  "direc": np.diag(step)})
        if res.fun < best[0]:
            best = (res.fun, res.x)
        print(f"  round {rnd}: Dice {1 - best[0]:.4f}")
    return best[1]


def main():
    stickers = load_stickers()
    cams = []
    for name in ("museum-black", "museum-clear"):
        img = load(name)
        mask = sticker_mask(name, img)
        print(name)
        p = fit(name, stickers, mask)
        R, t, f, c = build(p, mask.shape)
        cams.append(dict(name=name, kind="corner", width=int(mask.shape[1]), height=int(mask.shape[0]),
                         R=R.flatten().tolist(), t=t.tolist(), f=[float(f), float(f)], c=c.tolist()))
    (OUT / "cameras.json").write_text(json.dumps(cams))


if __name__ == "__main__":
    main()
