"""Shared geometry and camera helpers for the Andromeda Cube photo fit.

Run the tools with `python -I`. Reference photos are read from dev-assets/andromeda (gitignored).
"""

from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
PHOTOS = ROOT / "dev-assets" / "andromeda"
OUT = ROOT / "fit-out" / "andromeda"

TRIBONACCI = 1.8392867552141612


def cube_rotations() -> list[np.ndarray]:
    """The 24 proper rotations of the cube (signed permutation matrices with det +1)."""
    out = []
    for perm in ((0, 1, 2), (0, 2, 1), (1, 0, 2), (1, 2, 0), (2, 0, 1), (2, 1, 0)):
        for signs in range(8):
            m = np.zeros((3, 3))
            for row, col in enumerate(perm):
                m[row, col] = -1.0 if signs >> row & 1 else 1.0
            if np.linalg.det(m) > 0:
                out.append(m)
    return out


def snub_axes(mirror: bool = False) -> np.ndarray:
    """24 unit axes towards the snub cube's vertices (face normals of the pentagonal icositetrahedron)."""
    t = TRIBONACCI
    base = np.array([1.0 / t, 1.0, t]) if mirror else np.array([1.0, 1.0 / t, t])
    base /= np.linalg.norm(base)
    return np.array([g @ base for g in cube_rotations()])


def cone_curve(axis: np.ndarray, theta: float, apex_h: float, n: int = 720) -> np.ndarray:
    """Points where the cut cone (apex = apex_h * axis, half-angle theta) leaves the cube [-1,1]^3."""
    ref = np.array([1.0, 0.0, 0.0]) if abs(axis[0]) < 0.9 else np.array([0.0, 1.0, 0.0])
    u = np.cross(ref, axis)
    u /= np.linalg.norm(u)
    w = np.cross(axis, u)
    phi = np.linspace(0.0, 2.0 * np.pi, n, endpoint=False)[:, None]
    d = np.cos(theta) * axis + np.sin(theta) * (np.cos(phi) * u + np.sin(phi) * w)
    apex = apex_h * axis
    with np.errstate(divide="ignore", invalid="ignore"):
        t = (np.sign(d) - apex) / d
    t[~np.isfinite(t)] = np.inf
    t[t <= 0] = np.inf
    return apex + d * t.min(axis=1)[:, None]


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


def visible(pts: np.ndarray, normals: np.ndarray, cam: np.ndarray, min_cos: float = 0.12) -> np.ndarray:
    """True where a surface point faces the camera by more than `min_cos`."""
    R, _ = cv2.Rodrigues(cam[:3])
    eye = -R.T @ cam[3:6]
    v = eye - pts
    v /= np.linalg.norm(v, axis=1)[:, None]
    return np.einsum("ij,ij->i", v, normals) > min_cos
