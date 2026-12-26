"""Stage 3: each sticker sketch against the averaged mask of all photos, by area -> sketch.json (shapes, surf, cams)"""
import json, os, sys
import cv2, numpy as np
from scipy import ndimage, optimize
sys.path.insert(0, os.path.dirname(__file__))
from geom import *
from photos import OUT
from consensus import WIN, average
from sketches import curve, SK, outline

q = json.load(open(f'{OUT}/{sys.argv[1] if len(sys.argv) > 1 else "fit.json"}')); Z = 500; av = average(q, Z); K = q['shapes']; ims = []
for f, (a, used) in av.items():
    x0, x1, y0, y1 = WIN[f]; ks = list(K[f]); v0 = np.array([K[f][k] for k in ks])
    if f == 'gear':  # six-fold: average the turned copies
        c = ((a.shape[1] - 1) / 2, (a.shape[0] - 1) / 2)
        a = np.mean([cv2.warpAffine(a, cv2.getRotationMatrix2D(c, 60 * i, 1), a.shape[::-1]) for i in range(6)], 0)

    def draw(v, grow=0):
        p = outline(*SK[f](dict(zip(ks, v))), n_edge=4, n_arc=10); m = np.zeros((a.shape[0] * 2, a.shape[1] * 2), np.uint8)
        u = np.stack([(p[:, 0] - x0) * Z * 2, (y1 - p[:, 1]) * Z * 2], 1)
        cv2.fillPoly(m, [np.round(u * 64).astype(np.int32)], 255, cv2.LINE_AA, 6)
        return cv2.resize(m, a.shape[::-1], interpolation=cv2.INTER_AREA) / 255.
    near = cv2.dilate((draw(v0) > .5).astype(np.uint8), np.ones((31, 31))) > 0
    hole = ndimage.binary_fill_holes(a > .5)
    b = np.where(hole, np.maximum(a, .999 * (ndimage.distance_transform_edt(hole) > 12)), a)
    best = ndimage.gaussian_filter(b, 1.5)
    r = np.array([k.endswith('r') and len(k) == 2 for k in ks])
    lo = np.where(r, .008, v0 - .06); hi = np.where(r, .06, v0 + .06)
    for i, k in enumerate(ks):
        if k in ('ab', 'b1', 'b2', 'lb', 'hb', 'tb', 'sb'): lo[i], hi[i] = v0[i] - .15, v0[i] + .15
    if f == 'gear': i = ks.index('tipA'); lo[i], hi[i] = .13, .19
    if f == 'plate': i = ks.index('sb'); lo[i], hi[i] = -.01, .05
    if f == 'plate': lo[ks.index('dr')] = lo[ks.index('er')] = .02
    res = lambda v: np.r_[((ndimage.gaussian_filter(draw(v), 3) - ndimage.gaussian_filter(best, 3)) * near)[::3, ::3].ravel(), .15 * (v - v0) / .03]
    s = optimize.least_squares(res, np.clip(v0, lo + 1e-5, hi - 1e-5), bounds=(lo, hi), diff_step=.02, x_scale=np.where(r, .01, .02), max_nfev=40)
    K[f] = dict(zip(ks, s.x.tolist())); d = draw(s.x) > .5; t = (best > .5) & near
    print(f, len(used), 'Dice with the average', round(2 * (d & t).sum() / (d.sum() + t.sum()), 4), {k: round(float(x), 4) for k, x in K[f].items()})
    im = cv2.cvtColor((255 - a * 170).astype(np.uint8), cv2.COLOR_GRAY2BGR); cv2.drawContours(im, cv2.findContours(d.astype(np.uint8), 0, 1)[0], -1, (0, 0, 230), 1); cv2.drawContours(im, cv2.findContours(t.astype(np.uint8), 0, 1)[0], -1, (0, 150, 0), 1)
    ims.append(cv2.copyMakeBorder(cv2.resize(im, None, fx=1.4, fy=1.4)[:690], 0, 700 - min(690, cv2.resize(im, None, fx=1.4, fy=1.4).shape[0]), 0, 6, cv2.BORDER_CONSTANT))
cv2.imwrite(f'{OUT}/polish.png', np.hstack(ims))
json.dump(q, open(f'{OUT}/sketch.json', 'w'), indent=1)
