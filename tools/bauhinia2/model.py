"""Sticker-mask model of one face of the AJ Bauhinia Dodecahedron II.

Units: the distance from the puzzle centre to a face is 1. Every vertex axis has one cut surface: a
sphere (centre c, radius r on the axis) or a cone (apex a, half-angle b). On the face plane, the five
cuts of the face's own vertices and the five of the neighbours behind each vertex are visible.
"""
import numpy as np

PHI = (1 + 5 ** 0.5) / 2
RF = np.tan(np.arccos(np.sqrt((5 + 2 * 5 ** 0.5) / 15)))  # circumradius of a face
APO = RF * np.cos(np.pi / 5)

def vertices():
    v = [(x, y, z) for x in (1, -1) for y in (1, -1) for z in (1, -1)]
    for s in (1, -1):
        for t in (1, -1):
            a, b = s / PHI, t * PHI
            v += [(0, a, b), (a, b, 0), (b, 0, a)]
    return np.array(v) / 3 ** 0.5

def face_frame():
    """Vertices in coordinates where a face is z = 1 and one of its corners points along +y."""
    v = vertices()
    n = np.array([0, 1, PHI]); n = n / np.linalg.norm(n)
    top = v[np.argsort(-(v @ n))[:5]]
    if np.ptp(top @ n) > 1e-9:
        n = np.array([1, 0, PHI]) / np.hypot(1, PHI)
        top = v[np.argsort(-(v @ n))[:5]]
    y = top[0] - n * (top[0] @ n); y /= np.linalg.norm(y)
    x = np.cross(y, n)
    return v @ np.stack([x, y, n]).T

V = face_frame()
OWN = [i for i in range(20) if V[i, 2] > 0.7]
BACK = [i for i in range(20) if 0.1 < V[i, 2] < 0.7]
assert len(OWN) == 5 and len(BACK) == 5
PENT = V[OWN][:, :2] / V[OWN][:, 2:]
PENT = PENT[np.argsort(-np.arctan2(PENT[:, 1], PENT[:, 0]) % (2 * np.pi))]
k = np.argmax(PENT[:, 1]); PENT = np.roll(PENT, -k, axis=0)  # clockwise from the top corner

def cut_dist(x, y, axis, fam, p):
    """Signed distance along the face to an axis's cut (positive inside)."""
    if fam == 'sphere':
        c, r = p
        q2 = r * r - (1 - c * axis[2]) ** 2
        return np.sqrt(max(q2, 1e-9)) - np.hypot(x - c * axis[0], y - c * axis[1])
    a, b = p  # cone: angle seen from the apex a*axis, half-angle b
    px, py, pz = x - a * axis[0], y - a * axis[1], 1 - a * axis[2]
    along = px * axis[0] + py * axis[1] + pz * axis[2]
    rad = np.sqrt(np.maximum(px**2 + py**2 + pz**2 - along**2, 1e-12))
    g = along * np.sin(b) - rad * np.cos(b)
    gx = axis[0] * np.sin(b) - (px - along * axis[0]) / rad * np.cos(b)
    gy = axis[1] * np.sin(b) - (py - along * axis[1]) / rad * np.cos(b)
    return g / np.maximum(np.hypot(gx, gy), 1e-6)

def edge_dist(x, y):
    d = np.full(np.shape(x), 9.0)
    for i in range(5):
        a = np.pi / 2 + np.pi / 5 + 2 * np.pi * i / 5
        d = np.minimum(d, APO - (x * np.cos(a) + y * np.sin(a)))
    return d

def mask(x, y, fam, p, m_cut, m_edge, w, k=0.006):
    """Soft sticker mask; the soft minimum over the borders (scale k) rounds the corners."""
    ds = [edge_dist(x, y) - m_edge] + [np.abs(cut_dist(x, y, V[i], fam, p)) - m_cut for i in OWN + BACK]
    ds = np.array(ds); lo = ds.min(0)
    d = lo - k * np.log(np.exp(-(ds - lo) / k).sum(0)) if k > 0 else lo
    return 1 / (1 + np.exp(-np.clip(d / w, -40, 40)))

def homography(src, dst):
    A = []
    for (x, y), (u, v) in zip(src, dst):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y, -u]); A.append([0, 0, 0, x, y, 1, -v * x, -v * y, -v])
    h = np.linalg.svd(np.array(A))[2][-1].reshape(3, 3)
    return h / h[2, 2]
