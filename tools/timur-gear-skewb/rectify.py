"""Rectify the solved-face frames onto the canonical face and cut out their stickers.

Face frame: x right, y down, [-1, 1] over the cube's own edge, PX pixels wide. The pronged corners go to
(1,-1) and (-1,1) (top right, bottom left), the tall ones to (-1,-1) and (1,1).
Usage: python rectify.py <frames dir> <out dir>
"""
import sys
import cv2
import numpy as np

PX, PAD = 640, 40
# corner picks on the outer plastic: top-left (tall), top-right (pronged), bottom-right (tall), bottom-left (pronged)
PHOTOS = {
    'mw1499': [(203, 68), (918, 136), (891, 862), (150, 812)],
    'mw1398': [(207, 632), (672, 43), (1215, 580), (778, 1079)],
    'mw1397': [(130, 495), (560, -62), (1155, 440), (663, 1020)],
    'rk219': [(828, 281), (771, 965), (85, 971), (106, 226)],
    'rk217': [(467, 156), (967, 513), (598, 981), (110, 542)],
    'rk221': [(640, 110), (913, 648), (418, 1027), (50, 490)],
}


def dst():
    a, b = PAD, PAD + PX
    return np.float32([(a, a), (b, a), (b, b), (a, b)])


def mask_of(name, img):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    if name.startswith('mw'):  # white stickers on black plastic
        m = (hsv[..., 2] > 140).astype(np.uint8)
    else:  # coloured stickers on white plastic
        m = ((hsv[..., 1] > 120) & (hsv[..., 2] > 90)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    # the maker's print leaves holes in two stickers
    inv = cv2.connectedComponentsWithStats(1 - m, connectivity=4)
    for i in range(1, inv[0]):
        if inv[2][i, cv2.CC_STAT_AREA] < 1500:
            m[inv[1] == i] = 1
    return m


if __name__ == '__main__':
    src, out = sys.argv[1:3]
    tiles = []
    for name, pts in PHOTOS.items():
        img = cv2.imread(f'{src}/{name}.png')
        H = cv2.getPerspectiveTransform(np.float32(pts), dst())
        S = PX + 2 * PAD
        flat = cv2.warpPerspective(img, H, (S, S), flags=cv2.INTER_CUBIC)
        cover = cv2.warpPerspective(np.full(img.shape[:2], 255, np.uint8), H, (S, S))
        m = mask_of(name, flat)
        cv2.imwrite(f'{out}/{name}_flat.png', flat)
        cv2.imwrite(f'{out}/{name}_mask.png', m * 255)
        cv2.imwrite(f'{out}/{name}_cover.png', cover)
        o = flat.copy()
        cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        cv2.drawContours(o, cs, -1, (255, 0, 255), 1)
        cv2.rectangle(o, (PAD, PAD), (PAD + PX, PAD + PX), (0, 255, 255), 1)
        cv2.putText(o, name, (5, 25), 0, 0.8, (0, 0, 255), 2)
        tiles.append(o)
    cv2.imwrite(f'{out}/rectified.png', np.vstack([np.hstack(tiles[:3]), np.hstack(tiles[3:])]))
