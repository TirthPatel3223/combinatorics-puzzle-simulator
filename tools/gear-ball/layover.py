#!/usr/bin/env python3
"""
Render the real 3D Gear Ball meshes (exported by export_mesh.gen.ts) through a fitted photo camera and compare the
tile masks with the photo (Dice / IoU), per tile family, plus a side-by-side / blended overlay.

    python -I tools/gear-ball/layover.py blog_1 [--mesh mesh_solved.json] [--scale 0.80]
"""
from __future__ import annotations

import argparse
import json
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from em_fit import PHOTOS_DEF, Photo, make_cam  # noqa: E402
from photo_geom import OUT, Camera  # noqa: E402

FAMILIES = ['centre', 'bracket', 'cross', 'crown']
HEX = {
    '#f4cf1a': 'yellow', '#ee8419': 'orange', '#12ad4b': 'green', '#1f5fd0': 'blue', '#8c2cb4': 'purple', '#d2182b': 'red',
}


def load_mesh(name):
    raw = json.load(open(os.path.join(OUT, name)))
    out = []
    for m in raw:
        V = np.array(m['positions'], float).reshape(-1, 3)
        F = np.array(m['indices'], int).reshape(-1, 3)
        out.append(dict(family=m['family'], color=m['color'], black=m['black'], V=V, F=F))
    return out


def cam_origin(cam):
    if cam.f is None:
        return None
    return cam.R.T @ np.array([0.0, 0.0, cam.dist])


def render(meshes, cam, scale, W, H, keep=None):
    """Painter's-algorithm render. Returns (rgb image, family index raster, colour index raster)."""
    tris, depth, fam, col, shade = [], [], [], [], []
    colors = list(HEX.keys())
    o = cam_origin(cam)
    for m in meshes:
        if keep is not None and not keep(m):
            continue
        V = m['V'] * scale
        P = V[m['F']]  # (n,3,3)
        c = P.mean(1)
        n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
        nl = np.linalg.norm(n, axis=1, keepdims=True)
        n = n / np.maximum(nl, 1e-12)
        if o is None:
            to_cam = (cam.R.T @ np.array([0.0, 0.0, 1.0]))[None, :]
            facing = (n @ to_cam[0]) > -0.02
            d = -(c @ cam.R.T)[:, 2]
        else:
            v = o[None, :] - c
            facing = np.sum(n * v, 1) > -1e-6
            d = np.linalg.norm(v, axis=1)
        facing &= (nl[:, 0] > 1e-12)
        if not facing.any():
            continue
        xy, _ = cam.project(P[facing].reshape(-1, 3))
        tris.append(xy.reshape(-1, 3, 2))
        depth.append(d[facing])
        fam.append(np.full(facing.sum(), FAMILIES.index(m['family']) + 1 if m['family'] in FAMILIES else (0 if m['family'] == 'body' else 9)))
        col.append(np.full(facing.sum(), colors.index(m['color']) + 1 if m['color'] in colors else 0))
        L = np.array([0.35, 0.55, 0.75]); L /= np.linalg.norm(L)
        shade.append(np.clip(0.55 + 0.45 * (n[facing] @ (cam.R.T @ L)), 0.25, 1.0))
    tris = np.concatenate(tris)
    depth = np.concatenate(depth)
    fam = np.concatenate(fam)
    col = np.concatenate(col)
    shade = np.concatenate(shade)
    order = np.argsort(-depth)
    rgb = np.zeros((H, W, 3), np.uint8)
    famr = np.zeros((H, W), np.uint8)
    colr = np.zeros((H, W), np.uint8)
    palette = {i + 1: tuple(int(h[k:k + 2], 16) for k in (5, 3, 1)) for i, h in enumerate(colors)}  # BGR
    for i in order:
        pts = np.round(tris[i] * 16).astype(np.int32)
        b = palette.get(int(col[i]), (92, 90, 96))
        sh = float(shade[i])
        cc = tuple(int(x * sh) for x in b)
        cv2.fillConvexPoly(rgb, pts, cc, cv2.LINE_8, 4)
        cv2.fillConvexPoly(famr, pts, int(fam[i]), cv2.LINE_8, 4)
        cv2.fillConvexPoly(colr, pts, int(col[i]), cv2.LINE_8, 4)
    return rgb, famr, colr


def hue_mask(im, name):
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
    H, S, V = [hsv[..., i].astype(int) for i in range(3)]
    ranges = {'green': (42, 86), 'yellow': (18, 38), 'blue': (100, 128), 'purple': (128, 162), 'red': (0, 8), 'orange': (8, 18)}
    lo, hi = ranges[name]
    m = (H >= lo) & (H <= hi) & (S > 110) & (V > 70)
    if name == 'red':
        m |= (H >= 168) & (S > 110) & (V > 70)
    m = m.astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    return m > 0


