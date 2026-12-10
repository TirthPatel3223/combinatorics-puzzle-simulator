"""Shared geometry and camera helpers for the DaYan ShuangFeiYan Cube photo fit.

Run the tools with `python -I`. Reference photos are read from dev-assets/shuangfeiyan/photos (gitignored).
Canonical puzzle frame: +x = R (Red), +y = U (White), +z = F (Green), cube in [-1, 1]^3.
"""

from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
PHOTOS = ROOT / "dev-assets" / "shuangfeiyan" / "photos"
OUT = ROOT / "fit-out" / "shuangfeiyan"

EDGE_MM = 67.0
ALPHA_RAD = np.arctan(np.sqrt(2.0) / 3.0)  # 25.2394 deg — Truncated Triakis Tetrahedron vertex angle


def td_rotations() -> list[np.ndarray]:
    """The 12 proper rotations preserving a regular tetrahedron on {(1,1,1), (1,-1,-1), (-1,1,-1), (-1,-1,1)}."""
    out = []
    for perm in ((0, 1, 2), (1, 2, 0), (2, 0, 1), (0, 2, 1), (2, 1, 0), (1, 0, 2)):
        for signs in ((1, 1, 1), (1, -1, -1), (-1, 1, -1), (-1, -1, 1)):
            m = np.zeros((3, 3))
            for row, col in enumerate(perm):
                m[row, col] = signs[row]
            if np.linalg.det(m) > 0:
                out.append(m)
    return out


def pent_axes() -> np.ndarray:
    """12 unit Pentagonal axes = Td orbit of (-1, 1, 3) / sqrt(11)."""
    base = np.array([-1.0, 1.0, 3.0]) / np.sqrt(11.0)
    return np.array([g @ base for g in td_rotations()])


def hex_axes() -> np.ndarray:
    """4 unit Hexagonal axes at alternating cube corners."""
    pts = np.array([[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]], float)
    return pts / np.sqrt(3.0)


def sphere_face_curve(axes: np.ndarray, center_dist: float, radius: float, step: float = 0.012) -> np.ndarray:
    """Uniformly sampled points along where spheres |p - center_dist * a| = radius cross cube faces [-1, 1]^3."""
    pts = []
    for ax in axes:
        c = center_dist * ax
        for dim in range(3):
            for sgn in (-1.0, 1.0):
                h = sgn - c[dim]
                r2 = radius * radius - h * h
                if r2 <= 1e-4:
                    continue
                rho = np.sqrt(r2)
                n = max(48, int(2 * np.pi * rho / step))
                ang = np.linspace(0.0, 2.0 * np.pi, n, endpoint=False)
                d1, d2 = (dim + 1) % 3, (dim + 2) % 3
                p = np.empty((n, 3))
                p[:, dim] = sgn
                p[:, d1] = c[d1] + rho * np.cos(ang)
                p[:, d2] = c[d2] + rho * np.sin(ang)
                ok = (np.abs(p[:, d1]) <= 0.955) & (np.abs(p[:, d2]) <= 0.955)
                if np.any(ok):
                    pts.append(p[ok])
    return np.vstack(pts)


def surface_normal(p: np.ndarray) -> np.ndarray:
    """Outward normal of the cube face each surface point lies on."""
    k = np.argmax(np.abs(p), axis=1)
    n = np.zeros_like(p)
    rows = np.arange(len(p))
    n[rows, k] = np.sign(p[rows, k])
    return n


def project(pts: np.ndarray, cam: np.ndarray, size: tuple[int, int]) -> np.ndarray:
    """Pinhole projection. cam = (rx, ry, rz, tx, ty, tz, f); size = (width, height)."""
    R, _ = cv2.Rodrigues(cam[:3])
    q = pts @ R.T + cam[3:6]
    f = cam[6]
    return np.stack([f * q[:, 0] / q[:, 2] + size[0] / 2, f * q[:, 1] / q[:, 2] + size[1] / 2], axis=1)


def visible(pts: np.ndarray, normals: np.ndarray, cam: np.ndarray, min_cos: float = 0.14) -> np.ndarray:
    """True where a surface point faces the camera by more than `min_cos`."""
    R, _ = cv2.Rodrigues(cam[:3])
    eye = -R.T @ cam[3:6]
    v = eye - pts
    v /= np.linalg.norm(v, axis=1)[:, None]
    return np.einsum("ij,ij->i", v, normals) > min_cos
