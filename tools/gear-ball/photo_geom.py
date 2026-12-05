#!/usr/bin/env python3
"""
Shared photo-geometry helpers for the Meffert's Gear Ball fit (tools/gear-ball).

Model frame (matches src/gear3): +X = R, +Y = U, +Z = F, unit = 30 mm. Colours (from real photos):
U yellow, D orange, F green, B blue, R purple/magenta, L red.

A photo is described by a pinhole (or orthographic when `f` is None) camera:
    p_cam = Rcam @ p_model + [0, 0, -dist]       (camera looks down -Z, +X right, +Y up, +Z toward viewer)
    pixel = (cx + f * x/(-z), cy - f * y/(-z))
Tile pixels are back-projected onto a sphere of radius `rtile` (model units) and re-expressed in the gnomonic
coordinates (u, v) = (a/|n|, b/|n|) of the cube face they belong to - exactly the plane the radial-cone piece
footprints in src/gear3 are defined on.
"""
from __future__ import annotations

import math
import os

import cv2
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PHOTOS = os.path.join(ROOT, 'dev-assets', 'gear-ball', 'photos')
OUT = os.path.join(ROOT, 'fit-out', 'gear-ball')


def rodrigues(rv):
    R, _ = cv2.Rodrigues(np.asarray(rv, dtype=np.float64).reshape(3, 1))
    return R


def look_rotation(view_dir, up_hint):
    """Camera rotation whose +Z (toward viewer) is `view_dir` and whose +Y (screen up) is closest to `up_hint`."""
    z = np.asarray(view_dir, float)
    z /= np.linalg.norm(z)
    y = np.asarray(up_hint, float)
    y = y - z * (y @ z)
    y /= np.linalg.norm(y)
    x = np.cross(y, z)
    return np.stack([x, y, z])  # rows = camera axes in model coords -> p_cam = R @ p_model


class Camera:
    """Orthographic (f=None) or pinhole camera. `scale` is px per model unit (ortho) ; `f` px (pinhole)."""

    def __init__(self, R, cx, cy, scale, f=None, dist=None):
        self.R = np.asarray(R, float)
        self.cx, self.cy, self.scale, self.f, self.dist = cx, cy, scale, f, dist

    def project(self, P):
        P = np.atleast_2d(P)
        pc = P @ self.R.T
        if self.f is None:
            return np.stack([self.cx + self.scale * pc[:, 0], self.cy - self.scale * pc[:, 1]], 1), pc[:, 2]
        z = pc[:, 2] - self.dist
        return np.stack([self.cx + self.f * pc[:, 0] / (-z), self.cy - self.f * pc[:, 1] / (-z)], 1), pc[:, 2]

    def back_project(self, xy, radius):
        """Pixels -> points on the sphere |p| = radius (front hemisphere). Returns (points[N,3], valid[N])."""
        xy = np.atleast_2d(xy).astype(float)
        if self.f is None:
            x = (xy[:, 0] - self.cx) / self.scale
            y = -(xy[:, 1] - self.cy) / self.scale
            r2 = radius * radius - x * x - y * y
            ok = r2 > 1e-9
            z = np.sqrt(np.where(ok, r2, 0.0))
            pc = np.stack([x, y, z], 1)
        else:
            d = np.stack([(xy[:, 0] - self.cx) / self.f, -(xy[:, 1] - self.cy) / self.f, -np.ones(len(xy))], 1)
            d /= np.linalg.norm(d, axis=1, keepdims=True)
            o = np.array([0.0, 0.0, self.dist])
            b = d @ o
            c = o @ o - radius * radius
            disc = b * b - c
            ok = disc > 1e-9
            t = -b - np.sqrt(np.where(ok, disc, 0.0))
            pc = o[None, :] + t[:, None] * d
        return pc @ self.R, ok  # p_model = R^T p_cam  (row-vector form)

    def view_cos(self, pm):
        """cos of angle between surface normal (radial) and the direction to the camera."""
        pc = pm @ self.R.T
        if self.f is None:
            to_cam = np.array([0.0, 0.0, 1.0])[None, :]
            return (pc / np.linalg.norm(pc, axis=1, keepdims=True)) @ to_cam[0]
        o = np.array([0.0, 0.0, self.dist])
        v = o[None, :] - pc
        v /= np.linalg.norm(v, axis=1, keepdims=True)
        return np.sum((pc / np.linalg.norm(pc, axis=1, keepdims=True)) * v, 1)


def gnomonic(pm):
    """Direction -> (face_index 0..5, u, v). face order: +X,-X,+Y,-Y,+Z,-Z ; u,v = other two coords / |n coord|."""
    a = np.abs(pm)
    k = np.argmax(a, axis=1)
    n = np.take_along_axis(pm, k[:, None], 1)[:, 0]
    sgn = np.sign(n)
    others = np.array([[1, 2], [2, 0], [0, 1]])[k]  # right-handed order (k, i, j) cyclic
    i, j = others[:, 0], others[:, 1]
    pu = np.take_along_axis(pm, i[:, None], 1)[:, 0]
    pv = np.take_along_axis(pm, j[:, None], 1)[:, 0]
    # mirror u for negative faces so (u, v, n) stays right-handed seen from outside
    u = pu / np.abs(n)
    v = pv / np.abs(n)
    u = np.where(sgn < 0, -u, u)
    face = 2 * k + (sgn < 0).astype(int)
    return face, u, v


FACE_NAMES = ['R', 'L', 'U', 'D', 'F', 'B']


def tile_mask_bgr(im):
    """Saturated (coloured) pixels = tile plastic. Returns bool mask."""
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
    S = hsv[..., 1].astype(float)
    V = hsv[..., 2].astype(float)
    return (S > 105) & (V > 65)


def black_mask_bgr(im):
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
    S = hsv[..., 1].astype(float)
    V = hsv[..., 2].astype(float)
    white = (S < 40) & (V > 190)
    return (V < 75) & ~white


def fold_d4(u, v):
    """Fold (u, v) into the D4 fundamental triangle 0 <= b <= a (a = max(|u|,|v|), b = min)."""
    au, av = np.abs(u), np.abs(v)
    return np.maximum(au, av), np.minimum(au, av)
