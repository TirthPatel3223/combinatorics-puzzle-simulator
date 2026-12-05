#!/usr/bin/env python3
"""Rectify every visible cube face of a photo into the gnomonic (u, v) plane of the radial-cone model."""
import json
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from photo_geom import FACE_NAMES, OUT, PHOTOS, Camera  # noqa: E402

N = 400
EXT = 1.06  # plane half-extent in gnomonic units


def face_dir(f, u, v):
    """Inverse of photo_geom.gnomonic for face index f."""
    k, neg = f // 2, f % 2
    others = [[1, 2], [2, 0], [0, 1]][k]
    sgn = -1.0 if neg else 1.0
    p = np.zeros(u.shape + (3,))
    p[..., k] = sgn
    p[..., others[0]] = u if not neg else -u
    p[..., others[1]] = v
    return p / np.linalg.norm(p, axis=-1, keepdims=True)


def rectify(im, cam, face, rtile=1.0, ext=EXT, n=N):
    g = (np.arange(n) + 0.5) / n * 2 * ext - ext
    uu, vv = np.meshgrid(g, -g)  # v up
    d = face_dir(face, uu, vv).reshape(-1, 3) * rtile
    xy, z = cam.project(d)
    pc = d @ cam.R.T
    facing = (pc[:, 2] / np.linalg.norm(pc, axis=1)) > 0.30
    mapx = xy[:, 0].reshape(n, n).astype(np.float32) - 0.5
    mapy = xy[:, 1].reshape(n, n).astype(np.float32) - 0.5
    out = cv2.remap(im, mapx, mapy, cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=(255, 255, 255))
    out[~facing.reshape(n, n)] = (200, 200, 200)
    return out, facing.reshape(n, n)


def visible_faces(cam):
    res = []
    for f in range(6):
        d = face_dir(f, np.array(0.0), np.array(0.0)).reshape(1, 3)
        pc = d @ cam.R.T
        res.append((f, float(pc[0, 2])))
    return [f for f, z in res if z > 0.2]


def sheet(name, photo_sub, cam, rtile=1.0, out_name=None):
    im = cv2.imread(os.path.join(PHOTOS, photo_sub, name + '.jpg'))
    tiles = []
    for f in visible_faces(cam):
        r, _ = rectify(im, cam, f, rtile)
        cv2.putText(r, f'{name} {FACE_NAMES[f]}', (6, 18), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 0, 255), 1)
        for t in (-1, 1):  # face-edge guides (cube edges at u,v = +-1)
            x = int((t + EXT) / (2 * EXT) * N)
            cv2.line(r, (x, 0), (x, N), (255, 0, 255), 1)
            cv2.line(r, (0, x), (N, x), (255, 0, 255), 1)
        tiles.append(r)
    sh = np.concatenate(tiles, 1)
    cv2.imwrite(os.path.join(OUT, out_name or f'rect_{name}.png'), sh)
    return sh


if __name__ == '__main__':
    cams = json.load(open(os.path.join(OUT, 'cameras.json')))
    for name, c in cams.items():
        cam = Camera(np.array(c['R']), c['cx'], c['cy'], c['rpx'])
        sheet(name, 'retail', cam)
        print('wrote', name)


def rectify_local(im, cam, z_axis, u_axis, ext=0.62, n=520, rtile=1.0):
    """Rectify into the gnomonic plane perpendicular to `z_axis` (u along `u_axis`, v = z x u)."""
    z = np.asarray(z_axis, float)
    z /= np.linalg.norm(z)
    u = np.asarray(u_axis, float)
    u = u - z * (u @ z)
    u /= np.linalg.norm(u)
    v = np.cross(z, u)
    g = (np.arange(n) + 0.5) / n * 2 * ext - ext
    uu, vv = np.meshgrid(g, -g)
    d = uu[..., None] * u + vv[..., None] * v + z
    d = d / np.linalg.norm(d, axis=-1, keepdims=True) * rtile
    d = d.reshape(-1, 3)
    xy, _ = cam.project(d)
    pc = d @ cam.R.T
    facing = (pc[:, 2] / np.linalg.norm(pc, axis=1)) > 0.25
    mapx = xy[:, 0].reshape(n, n).astype(np.float32) - 0.5
    mapy = xy[:, 1].reshape(n, n).astype(np.float32) - 0.5
    out = cv2.remap(im, mapx, mapy, cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=(255, 255, 255))
    out[~facing.reshape(n, n)] = (200, 200, 200)
    return out