def learned_mask(im, seed, tol=11):
    """Photo mask of the colour whose hue is the median hue under `seed` (eroded model tiles of that colour)."""
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
    H, S, V = [hsv[..., i].astype(int) for i in range(3)]
    sel = cv2.erode(seed.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    sel &= (S > 100) & (V > 60)
    if sel.sum() < 300:
        return None
    ang = H[sel] * 2.0 * np.pi / 180.0
    hm = (np.degrees(np.arctan2(np.sin(ang).mean(), np.cos(ang).mean())) / 2.0) % 180
    d = np.abs(((H - hm + 90) % 180) - 90)
    m = ((d <= tol) & (S > 100) & (V > 55)).astype(np.uint8)
    return cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)) > 0


def dice(a, b):
    s = a.sum() + b.sum()
    return 2.0 * (a & b).sum() / s if s else float('nan')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('photo')
    ap.add_argument('--mesh', default='mesh_solved.json')
    ap.add_argument('--scale', type=float, default=0.80)
    ap.add_argument('--color', default='green')
    ap.add_argument('--params', default=None, help='camera json (p list); default = fit-out/<photo>_camera.json')
    a = ap.parse_args()
    ph = Photo(a.photo, PHOTOS_DEF[a.photo])
    sc = json.load(open(os.path.join(OUT, 'cameras_selfconsistency.json')))
    if a.photo in sc and not a.params:
        c = sc[a.photo]
        cam = Camera(np.array(c['R']), c['cx'], c['cy'], c['rpx'])
    else:
        pj = a.params or os.path.join(OUT, 'blog1_camera.json')
        cam = make_cam(ph, np.array(json.load(open(pj))['p']))
    H, W = ph.im.shape[:2]
    meshes = load_mesh(a.mesh)
    rgb, famr, colr = render(meshes, cam, a.scale, W, H)
    cv2.imwrite(os.path.join(OUT, f'layover_{a.photo}_render.png'), rgb)
    x0, y0, x1, y1 = ph.d.get('roi', (0, 0, W, H))
    blend = cv2.addWeighted(ph.im, 0.5, rgb, 0.5, 0)
    # tile edges of the model on top of the photo
    edge = cv2.Canny((famr > 0).astype(np.uint8) * 255 * (colr == (list(HEX.keys()).index('#12ad4b') + 1)), 50, 150)
    ov = ph.im.copy()
    ov[edge > 0] = (255, 0, 255)
    cv2.imwrite(os.path.join(OUT, f'layover_{a.photo}_blend.png'), blend[y0:y1, x0:x1])
    cv2.imwrite(os.path.join(OUT, f'layover_{a.photo}_edges.png'), cv2.dilate(ov, np.ones((2, 2), np.uint8))[y0:y1, x0:x1])
    colors = list(HEX.values()) if a.color == 'all' else [a.color]
    roi = np.zeros((H, W), bool)
    roi[y0:y1, x0:x1] = True
    for cname in colors:
        ci = list(HEX.values()).index(cname) + 1
        Mall = (colr == ci) & roi
        if Mall.sum() < 500:
            continue
        G = learned_mask(ph.im, Mall)
        if G is None:
            continue
        print(f'{a.photo} scale={a.scale}: {cname:7s} model px={int(Mall.sum()):7d} Dice = {dice(Mall, G & roi):.3f}')
        if a.color == 'all':
            continue
        for k, f in enumerate(FAMILIES):
            M = (famr == k + 1) & (colr == ci) & roi
            if M.sum() == 0:
                print(f'  {f:8s} not visible')
                continue
            R = cv2.dilate(M.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31))) > 0
            print(f'  {f:8s} px={int(M.sum()):7d}  Dice vs photo (local) = {dice(M, G & R & roi):.3f}')


if __name__ == '__main__':
    main()


def component_dice(M, G):
    """Per-tile agreement: Dice between model family mask M and the photo tile blobs of G that M covers."""
    nl, lab = cv2.connectedComponents(G.astype(np.uint8), connectivity=4)
    ml, mlab = cv2.connectedComponents(M.astype(np.uint8), connectivity=4)
    inter = tot_m = tot_g = 0
    used = set()
    for j in range(1, ml):
        mj = mlab == j
        if mj.sum() < 150:
            continue
        ids, cnt = np.unique(lab[mj & G], return_counts=True)
        sel = [i for i, c in zip(ids, cnt) if i > 0 and c > 0.3 * min(mj.sum(), (lab == i).sum())]
        gj = np.isin(lab, sel) if sel else np.zeros_like(mj)
        inter += int((mj & gj).sum())
        tot_m += int(mj.sum())
        tot_g += int(gj.sum())
        used.update(sel)
    return 2.0 * inter / max(1, tot_m + tot_g)
