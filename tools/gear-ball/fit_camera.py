#!/usr/bin/env python3
"""
Fit an orthographic camera to each corner-on studio photo of Meffert's Gear Ball by *self-consistency*:
back-project the coloured-tile mask onto a sphere, fold every visible cube face into the D4 fundamental domain of
its gnomonic plane, and optimise the camera so that the faces agree with each other (the three faces of one photo are
three independent looks at the same face pattern).

    python tools/gear-ball/fit_camera.py            # fits pm_main + pm_9850, writes fit-out/gear-ball/cameras.json
"""
import json
import os
import sys

import cv2
import numpy as np
from scipy import optimize

sys.path.insert(0, os.path.dirname(__file__))
from photo_geom import (OUT, PHOTOS, Camera, FACE_NAMES, fold_d4, gnomonic, look_rotation,  # noqa: E402
                        rodrigues, tile_mask_bgr)

NB = 40  # bins per axis in the folded domain


def folded_hists(cam, rpx, tile, ys, xs, view_cos_min=0.42):
    """Per-face (tile count, all count) histograms over the D4-folded gnomonic domain."""
    xy = np.stack([xs, ys], 1).astype(float) + 0.5
    pm, ok = cam.back_project(xy, 1.0)
    pm, tl = pm[ok], tile[ys[ok], xs[ok]]
    c = cam.view_cos(pm)
    keep = c > view_cos_min
    pm, tl = pm[keep], tl[keep]
    face, u, v = gnomonic(pm)
    a, b = fold_d4(u, v)
    inside = a < 1.0
    face, a, b, tl = face[inside], a[inside], b[inside], tl[inside]
    ia = np.minimum((a * NB).astype(int), NB - 1)
    ib = np.minimum((b * NB).astype(int), NB - 1)
    out = {}
    for f in np.unique(face):
        m = face == f
        if m.sum() < 800:
            continue
        allc = np.zeros((NB, NB))
        tc = np.zeros((NB, NB))
        np.add.at(allc, (ia[m], ib[m]), 1)
        np.add.at(tc, (ia[m], ib[m]), tl[m].astype(float))
        out[int(f)] = (tc, allc)
    return out


BOUNDS = np.array([0.14, 0.14, 0.14, 18.0, 14.0, 14.0])  # |delta| limits around the init (rad, rad, rad, px, px, px)


def objective(params, R0, tile, ys, xs, ret=False):
    pen = 40.0 * float(np.sum(np.maximum(0.0, np.abs(params - X0_REF) - BOUNDS) ** 2 / BOUNDS ** 2))
    dv = params[0:3]
    rpx, cx, cy = params[3], params[4], params[5]
    R = rodrigues(dv) @ R0
    cam = Camera(R, cx, cy, rpx)  # ortho: scale px per unit of sphere radius (sphere radius 1)
    H = folded_hists(cam, rpx, tile, ys, xs)
    if len(H) < 2:
        return 1e3
    faces = sorted(H)
    fr = np.stack([np.where(H[f][1] >= 6, H[f][0] / np.maximum(H[f][1], 1), np.nan) for f in faces])
    w = np.stack([(H[f][1] >= 6).astype(float) for f in faces])
    cnt = w.sum(0)
    mean = np.nansum(fr, 0) / np.maximum(cnt, 1)
    var = np.nansum(np.where(w > 0, (fr - mean) ** 2, 0), 0)
    obs = cnt >= 2
    if obs.sum() < 50:
        return 1e3
    score = float(var[obs].sum() / obs.sum()) + pen
    if ret:
        return score, mean, cnt, faces
    return score


X0_REF = np.zeros(6)


def fit_photo(name, view_dir, up_hint, r0, c0):
    im = cv2.imread(os.path.join(PHOTOS, 'retail', name + '.jpg'))
    tile = tile_mask_bgr(im)
    ys, xs = np.nonzero(np.ones(tile.shape, bool))
    sel = np.ones(len(ys), bool)
    # restrict to a disc around the sphere to keep numpy light
    sel &= (xs - c0[0]) ** 2 + (ys - c0[1]) ** 2 < (r0 * 1.02) ** 2
    ys, xs = ys[sel], xs[sel]
    R0 = look_rotation(view_dir, up_hint)
    global X0_REF
    x0 = np.array([0, 0, 0, r0, c0[0], c0[1]], float)
    X0_REF = x0.copy()
    best = None
    for tag, x_init in (('init', x0),):
        res = optimize.minimize(objective, x_init, args=(R0, tile, ys, xs), method='Powell',
                                options=dict(xtol=1e-3, ftol=1e-6, maxiter=6000, maxfev=6000))
        res2 = optimize.minimize(objective, res.x, args=(R0, tile, ys, xs), method='Nelder-Mead',
                                 options=dict(xatol=1e-3, fatol=1e-8, maxiter=2500, initial_simplex=None))
        r = res2 if res2.fun < res.fun else res
        if best is None or r.fun < best.fun:
            best = r
    p = best.x
    R = rodrigues(p[0:3]) @ R0
    print(f'{name}: score {best.fun:.5f} (init {objective(x0, R0, tile, ys, xs):.5f}) rpx={p[3]:.1f} c=({p[4]:.1f},{p[5]:.1f})')
    return dict(R=R.tolist(), rpx=float(p[3]), cx=float(p[4]), cy=float(p[5]), score=float(best.fun)), R0


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    cams = {}
    # pm_main: corner U,F,L  = (-1,1,1) toward viewer, green (F=+Z) at the top of the picture
    cams['pm_main'], _ = fit_photo('pm_main', (-1, 1, 1), (0, 0, 1), 290.0, (320.0, 312.0))
    # pm_9850: opposite corner D,B,R = (1,-1,-1); blue (B=-Z) at the top
    cams['pm_9850'], _ = fit_photo('pm_9850', (1, -1, -1), (0, 0, -1), 290.0, (320.0, 312.0))
    json.dump(cams, open(os.path.join(OUT, 'cameras.json'), 'w'), indent=1)
