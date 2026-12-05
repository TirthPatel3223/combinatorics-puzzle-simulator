#!/usr/bin/env python3
"""
Build the D4-symmetric tile pattern of one Gear Ball face (gnomonic plane) from the face-on green face of the blog photo
and label its connected components (centre, 4 brackets, 4 crowns, 4 crosses).

    python tools/gear-ball/face_pattern.py      # -> fit-out/gear-ball/pattern_full.png, pattern_labels.png, pattern.npz
"""
import json
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from consensus import photo_samples  # noqa: E402
from em_fit import PHOTOS_DEF, Photo, make_cam  # noqa: E402
from photo_geom import OUT, fold_d4  # noqa: E402

E = 1.05      # half extent of the gnomonic image
NG = 420      # cells over [0, E] in the folded domain


def folded_pattern(cmin=0.5, vmin=-0.28):
    ph = Photo('blog_1', PHOTOS_DEF['blog_1'])
    p = np.array(json.load(open(os.path.join(OUT, 'blog1_camera.json')))['p'])
    cam = make_cam(ph, p)
    ys, xs, face, u, v, c, tl = photo_samples(ph.im, cam, 1.0, cmin=cmin, step=1)
    x0, y0, x1, y1 = ph.d['roi']
    m = (face == 4) & (v > vmin) & (xs >= x0) & (xs < x1) & (ys >= y0) & (ys < y1) & (np.abs(u) < E) & (np.abs(v) < E)
    u, v, tl, c = u[m], v[m], tl[m].astype(float), c[m]
    a, b = fold_d4(u, v)
    ia = np.minimum((a / E * NG).astype(int), NG - 1)
    ib = np.minimum((b / E * NG).astype(int), NG - 1)
    num = np.zeros((NG, NG))
    den = np.zeros((NG, NG))
    np.add.at(num, (ia, ib), c ** 2 * tl)
    np.add.at(den, (ia, ib), c ** 2)
    return num, den


def unfold(M, n):
    g = (np.arange(n) + 0.5) / n * 2 * E - E
    uu, vv = np.meshgrid(g, -g)
    a = np.maximum(np.abs(uu), np.abs(vv))
    b = np.minimum(np.abs(uu), np.abs(vv))
    ia = np.minimum((a / E * NG).astype(int), NG - 1)
    ib = np.minimum((b / E * NG).astype(int), NG - 1)
    return M[ia, ib]


if __name__ == '__main__':
    num, den = folded_pattern()
    # fill unobserved cells by diffusing from neighbours (small holes only)
    obs = den > 0.5
    M = np.where(obs, num / np.maximum(den, 1e-9), 0.0)
    SIG = float(os.environ.get('SIG', '0.7'))
    blur = cv2.GaussianBlur(M, (0, 0), SIG)
    wb = cv2.GaussianBlur(obs.astype(float), (0, 0), SIG)
    Ms = np.where(wb > 0.05, blur / np.maximum(wb, 1e-9), 0.0)
    n = 2 * NG
    full = unfold(Ms, n)
    obs_full = unfold(obs.astype(float), n)
    np.savez(os.path.join(OUT, 'pattern.npz'), M=Ms, obs=obs)
    cv2.imwrite(os.path.join(OUT, 'pattern_full.png'), (full * 255).astype(np.uint8))
    THR = float(os.environ.get('THR', '0.5'))
    mask = (full > THR).astype(np.uint8)
    nl, lab, st, cen = cv2.connectedComponentsWithStats(mask, connectivity=4)
    scale = 2 * E / n
    rows = []
    for i in range(1, nl):
        area = st[i, cv2.CC_STAT_AREA] * scale * scale
        if area < 0.002:
            continue
        cx, cy = (cen[i][0] + 0.5) * scale - E, E - (cen[i][1] + 0.5) * scale
        rows.append((i, area, cx, cy))
    rows.sort(key=lambda r: (round(abs(r[3]), 1), r[2]))
    print('components (id, area, centroid u,v):')
    for r in rows:
        print(f'  {r[0]:3d} area {r[1]:.4f} c=({r[2]:+.3f},{r[3]:+.3f})')
    print(len(rows), 'components; observed fraction of folded domain', round(float(obs[np.arange(NG)[:, None] >= np.arange(NG)[None, :]].mean()), 3))
    vis = cv2.cvtColor((full * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)
    rng = np.random.default_rng(3)
    for r in rows:
        col = [int(x) for x in rng.integers(60, 255, 3)]
        vis[lab == r[0]] = col
        cv2.putText(vis, str(r[0]), (int((r[2] + E) / (2 * E) * n) - 8, int((E - r[3]) / (2 * E) * n) + 5),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 0), 1)
    cv2.imwrite(os.path.join(OUT, 'pattern_labels.png'), vis)
