#!/usr/bin/env python3
"""Per-colour and per-family layover Dice on the three photos with the fitted cameras (see layover.py)."""
import json
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from em_fit import PHOTOS_DEF, Photo, make_cam  # noqa: E402
from layover import FAMILIES, HEX, dice, learned_mask, load_mesh, render  # noqa: E402
from photo_geom import OUT, Camera, rodrigues  # noqa: E402


def report(name, cam, s0, meshes):
    ph = Photo(name, PHOTOS_DEF[name])
    H, W = ph.im.shape[:2]
    rgb, famr, colr = render(meshes, cam, s0, W, H)
    x0, y0, x1, y1 = ph.d.get('roi', (0, 0, W, H))
    roi = np.zeros((H, W), bool)
    roi[y0:y1, x0:x1] = True
    fam, col = {}, {}
    for k, c in enumerate(HEX.values()):
        M = (colr == k + 1) & roi
        if M.sum() < 3000:
            continue
        G = learned_mask(ph.im, M)
        if G is None:
            continue
        col[c] = dice(M, G & roi)
        for f, fn in enumerate(FAMILIES):
            Mf = (famr == f + 1) & M
            if Mf.sum() < 300:
                continue
            other = M & ~Mf
            win = cv2.dilate(Mf.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
            Gf = G & win & ~cv2.erode(other.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)
            fam.setdefault(fn, []).append(dice(Mf, Gf))
    print(f'{name:8s} colours', {k: round(v, 3) for k, v in col.items()})
    print(f'{"":8s} families', {k: round(float(np.mean(v)), 3) for k, v in fam.items()}, flush=True)
    return rgb


if __name__ == '__main__':
    meshes = load_mesh(sys.argv[1] if len(sys.argv) > 1 else 'mesh_solved.json')
    for name in ('pm_main', 'pm_9850'):
        r = json.load(open(os.path.join(OUT, f'refined_{name}.json')))
        p = np.array(r['p'])
        rgb = report(name, Camera(rodrigues(p[0:3]) @ np.array(r['R0']), p[3], p[4], p[5]), r['s0'], meshes)
    ph = Photo('blog_1', PHOTOS_DEF['blog_1'])
    for fn in ('blog1_camera.json', 'blog1_camera_layover.json'):
        cam = make_cam(ph, np.array(json.load(open(os.path.join(OUT, fn)))['p']))
        print(fn)
        report('blog_1', cam, 0.8, meshes)
