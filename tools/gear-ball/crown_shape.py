#!/usr/bin/env python3
"""
Measured outline of the cog "crown" (the 3-tooth half cog tile) in the UF edge plane (u' along the ridge, v' toward
the green F face when negative), from the blog photo rectified onto the plane perpendicular to the UF edge axis.

    python -I tools/gear-ball/crown_shape.py     # -> fit-out/gear-ball/crown_canonical.json
"""
import json
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from canonical_shapes import resample_closed, smooth_closed  # noqa: E402
from em_fit import PHOTOS_DEF, Photo, make_cam  # noqa: E402
from photo_geom import OUT  # noqa: E402
from rectify import rectify_local  # noqa: E402


def main():
    ph = Photo('blog_1', PHOTOS_DEF['blog_1'])
    cam = make_cam(ph, np.array(json.load(open(os.path.join(OUT, 'blog1_camera.json')))['p']))
    n, ext = 800, 0.5
    sc = 2 * ext / n
    out = rectify_local(ph.im, cam, (0, 1, 1), (1, 0, 0), ext=ext, n=n)
    hsv = cv2.cvtColor(out, cv2.COLOR_BGR2HSV)
    H, S, V = [hsv[..., i].astype(int) for i in range(3)]
    grn = (H >= 40) & (H <= 90) & (S > 70) & (V > 60)
    near = cv2.dilate(grn.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    m = (grn | ((V > 190) & (S < 110) & near)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    yy, xx = np.mgrid[0:n, 0:n]
    X, Y = (xx + 0.5 - n / 2) * sc, (n / 2 - (yy + 0.5)) * sc
    reg = m.astype(bool) & (np.hypot(X, Y) < 0.405) & (Y < -0.012)
    nl, lab = cv2.connectedComponents(reg.astype(np.uint8), connectivity=4)
    seed = lab[int(n / 2 + 0.3 / sc), n // 2]
    crown = (lab == seed).astype(np.uint8)
    cs, _ = cv2.findContours(crown, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    filled = np.zeros_like(crown)
    cv2.drawContours(filled, [max(cs, key=cv2.contourArea)], -1, 1, -1)
    sym = ((filled.astype(np.float32) + filled[:, ::-1]) / 2 > 0.5).astype(np.uint8)
    sym = cv2.morphologyEx(sym, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
    cs, _ = cv2.findContours(cv2.GaussianBlur(sym.astype(np.float32), (0, 0), 2.0).__gt__(0.5).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cs, key=cv2.contourArea).reshape(-1, 2).astype(float)
    pts = np.stack([(c[:, 0] + 0.5 - n / 2) * sc, (n / 2 - (c[:, 1] + 0.5)) * sc], 1)
    pts = smooth_closed(resample_closed(pts, 0.006), 2.2)
    ap = cv2.approxPolyDP(pts.astype(np.float32).reshape(-1, 1, 2), 0.0007, True).reshape(-1, 2)
    area = 0.5 * abs(np.dot(ap[:, 0], np.roll(ap[:, 1], -1)) - np.dot(ap[:, 1], np.roll(ap[:, 0], -1)))
    print('crown verts', len(ap), 'area', round(area, 4), 'bbox u', ap[:, 0].min().round(3), ap[:, 0].max().round(3), 'v', ap[:, 1].min().round(3), ap[:, 1].max().round(3))
    json.dump(dict(crown=ap.tolist()), open(os.path.join(OUT, 'crown_canonical.json'), 'w'))
    vis = np.dstack([sym * 255] * 3).astype(np.uint8)
    cv2.polylines(vis, [np.round((ap / sc) + np.array([n / 2, 0])).astype(np.int32).reshape(-1, 1, 2) * np.array([1, 1]) * 0 + np.stack([(ap[:, 0] + ext) / sc, (ext - ap[:, 1]) / sc], 1).astype(np.int32).reshape(-1, 1, 2)], True, (0, 0, 255), 1)
    cv2.imwrite(os.path.join(OUT, 'crown_canonical.png'), vis)


if __name__ == '__main__':
    main()
