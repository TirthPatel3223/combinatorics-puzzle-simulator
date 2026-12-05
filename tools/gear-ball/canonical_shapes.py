#!/usr/bin/env python3
"""
Canonical tile outlines of the Gear Ball face (gnomonic plane): centre, bracket (top), cross (top-right).

Each family's four watershed instances are rotated to the canonical orientation, averaged, mirror-symmetrised,
thresholded, contoured and simplified. Writes fit-out/gear-ball/shapes_canonical.json and an overlay on the photo.

    python tools/gear-ball/canonical_shapes.py
"""
import json
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from em_fit import PHOTOS_DEF, Photo, make_cam  # noqa: E402
from face_pattern import E, NG, unfold  # noqa: E402
from photo_geom import OUT, gnomonic  # noqa: E402

N = 2 * NG
SC = 2 * E / N


def tile_masks():
    """Re-run the watershed of extract_tiles to get per-seed binary masks (n x n)."""
    d = np.load(os.path.join(OUT, 'pattern.npz'))
    P = cv2.GaussianBlur(unfold(d['M'], N).astype(np.float32), (0, 0), 1.0)
    mask = P > 0.5
    from extract_tiles import SEEDS
    to_px = lambda u, v: (int(round((u + E) / SC - 0.5)), int(round((E - v) / SC - 0.5)))
    markers = np.zeros((N, N), np.int32)
    markers[P < 0.30] = 1
    labels = {}
    k = 2
    for fam, pts in SEEDS.items():
        for (u, v) in pts:
            x, y = to_px(u, v)
            cv2.circle(markers, (x, y), 5, k, -1)
            labels[k] = (fam, u, v)
            k += 1
    ws = cv2.watershed(np.stack([np.uint8(255 * (1 - np.clip(P, 0, 1)))] * 3, -1), markers.copy())
    out = {}
    for k, (fam, u, v) in labels.items():
        reg = ((ws == k) & mask).astype(np.uint8)
        nl, lab, st, cen = cv2.connectedComponentsWithStats(reg, connectivity=4)
        x, y = to_px(u, v)
        if lab[y, x] == 0:
            continue
        out[(fam, u, v)] = (lab == lab[y, x]).astype(np.float32)
    return out


def rot_to_canonical(img, u, v, fam):
    """Rotate (by 90-degree steps) so the instance seed lands on the canonical seed."""
    target = {'bracket': (0, 1), 'crown': (0, 1), 'cross': (1, 1), 'centre': (0, 0)}[fam]
    best = None
    for k in range(4):
        r = np.rot90(img, k)
        ys, xs = np.nonzero(r > 0.5)
        if len(xs) == 0:
            continue
        cu, cv_ = (xs.mean() + 0.5) * SC - E, E - (ys.mean() + 0.5) * SC
        score = (np.sign(cu) - target[0]) ** 2 + (np.sign(cv_) - target[1]) ** 2 if fam != 'centre' else 0
        if fam in ('bracket', 'crown'):
            score = abs(cu) * 4 + (0 if cv_ > 0 else 9)
        if best is None or score < best[0]:
            best = (score, r)
    return best[1]


def resample_closed(p, step):
    q = np.vstack([p, p[:1]])
    seg = np.hypot(*np.diff(q, axis=0).T)
    s = np.concatenate([[0], np.cumsum(seg)])
    n = max(8, int(round(s[-1] / step)))
    t = np.linspace(0, s[-1], n, endpoint=False)
    return np.stack([np.interp(t, s, q[:, 0]), np.interp(t, s, q[:, 1])], 1)


def smooth_closed(p, sigma):
    k = int(np.ceil(sigma * 4))
    w = np.exp(-0.5 * (np.arange(-k, k + 1) / sigma) ** 2)
    w /= w.sum()
    out = np.zeros_like(p)
    for d in range(2):
        ext = np.concatenate([p[-k:, d], p[:, d], p[:k, d]])
        out[:, d] = np.convolve(ext, w, mode='valid')
    return out


def contour_poly(m, eps=0.0007, step=0.006, sigma=2.2):
    m8 = (cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.5) > 0.5).astype(np.uint8)
    cs, _ = cv2.findContours(m8, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cs, key=cv2.contourArea).reshape(-1, 2).astype(np.float64)
    pts = np.stack([(c[:, 0] + 0.5) * SC - E, E - (c[:, 1] + 0.5) * SC], 1)
    pts = smooth_closed(resample_closed(pts, step), sigma)
    ap = cv2.approxPolyDP(pts.astype(np.float32).reshape(-1, 1, 2), eps, True).reshape(-1, 2)
    return ap.astype(float)


def main():
    masks = tile_masks()
    res = {}
    for fam in ('centre', 'bracket', 'cross'):
        acc = []
        for (f, u, v), img in masks.items():
            if f != fam:
                continue
            acc.append(rot_to_canonical(img, u, v, fam))
        avg = np.mean(acc, 0)
        if fam == 'centre':
            sym = np.mean([np.rot90(avg, k) for k in range(4)] + [np.rot90(avg[:, ::-1], k) for k in range(4)], 0)
        elif fam == 'bracket':
            sym = (avg + avg[:, ::-1]) / 2  # mirror u -> -u
        else:
            sym = (avg + avg.T[::-1, ::-1]) / 2  # mirror about u = v (anti-transpose in image coords)
        poly = contour_poly(sym)
        res[fam] = poly.tolist()
        ar = 0.5 * abs(np.dot(poly[:, 0], np.roll(poly[:, 1], -1)) - np.dot(poly[:, 1], np.roll(poly[:, 0], -1)))
        print(f'{fam:8s} instances={len(acc)} verts={len(poly)} area={ar:.4f}  bbox u[{poly[:,0].min():+.3f},{poly[:,0].max():+.3f}] v[{poly[:,1].min():+.3f},{poly[:,1].max():+.3f}]')
    json.dump(res, open(os.path.join(OUT, 'shapes_canonical.json'), 'w'))


if __name__ == '__main__':
    main()
