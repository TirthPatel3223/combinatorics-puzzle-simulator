"""Draw the fitted analytic model's sticker outlines over each photo (a quick check on fit.py)."""
import json
import sys

import cv2
import numpy as np

from fit import OUT, PHOTOS, predict

kind = sys.argv[1] if len(sys.argv) > 1 else "sphere"
data = json.loads((OUT / f"fit-{kind}.json").read_text())
shape = np.array(list(data["shape"].values()))
for name, cam in data["cameras"].items():
    img = cv2.imread(str(PHOTOS / f"{name}.jpg"))
    big = cv2.resize(img, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
    h, w = big.shape[:2]
    ys, xs = np.mgrid[0:h, 0:w]
    px = np.stack([xs.ravel(), ys.ravel()], 1) / 2.0
    m = (predict(np.array(cam["p"]), px, shape, kind) > 0.5).reshape(h, w).astype(np.uint8)
    contours = cv2.findContours(m, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)[0]
    cv2.drawContours(big, contours, -1, (255, 0, 255), 1, cv2.LINE_AA)
    cv2.imwrite(str(OUT / f"overlay-{name}.png"), big)
