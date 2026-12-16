"""Shared helpers: analytic groove arcs on one tetrahedron face, camera projection, photo groove map."""
import itertools
import numpy as np
import cv2

SQ3 = np.sqrt(3.0)
N0 = np.array([1, 1, -1.0]) / SQ3             # outward normal of the green face
C0 = N0 / SQ3                                  # face centre
VERTS = np.array([[1, 1, 1], [1, -1, -1], [-1, 1, -1.0]])   # A, BL, BR seen from outside
CEN = np.array([p for p in itertools.product([-1, 0, 1], repeat=3) if sum(abs(v) for v in p) == 2], float)

def dome_sphere(bulge):
    """Centre and radius of the sphere through the 3 face vertices with the given apex bulge (None = flat)."""
    if bulge is None or bulge < 1e-6: return None
    rin = np.linalg.norm(VERTS[0] - C0)
    Rd = (rin ** 2 + bulge ** 2) / (2 * bulge)
    return C0 + (bulge - Rd) * N0, Rd

def sphere_circle(c1, r1, c2, r2):
    dv = c2 - c1; d = np.linalg.norm(dv)
    if d < 1e-9 or d >= r1 + r2 or d <= abs(r1 - r2): return None
    x = (d * d + r1 * r1 - r2 * r2) / (2 * d)
    rr2 = r1 * r1 - x * x
    if rr2 <= 0: return None
    n = dv / d
    return c1 + n * x, n, np.sqrt(rr2)

def circle_pts(c, n, r, count):
    ref = np.array([1, 0, 0.0]) if abs(n[0]) < 0.9 else np.array([0, 1, 0.0])
    u = np.cross(ref, n); u /= np.linalg.norm(u); w = np.cross(n, u)
    t = np.linspace(0, 2 * np.pi, count, endpoint=False)
    return c + r * (np.cos(t)[:, None] * u + np.sin(t)[:, None] * w)

def in_face(P, margin=0.0):
    """Inside the (flat) face triangle prism, margin shrinks it."""
    ok = np.ones(len(P), bool)
    for a, b in zip(VERTS, np.roll(VERTS, -1, 0)):
        nn = np.cross(b - a, N0); nn /= np.linalg.norm(nn)
        if nn @ (C0 - a) > 0: nn = -nn
        ok &= ((P - a) @ nn) < -margin
    return ok

def groove_points(rs, rb, bulge=None, per_circle=600, margin=0.02):
    """3D points on the circles where each cut sphere meets the face (flat plane or dome)."""
    dm = dome_sphere(bulge)
    pts = []
    for c in CEN:
        for r in (rs, rb):
            if dm is None:
                d = (c - C0) @ N0
                if r * r <= d * d: continue
                cc = c - d * N0; rr = np.sqrt(r * r - d * d)
                p = circle_pts(cc, N0, rr, per_circle)
            else:
                res = sphere_circle(c, r, dm[0], dm[1])
                if res is None: continue
                p = circle_pts(res[0], res[1], res[2], per_circle)
                p = p[(p - C0) @ N0 > -0.05]
            pts.append(p[in_face(p, margin)])
    return np.vstack(pts)

def project(X, rvec, tvec, f, cx, cy):
    R, _ = cv2.Rodrigues(np.asarray(rvec, float))
    Xc = X @ R.T + tvec
    return np.stack([f * Xc[:, 0] / Xc[:, 2] + cx, f * Xc[:, 1] / Xc[:, 2] + cy], 1), Xc

def groove_depth(img_bgr, thr=85, cap=14):
    """Distance-into-the-black-plastic map: large on groove centre lines, 0 on stickers."""
    b = img_bgr.max(axis=2) < thr
    b = cv2.morphologyEx(b.astype(np.uint8), cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    D = cv2.distanceTransform(b, cv2.DIST_L2, 5)
    return np.minimum(D, cap).astype(np.float32), b
