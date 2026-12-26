"""Reference photos of the Gear Mastermorphix and their sticker masks (photos live in the gitignored dev-assets/)."""
import os
import sys

import cv2
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PHOTOS = os.path.join(ROOT, 'dev-assets', 'gear-mastermorphix', 'photos')
OUT = os.path.join(ROOT, 'fit-out', 'gear-mastermorphix')

# hue ranges (OpenCV, 0..180), region of interest, upscale
YEL, BLU, GRN, RED = 'yellow', 'blue', 'green', 'red'
HUE = {YEL: (18, 38), GRN: (48, 92), BLU: (96, 128), RED: (166, 188)}
DEF = {
    'storer': dict(file='storer_GearPyraminx2Photo.jpg', scale=1),
    'mixed': dict(file='storer_Mixed.jpg', scale=1),
    'move': dict(file='storer_Move.jpg', scale=1),
    'cubicle2': dict(file='cubicle_2.jpg', scale=1),
    'cubicle1': dict(file='cubicle_1.jpg', scale=2, roi=(545, 95, 975, 545)),
    'oskar': dict(file='oskar.jpg', scale=2),
}


def load(name):
    d = DEF[name]
    im = cv2.imread(os.path.join(PHOTOS, d['file']))
    if 'roi' in d:
        x0, y0, x1, y1 = d['roi']
        im = im[y0:y1, x0:x1]
    if d['scale'] != 1:
        im = cv2.resize(im, None, fx=d['scale'], fy=d['scale'], interpolation=cv2.INTER_CUBIC)
    return im


def masks(im, smin=95, vmin=70):
    hsv = cv2.cvtColor(cv2.bilateralFilter(im, 5, 25, 5), cv2.COLOR_BGR2HSV).astype(int)
    H, S, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    out = {}
    for c, (lo, hi) in HUE.items():
        h = np.where((hi > 180) & (H < 60), H + 180, H)
        m = ((h >= lo) & (h <= hi) & (S > smin) & (V > vmin)).astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
        n, lab, st, _ = cv2.connectedComponentsWithStats(1 - m, connectivity=4)
        for i in range(1, n):  # fill the logo and highlights
            if st[i, 4] < m.size * 4e-4:
                m[lab == i] = 1
        n, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
        for i in range(1, n):
            if st[i, 4] < m.size * 1.2e-4:
                m[lab == i] = 0
        out[c] = m > 0
    return out


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for n in sys.argv[1:] or DEF:
        im = load(n)
        vis = (im * 0.45 + 140).astype(np.uint8)
        k = 0
        for c, m in masks(im).items():
            nn, lab, st, ce = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=4)
            cs, _ = cv2.findContours(m.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
            cv2.drawContours(vis, cs, -1, (0, 0, 0), 1)
            for i in range(1, nn):
                print(n, k, c, st[i, 4], np.round(ce[i], 1).tolist())
                cv2.putText(vis, str(k), tuple(np.round(ce[i] - [8, -5]).astype(int)), 0, 0.55, (0, 0, 200), 2)
                k += 1
        cv2.imwrite(f'{OUT}/comp_{n}.png', vis)
