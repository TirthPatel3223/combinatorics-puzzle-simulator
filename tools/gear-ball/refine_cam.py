#!/usr/bin/env python3
"""
Layover-based camera refinement for the orthographic studio photos: tune (rotation, centre, scale, model scale) so the
rendered Gear Ball tile masks best match the photo's colour masks (Dice summed over the colours visible).

    python -I tools/gear-ball/refine_cam.py pm_main
"""
import json
import os
import sys

import cv2
import numpy as np
from scipy import optimize

sys.path.insert(0, os.path.dirname(__file__))
from em_fit import PHOTOS_DEF, Photo  # noqa: E402
from layover import HEX, dice, learned_mask, load_mesh, render  # noqa: E402
from photo_geom import OUT, Camera, rodrigues  # noqa: E402


def score(p, ph, meshes, R0, H, W, seeds, down=2):
    rv, cx, cy, sc = p[0:3], p[3], p[4], p[5]
    cam = Camera(rodrigues(rv) @ R0, cx / down, cy / down, sc / down)
    rgb, famr, colr = render(meshes, cam, 1.0, W // down, H // down)
    tot, n = 0.0, 0
    for ci, G in seeds.items():
        M = colr == ci
        if M.sum() < 100:
            continue
        tot += dice(M, G)
        n += 1
    return -tot / max(1, n)


def main(name):
    ph = Photo(name, PHOTOS_DEF[name])
    sc = json.load(open(os.path.join(OUT, 'cameras_selfconsistency.json')))[name]
    R0 = np.array(sc['R'])
    H, W = ph.im.shape[:2]
    meshes = load_mesh('mesh_solved.json')
    # initial render with the stored camera to learn the per-colour hue masks
    cam0 = Camera(R0, sc['cx'], sc['cy'], sc['rpx'])
    s0 = 0.80
    _, famr, colr = render(meshes, cam0, s0, W, H)
    down = 2
    seeds = {}
    for k, c in enumerate(HEX.keys()):
        G = learned_mask(ph.im, colr == k + 1)
        if G is not None and (colr == k + 1).sum() > 3000:
            seeds[k + 1] = cv2.resize(G.astype(np.uint8), (W // down, H // down), interpolation=cv2.INTER_NEAREST) > 0
    sm = [dict(family=m['family'], color=m['color'], black=m['black'], V=m['V'] * s0, F=m['F']) for m in meshes]
    p0 = np.array([0, 0, 0, sc['cx'], sc['cy'], sc['rpx']], float)
    f0 = score(p0, ph, sm, R0, H, W, seeds, down)
    scale_vec = np.array([0.02, 0.02, 0.02, 4.0, 4.0, 6.0])
    res = optimize.minimize(lambda y: score(p0 + y * scale_vec, ph, sm, R0, H, W, seeds, down), np.zeros(6), method='Powell',
                            options=dict(xtol=1e-2, ftol=1e-4, maxfev=220))
    p = p0 + res.x * scale_vec
    print(name, 'mean Dice', round(-f0, 4), '->', round(-res.fun, 4), 'params', np.round(p, 3).tolist())
    json.dump(dict(p=p.tolist(), R0=R0.tolist(), s0=s0, dice=-res.fun), open(os.path.join(OUT, f'refined_{name}.json'), 'w'))


if __name__ == '__main__':
    main(sys.argv[1])
