"""The second photo (the shop's stickerless puzzle, whose pieces show only as thin dark gaps): fit the camera
and the groove positions a1 < a2 < a3 by correlating the model's groove lines with the photo's gap map.

    python tools/dayan-7x7-skewb/fit_shop.py
"""
import json

import cv2
import numpy as np
from scipy.optimize import minimize

from facemodel import render
from fit import build, initial
from photos import OUT, groove_map, ignore_region, load, silhouette

name = "cubicle-stickerless"
img = load(name)
g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
bh = cv2.morphologyEx(g, cv2.MORPH_BLACKHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11))).astype(np.float32)
bh = np.minimum(bh, 40)  # the logo and the watermark are far stronger than any gap
sil = silhouette(img) & ~ignore_region(name, img)
# the DaYan logo and the printed square on the right face are not gaps
for x0, y0, x1, y1 in ((290, 300, 370, 400), (535, 300, 620, 390), (395, 115, 500, 150)):
    sil[y0:y1, x0:x1] = False
sil = cv2.erode(sil.astype(np.uint8), np.ones((9, 9))).astype(bool)
GAP = 0.012  # model gap half-width, half-edges


def correlation(model):
    a = cv2.GaussianBlur((~model).astype(np.float32), (0, 0), 1.6)[sil]
    b = cv2.GaussianBlur(bh, (0, 0), 1.2)[sil]
    a, b = a - a.mean(), b - b.mean()
    return float((a * b).sum() / np.sqrt((a * a).sum() * (b * b).sum()))


def model_mask(x, lines=None):
    cp = x[:7]
    ls = x[7:10] if lines is None else lines
    R, t, f, c = build(cp, img.shape[:2])
    return render(R, t, f, c, img.shape[:2], ls, GAP, 0.0)


def loss(x, lines=None):
    ls = x[7:10] if lines is None else lines
    if x[5] <= 0 or not (0 < ls[0] < ls[1] < ls[2] < 2):
        return 2.0
    return -correlation(model_mask(x, lines))


if __name__ == "__main__":
    x0 = np.r_[initial(name, img.shape), [1 / 3, 1.0, 5 / 3]]
    print("start correlation", -loss(x0))
    steps = np.r_[[0.01, 0.01, 0.01, 0.02, 0.02, 0.3, 80], [0.02, 0.02, 0.02]]
    best, bestv = x0, loss(x0)
    for rnd in range(4):
        res = minimize(lambda x: loss(x), best, method="Powell",
                       options={"xtol": 1e-4, "ftol": 1e-7, "maxfev": 2500, "direc": np.diag(steps / (1 + rnd))})
        if res.fun < bestv:
            best, bestv = res.x, res.fun
        print(f"round {rnd}: correlation {-bestv:.4f} lines {np.round(best[7:10], 4)}", flush=True)
    print("fitted lines", best[7:10], "ratio to 1/3, 1, 5/3:", best[7:10] / np.array([1 / 3, 1, 5 / 3]))
    # the layover uses the app's own cuts: refit only the camera with them
    app = np.array([1 / 3, 1.0, 5 / 3])
    cam = minimize(lambda c: loss(np.r_[c, app]), best[:7], method="Powell",
                   options=dict(xtol=1e-4, ftol=1e-7, maxfev=1500, direc=np.diag([.005, .005, .005, .01, .01, .15, 40]))).x
    print("camera refit with the app's cuts: correlation", -loss(np.r_[cam, app]))
    R, t, f, c = build(cam, img.shape[:2])
    cams = json.loads((OUT / "cameras.json").read_text())
    cams = [k for k in cams if k["name"] != name]
    cams.append(dict(name=name, kind="corner", width=img.shape[1], height=img.shape[0], R=R.flatten().tolist(),
                     t=t.tolist(), f=[float(f), float(f)], c=c.tolist()))
    (OUT / "cameras.json").write_text(json.dumps(cams))
    json.dump(dict(x=best.tolist()), open(OUT / "fit-shop.json", "w"))
    for label, ls in (("app lines", [1 / 3, 1, 5 / 3]), ("pitch 0.5", [.25, .75, 1.25]), ("pitch 0.8", [.4, 1.2, 1.99]),
                      ("no tip lines", [1 / 3, 1.0, 1.0001])):
        print(f"{label:14s} correlation with the fitted camera: {-loss(best, np.array(ls)):.4f}")
    m = model_mask(best)
    vis = img.copy()
    vis[~m & sil] = (0.5 * vis[~m & sil] + 0.5 * np.array([255, 0, 255])).astype(np.uint8)
    cv2.imwrite(str(OUT / "fit-shop.png"), np.hstack([img, vis]))
