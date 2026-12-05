#!/usr/bin/env python3
"""Layover refinement of the perspective camera of the blog photo (green + yellow faces), starting from blog1_camera.json."""
import json
import os
import sys

import cv2
import numpy as np
from scipy import optimize

sys.path.insert(0, os.path.dirname(__file__))
from em_fit import PHOTOS_DEF, Photo, make_cam  # noqa: E402
from layover import HEX, dice, learned_mask, load_mesh, render  # noqa: E402
from photo_geom import OUT  # noqa: E402

DOWN = 2


def main():
    ph = Photo('blog_1', PHOTOS_DEF['blog_1'])
    H, W = ph.im.shape[:2]
    p0 = np.array(json.load(open(os.path.join(OUT, 'blog1_camera.json')))['p'])
    meshes = load_mesh('mesh_solved.json')
    s0 = 0.80
    sm = [dict(family=m['family'], color=m['color'], black=m['black'], V=m['V'] * s0, F=m['F']) for m in meshes]
    x0, y0, x1, y1 = ph.d['roi']
    roi = np.zeros((H, W), bool)
    roi[y0:y1, x0:x1] = True
    cam0 = make_cam(ph, p0)
    _, famr, colr = render(sm, cam0, 1.0, W, H)
    seeds = {}
    for name in ('green', 'yellow'):
        ci = list(HEX.values()).index(name) + 1
        G = learned_mask(ph.im, (colr == ci) & roi)
        seeds[ci] = cv2.resize((G & roi).astype(np.uint8), (W // DOWN, H // DOWN), interpolation=cv2.INTER_NEAREST) > 0

    def score(p):
        cam = make_cam(ph, p)
        # downsample: scale pixel parameters
        from photo_geom import Camera
        cam2 = Camera(cam.R, cam.cx / DOWN, cam.cy / DOWN, None, f=cam.f / DOWN, dist=cam.dist)
        _, _, c = render(sm, cam2, 1.0, W // DOWN, H // DOWN)
        t = 0.0
        for ci, G in seeds.items():
            M = c == ci
            t += dice(M, G) * (2.0 if ci == list(HEX.values()).index('green') + 1 else 1.0)
        return -t / 3.0

    sv = np.array([0.02, 0.02, 0.02, 40.0, 6.0, 6.0, 0.15])
    f0 = score(p0)
    res = optimize.minimize(lambda y: score(p0 + y * sv), np.zeros(7), method='Powell', options=dict(xtol=1e-2, ftol=1e-4, maxfev=260))
    p = p0 + res.x * sv
    print('blog_1 weighted Dice', round(-f0, 4), '->', round(-res.fun, 4), 'p', np.round(p, 3).tolist())
    json.dump(dict(p=p.tolist()), open(os.path.join(OUT, 'blog1_camera_layover.json'), 'w'))


if __name__ == '__main__':
    main()
