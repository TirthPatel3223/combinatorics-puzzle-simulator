#!/usr/bin/env python3
"""
EM loop: refine every photo camera against the consensus face pattern, then re-estimate the consensus.

    python tools/gear-ball/em_fit.py [--iters 4]

Writes fit-out/gear-ball/cameras.json (all photos), consensus.npz / consensus.png and prints per-photo Dice.
"""
import argparse
import json
import os
import sys

import cv2
import numpy as np
from scipy import optimize

sys.path.insert(0, os.path.dirname(__file__))
from consensus import (LIM, NG, accumulate, dice, folded_to_full, load_photo, photo_samples)  # noqa: E402
from photo_geom import OUT, Camera, gnomonic, look_rotation, rodrigues, tile_mask_bgr  # noqa: E402

PHOTOS_DEF = {
    # ortho studio shots, corner-on
    'pm_main': dict(dir='retail', file='pm_main.jpg', kind='ortho', view=(-1, 1, 1), up=(0, 0, 1)),
    'pm_9850': dict(dir='retail', file='pm_9850.jpg', kind='ortho', view=(1, -1, -1), up=(0, 0, -1)),
    # perspective table shot, near face-on to green (F = +Z), yellow (U = +Y) on top
    'blog_1': dict(dir='blog', file='gearball_blog_1.jpg', kind='persp', view=(0.0, 0.42, 0.91), up=(0, 1, 0),
                   c0=(965.0, 560.0), f0=1900.0, dist0=5.8, roi=(520, 60, 1420, 1000)),
}


class Photo:
    def __init__(self, name, d):
        self.name, self.d = name, d
        self.im = load_photo(d)
        self.tile = tile_mask_bgr(self.im)
        H, W = self.tile.shape
        x0, y0, x1, y1 = d.get('roi', (0, 0, W, H))
        ys, xs = np.mgrid[y0:y1:2, x0:x1:2]
        self.ys, self.xs = ys.ravel(), xs.ravel()
        self.xy = np.stack([self.xs, self.ys], 1).astype(float) + 0.5
        self.t = self.tile[self.ys, self.xs].astype(float)
        self.R0 = look_rotation(d['view'], d['up'])


def make_cam(ph, p):
    R = rodrigues(p[0:3]) @ ph.R0
    if ph.d['kind'] == 'ortho':
        return Camera(R, p[4], p[5], p[3])
    return Camera(R, p[4], p[5], None, f=p[3], dist=p[6])


def init_params(ph):
    d = ph.d
    if d['kind'] == 'ortho':
        return np.array([0, 0, 0, 290.0, 320.0, 312.0])
    return np.array([0, 0, 0, d['f0'], d['c0'][0], d['c0'][1], d['dist0']])


def bounds_of(ph):
    if ph.d['kind'] == 'ortho':
        return np.array([0.14, 0.14, 0.14, 18.0, 14.0, 14.0])
    return np.array([0.30, 0.30, 0.30, 500.0, 90.0, 90.0, 1.8])


def lookup(P_full, u, v):
    n = P_full.shape[0]
    iu = np.clip(((u + LIM) / (2 * LIM) * n).astype(int), 0, n - 1)
    iv = np.clip(((LIM - v) / (2 * LIM) * n).astype(int), 0, n - 1)
    return P_full[iv, iu]


def loss(p, ph, P_full, p0, bnd, cmin=0.35, detail=False):
    cam = make_cam(ph, p)
    pm, ok = cam.back_project(ph.xy, 1.0)
    err = np.full(len(ph.xy), 0.25)
    idx = np.nonzero(ok)[0]
    pmv = pm[ok]
    c = cam.view_cos(pmv)
    k = c > cmin
    idx, pmv = idx[k], pmv[k]
    face, u, v = gnomonic(pmv)
    inside = (np.abs(u) < 1.0) & (np.abs(v) < 1.0)
    idx, u, v = idx[inside], u[inside], v[inside]
    pred = lookup(P_full, u, v)
    err[idx] = (pred - ph.t[idx]) ** 2
    pen = 40.0 * float(np.sum(np.maximum(0.0, np.abs(p - p0) - bnd) ** 2 / bnd ** 2))
    val = float(err.mean() + pen * 1e-3)
    if detail:
        return val, idx, pred
    return val


