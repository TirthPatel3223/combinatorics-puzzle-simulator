"""Shared geometry for the Duo Axis photo fit.

World: x = R, y = U, z = F; the cube is [-1, 1]^3. The mechanism is a 3x3 frame M
(rows = the three mechanism axes in world coordinates) obtained by turning the
cube's own frame 60 degrees about one body diagonal, as in the Axis Cube.
"""
import numpy as np

# Face: outward normal, canonical right, canonical up (see corners.py).
FACES = {
    "U": ((0, 1, 0), (1, 0, 0), (0, 0, -1)),
    "D": ((0, -1, 0), (1, 0, 0), (0, 0, 1)),
    "F": ((0, 0, 1), (1, 0, 0), (0, 1, 0)),
    "B": ((0, 0, -1), (-1, 0, 0), (0, 1, 0)),
    "R": ((1, 0, 0), (0, 0, -1), (0, 1, 0)),
    "L": ((-1, 0, 0), (0, 0, 1), (0, 1, 0)),
}
FACES = {k: tuple(np.array(v, float) for v in f) for k, f in FACES.items()}

DIAGONALS = [(1, 1, 1), (1, 1, -1), (1, -1, 1), (-1, 1, 1)]


def rotation(axis, degrees):
    a = np.array(axis, float)
    a /= np.linalg.norm(a)
    t = np.radians(degrees)
    k = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(t) * k + (1 - np.cos(t)) * (k @ k)


def frame(diagonal, degrees=60.0):
    """Rows are the mechanism axes."""
    return rotation(diagonal, degrees).T


def face_line(face, m, d):
    """The plane m.p = d cut by a face, as a*u + b*v = c in canonical face coords."""
    n, r, up = FACES[face]
    return np.array([m @ r, m @ up]), d - m @ n


def clip_to_square(ab, c, half=1.0):
    """Endpoints of the line a*u+b*v=c inside [-half, half]^2, or None."""
    a, b = ab
    pts = []
    for u in (-half, half):
        if abs(b) > 1e-9:
            v = (c - a * u) / b
            if -half - 1e-9 <= v <= half + 1e-9:
                pts.append((u, v))
    for v in (-half, half):
        if abs(a) > 1e-9:
            u = (c - b * v) / a
            if -half - 1e-9 <= u <= half + 1e-9:
                pts.append((u, v))
    if len(pts) < 2:
        return None
    pts = np.array(pts)
    i, j = max(((i, j) for i in range(len(pts)) for j in range(len(pts))),
               key=lambda ij: np.linalg.norm(pts[ij[0]] - pts[ij[1]]))
    if np.linalg.norm(pts[i] - pts[j]) < 0.08:
        return None
    return pts[i], pts[j]


def world(face, uv):
    """Canonical face coords (N, 2) to world points (N, 3) on that face."""
    n, r, up = FACES[face]
    uv = np.atleast_2d(uv)
    return n + np.outer(uv[:, 0], r) + np.outer(uv[:, 1], up)
