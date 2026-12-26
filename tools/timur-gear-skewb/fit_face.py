"""Joint fit of the face's outlines to the sticker masks of six solved-face frames of two copies of the puzzle.

Every photo has its own homography (four corner offsets, held near the picks) and its own slack of the sun and the two
pronged gears; the outlines are shared. rk221 and mw1398 can be left out (--hold) and scored afterwards.
Usage: python fit_face.py <out dir of rectify.py> [--hold a,b]
"""
import json
import sys
import cv2
import numpy as np
from scipy.optimize import least_squares
from rectify import PHOTOS, PX, PAD
from shapes import NAMES, START, stickers

N = 400  # pixels over the face while fitting
hold = sys.argv[sys.argv.index('--hold') + 1].split(',') if '--hold' in sys.argv else []
D = sys.argv[1]
SRC = {k: cv2.imread(f'{D}/{k}_mask.png', 0) for k in PHOTOS}
COV = {k: cv2.imread(f'{D}/{k}_cover.png', 0) for k in PHOTOS}
for k, r in {'mw1397': (580, 660, 640, 720), 'mw1398': (560, 540, 660, 620)}.items():  # the mouse pointer
    COV[k][r[1]:r[3], r[0]:r[2]] = 0


def raster(shapes, only=None):
    im = np.zeros((N, N), np.uint8)
    for k, ps in shapes.items():
        if only and k != only:
            continue
        for p in ps:
            for q in getattr(p, 'geoms', [p]):
                if q.is_empty:
                    continue
                c = (np.asarray(q.exterior.coords) + 1) * N / 2 - 0.5
                cv2.fillPoly(im, [np.round(c * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    return im


def warp(img, off):
    a, b = PAD, PAD + PX
    s = np.float32([(a, a), (b, a), (b, b), (a, b)]) + np.float32(off).reshape(4, 2) * PX / 2
    H = cv2.getPerspectiveTransform(s, np.float32([(0, 0), (N, 0), (N, N), (0, N)]))
    return cv2.warpPerspective(img, H, (N, N), flags=cv2.INTER_LINEAR)


blur = lambda a: cv2.GaussianBlur(a.astype(np.float32) / 255, (0, 0), 2.5)
margin = lambda x, k: x[28] if k.startswith('mw') else x[29]


def pic(k, off):
    c = warp(COV[k], off) > 250
    return blur(warp(SRC[k], off)), c


def res_photo(q, k, x):
    a, c = pic(k, q[:8])
    b = blur(raster(stickers(x, margin(x, k), q[8] * 57.3, (q[9] * 57.3, q[10] * 57.3))))
    return np.r_[((a - b) * c)[::2, ::2].ravel(), 12 * q[:8], 6 * q[8:]]


def register(k, q, x, n):
    # shifted by one, so that a relative step works at zero
    return least_squares(lambda p: res_photo(p - 1, k, x), q + 1, diff_step=4e-3, x_scale=0.01, max_nfev=n, loss='soft_l1', f_scale=0.3).x - 1


def dice(a, b, c):
    a, b = (a > 0.5) & c, (b > 0.5) & c
    return 2 * (a & b).sum() / max(1, a.sum() + b.sum())


if __name__ == '__main__':
    x = START.copy()
    Q = {k: np.zeros(11) for k in PHOTOS}
    use = [k for k in PHOTOS if k not in hold]
    for it in range(6):
        for k in use:
            Q[k] = register(k, Q[k], x, 12)
        data = {k: pic(k, Q[k][:8]) for k in use}

        def res(x):
            out = [(x - START) * 1.5]
            for k in use:
                q = Q[k]
                b = blur(raster(stickers(x, margin(x, k), q[8] * 57.3, (q[9] * 57.3, q[10] * 57.3))))
                out.append(((data[k][0] - b) * data[k][1])[::2, ::2].ravel())
            return np.concatenate(out)

        s = least_squares(res, x, diff_step=2e-3, x_scale=np.maximum(np.abs(START), 0.03), max_nfev=6)
        x = s.x
        print(it, round(2 * s.cost, 1), flush=True)
    for k in hold:
        Q[k] = register(k, Q[k], x, 40)
    print({n: round(float(v), 4) for n, v in zip(NAMES, x)})
    tiles = []
    for k in PHOTOS:
        q = Q[k]
        a, c = pic(k, q[:8])
        sh = stickers(x, margin(x, k), q[8] * 57.3, (q[9] * 57.3, q[10] * 57.3))
        b = blur(raster(sh))
        fam = {}
        near = lambda f: cv2.dilate(raster(sh, f), np.ones((17, 17))) > 0
        for f in sh:
            fam[f] = round(float(dice(a, blur(raster(sh, f)), c & near(f))), 3)
        print(k, 'held out' if k in hold else 'fit', 'Dice', round(float(dice(a, b, c)), 4), fam, 'slack deg', np.round(q[8:] * 57.3, 1), 'corners', np.round(q[:8], 3))
        f = warp(cv2.imread(f'{D}/{k}_flat.png'), q[:8])
        f = cv2.resize(f, None, fx=2, fy=2)
        for ps in sh.values():
            for p in ps:
                cv2.polylines(f, [np.round((np.asarray(p.exterior.coords) + 1) * N * 16).astype(np.int32)], True, (0, 0, 255) if k != 'rk221' else (0, 255, 0), 1, cv2.LINE_AA, 4)
        tiles.append(f)
    cv2.imwrite(f'{D}/fit_face.png', np.vstack([np.hstack(tiles[:3]), np.hstack(tiles[3:])]))
    json.dump({'names': NAMES, 'x': x.tolist(), 'q': {k: v.tolist() for k, v in Q.items()}, 'hold': hold}, open(f'{D}/fit_face.json', 'w'), indent=1)
