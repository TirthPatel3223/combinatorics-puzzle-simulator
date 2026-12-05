#!/usr/bin/env python3
"""
Split the D4-symmetric tile pattern (fit-out/gear-ball/pattern.npz) into the 13 tiles of one face by marker-seeded
watershed, then write one canonical outline per family (centre, bracket, crown, cross) in gnomonic (u, v):

  centre  : rounded square, D4-symmetric
  bracket : the TOP one (0, +0.36), mirror-symmetric about u = 0
  crown   : the TOP one (0, +0.72), mirror-symmetric about u = 0 (half of a 6-tooth edge cog)
  cross   : the TOP-RIGHT one (+0.55, +0.55), symmetric about u = v

    python tools/gear-ball/extract_tiles.py   -> fit-out/gear-ball/tiles_canonical.json (+ preview png)
"""
import json
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from face_pattern import E, NG, unfold  # noqa: E402
from photo_geom import OUT  # noqa: E402

SEEDS = {
    'centre': [(0.0, 0.0)],
    'bracket': [(0.0, 0.36), (0.36, 0.0), (0.0, -0.36), (-0.36, 0.0)],
    'crown': [(0.0, 0.74), (0.74, 0.0), (0.0, -0.74), (-0.74, 0.0)],
    'cross': [(0.58, 0.58), (-0.58, 0.58), (-0.58, -0.58), (0.58, -0.58)],
}


def main(thr=0.5):
    d = np.load(os.path.join(OUT, 'pattern.npz'))
    n = 2 * NG
    P = unfold(d['M'], n).astype(np.float32)
    P = cv2.GaussianBlur(P, (0, 0), 1.0)
    mask = P > thr
    sc = 2 * E / n
    to_px = lambda u, v: (int(round((u + E) / sc - 0.5)), int(round((E - v) / sc - 0.5)))
    markers = np.zeros((n, n), np.int32)
    markers[P < 0.30] = 1
    labels = {}
    k = 2
    for fam, pts in SEEDS.items():
        for (u, v) in pts:
            x, y = to_px(u, v)
            cv2.circle(markers, (x, y), 5, k, -1)
            labels[k] = (fam, u, v)
            k += 1
    img = np.stack([np.uint8(255 * (1 - np.clip(P, 0, 1)))] * 3, -1)
    ws = cv2.watershed(img, markers.copy())
    tiles = []
    vis = np.zeros((n, n, 3), np.uint8)
    rng = np.random.default_rng(2)
    for k, (fam, u, v) in labels.items():
        reg = ((ws == k) & mask).astype(np.uint8)
        # keep the component containing the seed
        nl, lab, st, cen = cv2.connectedComponentsWithStats(reg, connectivity=4)
        x, y = to_px(u, v)
        if lab[y, x] == 0:
            print('seed not in mask', fam, u, v)
            continue
        reg = (lab == lab[y, x]).astype(np.uint8)
        cs, _ = cv2.findContours(reg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        c = max(cs, key=cv2.contourArea).reshape(-1, 2).astype(float)
        poly = [[(px + 0.5) * sc - E, E - (py + 0.5) * sc] for px, py in c]
        tiles.append(dict(family=fam, seed=[u, v], area=float(reg.sum() * sc * sc), polygon=poly))
        vis[reg > 0] = rng.integers(60, 255, 3)
    cv2.imwrite(os.path.join(OUT, 'tiles_ws.png'), vis)
    json.dump(tiles, open(os.path.join(OUT, 'tiles_face.json'), 'w'))
    for t in tiles:
        print(f"{t['family']:8s} seed=({t['seed'][0]:+.2f},{t['seed'][1]:+.2f}) area={t['area']:.4f} n={len(t['polygon'])}")


if __name__ == '__main__':
    main()
