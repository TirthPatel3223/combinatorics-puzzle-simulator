"""Domed-tetrahedron body (intersection of 4 balls) and its cut curves, for photo fitting."""
import itertools
import numpy as np, cv2

SQ3 = np.sqrt(3.0)
FACES = np.array([[1, 1, -1], [1, -1, 1], [-1, 1, 1], [-1, -1, -1.0]]) / SQ3
TVERTS = np.array([[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1.0]])  # vertex i is opposite face i? checked below
CEN = np.array([q for q in itertools.product([-1, 0, 1], repeat=3) if sum(abs(v) for v in q) == 2], float)
RIN = 2 * np.sqrt(2) / SQ3  # circumradius of a face

def balls(b):
    Rd = (RIN ** 2 + b ** 2) / (2 * b)
    return [(n / SQ3 + (b - Rd) * n, Rd) for n in FACES]

def sph_circle(c1, r1, c2, r2):
    dv = c2 - c1; d = np.linalg.norm(dv)
    if d >= r1 + r2 or d <= abs(r1 - r2): return None
    x = (d * d + r1 * r1 - r2 * r2) / (2 * d); rr2 = r1 * r1 - x * x
    if rr2 <= 0: return None
    n = dv / d; return c1 + n * x, n, np.sqrt(rr2)

def circ(c, n, r, k):
    ref = np.array([1, 0, 0.0]) if abs(n[0]) < .9 else np.array([0, 1, 0.0])
    u = np.cross(ref, n); u /= np.linalg.norm(u); w = np.cross(n, u); t = np.linspace(0, 2 * np.pi, k, endpoint=False)
    return c + r * (np.cos(t)[:, None] * u + np.sin(t)[:, None] * w)

def groove_points(radii, b, k=360, faces=(0, 1, 2, 3), edges=True):
    """Points where each cut sphere meets the body surface. radii = list of radii; returns (pts, face_idx)."""
    bl = balls(b); out = []; fid = []
    for fi in faces:
        bc, bR = bl[fi]
        for c in CEN:
            for r in radii:
                res = sph_circle(c, r, bc, bR)
                if res is None: continue
                P = circ(*res, k)
                ok = np.ones(len(P), bool)
                for gi, (c2, R2) in enumerate(bl):
                    if gi != fi: ok &= np.linalg.norm(P - c2, axis=1) < R2 - 1e-7
                P = P[ok]
                if len(P): out.append(P); fid += [fi] * len(P)
    if edges:
        for i in range(4):
            for j in range(i + 1, 4):
                res = sph_circle(bl[i][0], bl[i][1], bl[j][0], bl[j][1])
                if res is None: continue
                P = circ(*res, 3 * k)
                ok = np.ones(len(P), bool)
                for gi, (c2, R2) in enumerate(bl):
                    if gi not in (i, j): ok &= np.linalg.norm(P - c2, axis=1) < R2 - 1e-7
                P = P[ok]
                if len(P): out.append(P); fid += [i] * len(P)
    return np.vstack(out), np.array(fid)

def visible(P, fid, cam_o, b):
    bl = balls(b)
    nrm = np.array([(P[i] - bl[fid[i]][0]) / bl[fid[i]][1] for i in range(len(P))])
    return ((cam_o - P) * nrm).sum(1) > 0

def project(X, rvec, tvec, f, cx, cy):
    R, _ = cv2.Rodrigues(np.asarray(rvec, float))
    Xc = X @ R.T + tvec
    return np.stack([f * Xc[:, 0] / Xc[:, 2] + cx, f * Xc[:, 1] / Xc[:, 2] + cy], 1), Xc
