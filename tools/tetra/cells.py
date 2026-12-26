"""Convex polyhedra as lists of (tag, polygon), split by planes. Shared by the tetrahedral puzzles' tools."""
import math
import numpy as np
EPS = 1e-9

# --- convex polyhedra as lists of (tag, polygon) ---
def box(R=20):
    P = []
    for ax in range(3):
        for s in (1, -1):
            u, v = np.eye(3)[(ax + 1) % 3], np.eye(3)[(ax + 2) % 3]; n = np.eye(3)[ax] * s
            q = [n * R + u * a * R + v * b * R for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            P.append((None, q if s > 0 else q[::-1]))
    return P

def clip(poly, n, d, tag):
    """Part of poly with n.x <= d; new face gets tag."""
    out, seg = [], []
    for t, q in poly:
        s = [float(n @ v) - d for v in q]; r = []
        for i in range(len(q)):
            a, b = q[i], q[(i + 1) % len(q)]; sa, sb = s[i], s[(i + 1) % len(q)]
            if sa <= EPS: r.append(a)
            if (sa < -EPS and sb > EPS) or (sa > EPS and sb < -EPS): r.append(a + (b - a) * sa / (sa - sb))
        r = [v for i, v in enumerate(r) if np.linalg.norm(v - r[i - 1]) > 1e-8] if len(r) > 1 else r
        if len(r) >= 3 and max(abs(float(n @ v) - d) for v in r) > 1e-8: out.append((t, r))
    pts = {}
    for _, q in out:
        for v in q:
            if abs(float(n @ v) - d) < 1e-7: pts[tuple(np.round(v, 6) + 0.0)] = v
    pts = list(pts.values())
    if len(pts) >= 3:
        c = sum(pts) / len(pts); u = pts[0] - c; u /= np.linalg.norm(u); w = np.cross(n / np.linalg.norm(n), u)
        pts.sort(key=lambda v: math.atan2((v - c) @ w, (v - c) @ u)); out.append((tag, pts))
    return out

def volume(poly):
    return sum(np.dot(q[0], np.cross(q[i], q[i + 1])) for _, q in poly for i in range(1, len(q) - 1)) / 6
def area(q): return np.linalg.norm(sum(np.cross(q[i] - q[0], q[i + 1] - q[0]) for i in range(1, len(q) - 1))) / 2
def side(poly, n, d):
    s = [float(n @ v) - d for _, q in poly for v in q]
    return 1 if min(s) > -1e-7 else -1 if max(s) < 1e-7 else 0

def cells(solid, cuts, local=()):
    p = box()
    for i, (n, d) in enumerate(solid): p = clip(p, n, d, i)
    out = [p]
    def split(p, n, d):
        s = side(p, n, d)
        return [p] if s else [clip(p, n, d, None), clip(p, -n, -d, None)]
    for n, d in cuts: out = [q for p in out for q in split(p, n, d)]
    for conds, n, d in local:   # a cut that exists only inside other half-spaces
        out = [q for p in out for q in (split(p, n, d) if all(side(p, m, e) == 1 for m, e in conds) else [p])]
    return out

def rot(axis, a):
    k = axis / np.linalg.norm(axis); K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K
