#!/usr/bin/env python3
"""
Consensus face pattern of Meffert's Gear Ball tiles in the gnomonic face plane, from several fitted cameras.

    python tools/gear-ball/consensus.py            # builds fit-out/gear-ball/consensus.npz + preview PNGs

The pattern is D4-folded (rotations + mirrors of the face square) into the fundamental domain 0 <= b <= a <= LIM and
unfolded again to a full face P(u, v). `predict()` renders the pattern through a camera so a photo's own tile mask can
be compared with it (Dice), which is also the objective for refining the camera (EM loop).
"""
import json
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from photo_geom import OUT, PHOTOS, Camera, fold_d4, gnomonic, tile_mask_bgr  # noqa: E402

LIM = 1.04      # gnomonic extent covered by the pattern (cube-face half width is 1)
NG = 208        # grid cells per axis of the folded domain


def load_photo(rec):
    return cv2.imread(os.path.join(PHOTOS, rec['dir'], rec['file']))


def photo_samples(im, cam, rsphere=1.0, cmin=0.35, step=1):
    """Tile-mask samples of a photo back-projected to the sphere: (a, b, tile, weight, face) per pixel."""
    tile = tile_mask_bgr(im)
    H, W = tile.shape
    ys, xs = np.mgrid[0:H:step, 0:W:step]
    ys, xs = ys.ravel(), xs.ravel()
    xy = np.stack([xs, ys], 1).astype(float) + 0.5
    pm, ok = cam.back_project(xy, rsphere)
    ys, xs, pm = ys[ok], xs[ok], pm[ok]
    c = cam.view_cos(pm)
    k = c > cmin
    ys, xs, pm, c = ys[k], xs[k], pm[k], c[k]
    face, u, v = gnomonic(pm)
    return ys, xs, face, u, v, c, tile[ys, xs]


def accumulate(samples_list, power=2.0):
    num = np.zeros((NG, NG))
    den = np.zeros((NG, NG))
    for (ys, xs, face, u, v, c, tl) in samples_list:
        a, b = fold_d4(u, v)
        m = a < LIM
        ia = np.minimum((a[m] / LIM * NG).astype(int), NG - 1)
        ib = np.minimum((b[m] / LIM * NG).astype(int), NG - 1)
        w = c[m] ** power
        np.add.at(num, (ia, ib), w * tl[m])
        np.add.at(den, (ia, ib), w)
    return num, den


def folded_to_full(M, n=2 * NG):
    """Unfold the D4 fundamental-domain image M[ia, ib] (a rows, b cols) to a full face image [-LIM, LIM]^2 (v down)."""
    g = (np.arange(n) + 0.5) / n * 2 * LIM - LIM
    uu, vv = np.meshgrid(g, -g)
    a = np.maximum(np.abs(uu), np.abs(vv))
    b = np.minimum(np.abs(uu), np.abs(vv))
    ia = np.minimum((a / LIM * NG).astype(int), NG - 1)
    ib = np.minimum((b / LIM * NG).astype(int), NG - 1)
    return M[ia, ib]


def predict(P_full, cam, shape, rsphere=1.0, cmin=0.35):
    """Render the face pattern P_full (full-face, prob. image) through `cam`; returns (prob, validmask)."""
    H, W = shape
    ys, xs = np.mgrid[0:H, 0:W]
    ys, xs = ys.ravel(), xs.ravel()
    xy = np.stack([xs, ys], 1).astype(float) + 0.5
    pm, ok = cam.back_project(xy, rsphere)
    pred = np.zeros(H * W)
    valid = np.zeros(H * W, bool)
    idx = np.nonzero(ok)[0]
    pmv = pm[ok]
    c = cam.view_cos(pmv)
    k = c > cmin
    idx, pmv = idx[k], pmv[k]
    face, u, v = gnomonic(pmv)
    n = P_full.shape[0]
    iu = np.clip(((u + LIM) / (2 * LIM) * n).astype(int), 0, n - 1)
    iv = np.clip(((LIM - v) / (2 * LIM) * n).astype(int), 0, n - 1)
    inside = (np.abs(u) < 1.0) & (np.abs(v) < 1.0)
    pred[idx] = P_full[iv, iu]
    valid[idx] = inside
    return pred.reshape(H, W), valid.reshape(H, W)


def dice(pred_bin, truth, valid):
    p, t = pred_bin[valid], truth[valid]
    return 2.0 * np.sum(p & t) / max(1, np.sum(p) + np.sum(t))


if __name__ == '__main__':
    cams = json.load(open(os.path.join(OUT, 'cameras.json')))
    photos = {'pm_main': dict(dir='retail', file='pm_main.jpg'), 'pm_9850': dict(dir='retail', file='pm_9850.jpg')}
    S = []
    for name, rec in photos.items():
        c = cams[name]
        cam = Camera(np.array(c['R']), c['cx'], c['cy'], c['rpx'])
        S.append(photo_samples(load_photo(rec), cam))
    num, den = accumulate(S)
    M = np.where(den > 1e-6, num / np.maximum(den, 1e-6), 0.0)
    np.savez(os.path.join(OUT, 'consensus_stage1.npz'), M=M, den=den)
    full = folded_to_full(M)
    cv2.imwrite(os.path.join(OUT, 'consensus_stage1.png'), (full * 255).astype(np.uint8))
    P = full > 0.5
    for name, rec in photos.items():
        c = cams[name]
        cam = Camera(np.array(c['R']), c['cx'], c['cy'], c['rpx'])
        im = load_photo(rec)
        pred, valid = predict(full, cam, im.shape[:2])
        tl = tile_mask_bgr(im)
        print(name, 'Dice', round(dice(pred > 0.5, tl, valid), 4), 'valid px', int(valid.sum()))
