"""Bodies and mechanisms shared by the fits."""
import itertools, numpy as np
G = (1 + 5 ** .5) / 2
nrm = lambda v: tuple(np.asarray(v, float) / np.linalg.norm(v))
CUBE = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]
DIAG = [nrm(v) for v in ((1, 1, 1), (-1, 1, -1), (1, -1, -1), (-1, -1, 1))]      # one end of each Skewb axis
OCTA = [nrm(v) for v in itertools.product((1, -1), repeat=3)]
DODECA = [nrm(v) for a in (1, -1) for b in (G, -G) for v in ((0, a, b), (a, b, 0), (b, 0, a))]   # cube axes are its 2-fold axes
def turned(ns, R): return [tuple(np.asarray(R) @ np.asarray(n)) for n in ns]
def verts(ns, ds=1.):
    """Corners of the solid n.p <= d with the faces that meet there."""
    ns = np.asarray(ns, float); ds = np.broadcast_to(np.asarray(ds, float), len(ns)); out = {}
    for t in itertools.combinations(range(len(ns)), 3):
        A = ns[list(t)]
        if abs(np.linalg.det(A)) < 1e-6: continue
        p = np.linalg.solve(A, ds[list(t)])
        if (ns @ p < ds + 1e-7).all(): out.setdefault(tuple(np.round(p, 6)), set()).update(t)
    return [(np.array(p), sorted(f)) for p, f in out.items()]
def frame(up, front):
    """Rotation that brings `up` to +y and `front` towards +z."""
    y = np.asarray(up, float); y = y / np.linalg.norm(y); z = np.asarray(front, float); z = z - y * (z @ y); z /= np.linalg.norm(z); return np.array([np.cross(y, z), y, z])
TETRA = [(0., 1., 0.)] + [(np.sin(a) * 8 ** .5 / 3, -1 / 3, np.cos(a) * 8 ** .5 / 3) for a in (np.pi, np.pi / 3, -np.pi / 3)]   # corner directions, U on top; faces are opposite