def refine(ph, P_full, p_start):
    p0 = init_params(ph)
    bnd = bounds_of(ph)
    sc = bnd / 6.0

    def g(y):
        return loss(p_start + y * sc, ph, P_full, p0, bnd)

    best_y, best_f = np.zeros_like(p_start), g(np.zeros_like(p_start))
    for _ in range(2):
        res = optimize.minimize(g, best_y, method='Powell',
                                options=dict(xtol=2e-3, ftol=1e-8, maxiter=3000, maxfev=2600))
        if res.fun < best_f - 1e-9:
            best_y, best_f = res.x, res.fun
        else:
            break
    return p_start + best_y * sc, best_f


def seed_filter(face, u, v, c):
    """Seed pattern: green face of the near face-on blog photo only (clean, little parallax)."""
    return (face == 4) & (c > 0.55) & (v > -0.28)


def consensus_of(photos, params, seed_only=None):
    S = []
    for ph in photos:
        cam = make_cam(ph, params[ph.name])
        d = ph.d
        ys, xs, face, u, v, c, tl = photo_samples(ph.im, cam, 1.0, cmin=0.35, step=2)
        if 'roi' in d:
            x0, y0, x1, y1 = d['roi']
            m = (xs >= x0) & (xs < x1) & (ys >= y0) & (ys < y1)
            ys, xs, face, u, v, c, tl = ys[m], xs[m], face[m], u[m], v[m], c[m], tl[m]
        if seed_only is not None:
            if ph.name != seed_only:
                continue
            m = seed_filter(face, u, v, c)
            ys, xs, face, u, v, c, tl = ys[m], xs[m], face[m], u[m], v[m], c[m], tl[m]
        S.append((ys, xs, face, u, v, c, tl))
    num, den = accumulate(S)
    M = np.where(den > 1e-6, num / np.maximum(den, 1e-6), 0.0)
    return M, den


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--iters', type=int, default=4)
    ap.add_argument('--photos', default='pm_main,pm_9850,blog_1')
    a = ap.parse_args()
    names = a.photos.split(',')
    photos = [Photo(n, PHOTOS_DEF[n]) for n in names]
    saved = json.load(open(os.path.join(OUT, 'cameras.json'))) if os.path.exists(os.path.join(OUT, 'cameras.json')) else {}
    params = {}
    for ph in photos:
        params[ph.name] = init_params(ph)
        if ph.name in ('pm_main', 'pm_9850') and ph.name in saved and 'p' in saved[ph.name]:
            params[ph.name] = np.array(saved[ph.name]['p'])
    # pm cameras start from the self-consistency fit (cameras_selfconsistency.json)
    sc = json.load(open(os.path.join(OUT, 'cameras_selfconsistency.json')))
    for ph in photos:
        if ph.name in sc:
            R = np.array(sc[ph.name]['R'])
            rv, _ = cv2.Rodrigues(R @ ph.R0.T)
            params[ph.name] = np.array([*rv.ravel(), sc[ph.name]['rpx'], sc[ph.name]['cx'], sc[ph.name]['cy']])
    # seed template: green face of blog_1 only; blog_1's own camera first needs a coarse fit on the old template
    M, den = consensus_of(photos, params, seed_only='blog_1')
    for it in range(a.iters):
        P_full = folded_to_full(M)
        for ph in photos:
            p, fval = refine(ph, P_full, params[ph.name])
            params[ph.name] = p
            print(f'iter {it} {ph.name}: loss {fval:.5f} p={np.round(p, 3).tolist()}', flush=True)
        M, den = consensus_of(photos, params, seed_only='blog_1')
    P_full = folded_to_full(M)
    np.savez(os.path.join(OUT, 'consensus.npz'), M=M, den=den, P_full=P_full)
    cv2.imwrite(os.path.join(OUT, 'consensus.png'), (P_full * 255).astype(np.uint8))
    out = {}
    for ph in photos:
        cam = make_cam(ph, params[ph.name])
        val, idx, pred = loss(params[ph.name], ph, P_full, init_params(ph), bounds_of(ph), detail=True)
        valid = np.zeros(len(ph.xy), bool)
        valid[idx] = True
        dd = 2.0 * np.sum((pred > 0.5) & (ph.t[idx] > 0.5)) / max(1, np.sum(pred > 0.5) + np.sum(ph.t[idx] > 0.5))
        print(f'FINAL {ph.name}: Dice {dd:.4f} on {len(idx)} px')
        out[ph.name] = dict(p=params[ph.name].tolist(), kind=ph.d['kind'], R=cam.R.tolist(), cx=cam.cx, cy=cam.cy,
                            rpx=float(params[ph.name][3]) if ph.d['kind'] == 'ortho' else None,
                            f=cam.f, dist=cam.dist, dice=float(dd))
    json.dump(out, open(os.path.join(OUT, 'cameras.json'), 'w'), indent=1)
