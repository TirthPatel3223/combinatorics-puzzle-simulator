"""Tetrahedral frame, pillow surface and cameras of the Gear Mastermorphix.

Model axes as in src/gear3: +X = R, +Y = U, +Z = F. The four stickered faces look along TET (UFL, DFR, UBR, DBL); the tips
are the opposite corners. The canonical face is UFL, its canonical edge UF (between the plate UFL and the tip UFR).
"""
import itertools

import cv2
import numpy as np

S2, S3, S6 = 2 ** .5, 3 ** .5, 6 ** .5
TET = np.array([[-1, 1, 1], [1, -1, 1], [1, 1, -1], [-1, -1, -1]]) / S3
N0 = TET[0]


def _group():
    """The 12 rotations of the tetrahedron."""
    out = []
    for p in itertools.permutations(range(3)):
        for s in itertools.product((1, -1), repeat=3):
            m = np.zeros((3, 3))
            for i in range(3):
                m[i, p[i]] = s[i]
            if np.linalg.det(m) > 0 and np.min(np.linalg.norm(TET - m @ N0, axis=1)) < 1e-9:
                out.append(m)
    return out


G = _group()
# Charts: rows ex, ey, n; the chart point (x, y) stands for the direction x ex + y ey + n (counter-clockwise from outside).
EDGE = np.array([[0, 1 / S2, -1 / S2], [-1, 0, 0], [0, 1 / S2, 1 / S2]])   # UF: -y toward the tip, +y toward the plate
FACE = np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1.0]])                        # F centre; the UFL half is x < y
TIP = np.array([[0, 1 / S2, -1 / S2], [-2 / S6, 1 / S6, 1 / S6], [1 / S3] * 3])  # UFR tip: +y toward the UF edge
PLATE = np.array([[0, 1 / S2, -1 / S2], [2 / S6, 1 / S6, 1 / S6], [-1 / S3, 1 / S3, 1 / S3]])  # UFL: +y toward the UF edge
for c in (EDGE, FACE, TIP, PLATE):
    if np.linalg.det(c) < 0:
        c[0] *= -1


def dirs(chart, xy):
    xy = np.atleast_2d(xy)
    d = xy[:, :1] * chart[0] + xy[:, 1:] * chart[1] + chart[2]
    return d / np.linalg.norm(d, axis=1, keepdims=True)


def cap_radius(D, N, Rs, off):
    c = D @ N
    return -off * c + np.sqrt(np.maximum(off * off * c * c - off * off + Rs * Rs, 1e-9))


def raw_surface(D, sh):
    """Distance from the centre to the outer surface. sh = (Rs, p, c1 .. c5): four spherical caps of radius Rs whose
    middles lie at distance 1, softly blended with exponent p along the edges, times a smooth tetrahedral correction."""
    Rs, p = sh[:2]
    s = 0
    for N in TET:
        s = s + cap_radius(D, N, Rs, Rs - 1) ** -p
    t = 27 ** .5 * D[:, 0] * D[:, 1] * D[:, 2]                 # +1 at the tips, -1 at the face middles
    f = 1.5 * (np.sum(D ** 4, 1) - 1 / 3)                      # 0 at tips and face middles, 1 at the edge middles
    u = (t + 1) / 2
    e = sh[2] * u + sh[3] * f + sh[4] * u * u
    if len(sh) > 5: e = e + sh[5] * f * u + sh[6] * f * f
    return s ** (-1 / p) * np.exp(e)


def surface(D, sh):
    """raw_surface, scaled so that the middle of a face lies at distance 1: that fixes the unit of the whole fit."""
    return raw_surface(D, sh) / raw_surface(N0[None], sh)[0]


OFFS = ['gear', 'tri', 'brk', 'tip']


def height(f, D, sh):
    """The surface under the stickers of family f: sh[7:11] = how far each family stands above the common pillow."""
    return surface(D, sh) + (sh[7 + OFFS.index(f)] if f in OFFS and len(sh) > 7 else 0)


class Cam:
    """p = small rotation (3), image position of the centre (2), px per unit at the centre, 1 / distance, and how far the
    puzzle's centre stands beside the optical axis (2, model units: the photos are crops)."""

    def __init__(self, R0, p):
        self.R = cv2.Rodrigues(np.asarray(p[:3], float))[0] @ R0
        self.c, self.s, self.k = np.asarray(p[3:5]), p[5], p[6]
        self.t = np.asarray(p[7:9]) if len(p) > 7 else np.zeros(2)
        self.eye = self.R.T @ np.array([-self.t[0], -self.t[1], 1 / max(self.k, 1e-6)])

    def project(self, P):
        q = np.atleast_2d(P) @ self.R.T
        w = 1 / (1 - self.k * q[:, 2])
        x = (q[:, 0] + self.t[0]) * w - self.t[0]
        y = (q[:, 1] + self.t[1]) * w - self.t[1]
        return np.stack([self.c[0] + self.s * x, self.c[1] - self.s * y], 1)

    def facing(self, P, n):
        v = self.eye - P
        return np.sum(v * n, 1) / np.linalg.norm(v, axis=1)
