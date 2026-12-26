"""The photos used to fit the Petaminx, and the flattening of a face onto the regular pentagon.

Canonical face: the pentagon at inradius 1 (edge 0.8981), x right, y down on the page, one vertex at the
bottom. `corners` are picked by hand on each photo (original pixels), in the order bottom, left, top left,
top right, right.
"""

import os

import cv2
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PHOTOS = os.path.join(ROOT, 'dev-assets', 'petaminx', 'photos')
OUT = os.path.join(ROOT, 'fit-out', 'petaminx')

EDGE = 0.8981
RC = EDGE / (2 * np.sin(np.pi / 5))
PENT = np.array([[-RC * np.sin(2 * np.pi * k / 5), RC * np.cos(2 * np.pi * k / 5)] for k in range(5)])


def _crop(origin, scale, pts):
    return [(origin[0] + x / scale, origin[1] + y / scale) for x, y in pts]


PHOTO_SET = {
    # ShengShou Petaminx V3, stickerless, white face (speedcubeshop listing)
    'S': dict(file='scs_ss_v3.jpg', corners=_crop((1050, 300), 1.1765, [(403, 825), (14, 490), (217, 40), (737, 48), (855, 545)])),
    # YuXin HuangLong Petaminx, stickerless, white face (kewbz listing, 4000 px)
    'Y': dict(file='kw_yuxin.jpg', corners=_crop((400, 900), 0.4762, [(540, 900), (58, 605), (212, 112), (745, 92), (950, 575)])),
    # YuXin Petaminx, stickerless, gray face (speedcubeshop listing)
    'G': dict(file='scs_yuxin.jpg', corners=_crop((300, 50), 2.1277, [(465, 892), (10, 560), (178, 48), (725, 48), (885, 590)])),
}

N = 1100
SPAN = 1.7
S = N / SPAN
# rectified pixel -> canonical
C = np.array([[1 / S, 0, -N / (2 * S)], [0, 1 / S, -N / (2 * S)], [0, 0, 1.0]])


def load(name):
    return cv2.imread(os.path.join(PHOTOS, PHOTO_SET[name]['file']))


def homography(corners):
    """canonical -> photo"""
    H, _ = cv2.findHomography(PENT, np.array(corners, float))
    return H


def rectify(im, H):
    return cv2.warpPerspective(im, np.linalg.inv(H @ C), (N, N), flags=cv2.INTER_CUBIC)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, cfg in PHOTO_SET.items():
        cv2.imwrite(os.path.join(OUT, f'rect_{name}.png'), rectify(load(name), homography(cfg['corners'])))
