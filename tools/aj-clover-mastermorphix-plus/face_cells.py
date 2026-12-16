"""Rasterise the cells of the 12-edge-sphere arrangement on one (optionally domed) tetrahedron face."""
import itertools, sys
import numpy as np
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt

def build(rs, rb, dome, out, N=900, extra=None):
    n = np.array([1, 1, -1.0]) / np.sqrt(3)
    c0 = n / np.sqrt(3)
    verts = np.array([[1, 1, 1], [1, -1, -1], [-1, 1, -1.0]])
    e1 = verts[0] - c0; e1 /= np.linalg.norm(e1)
    e2 = np.cross(n, e1)
    cen = np.array([p for p in itertools.product([-1, 0, 1], repeat=3) if sum(abs(v) for v in p) == 2], float)
    L = 1.25
    u, v = np.meshgrid(np.linspace(-L, L, N), np.linspace(1.75, -1.0, N))  # v up
    # dome: sphere through the 3 vertices, apex bulge `dome` above the plane (dome=0 -> flat)
    rin = np.linalg.norm(verts[0] - c0)  # circumradius of face = 1.633
    if dome > 1e-9:
        Rd = (rin ** 2 + dome ** 2) / (2 * dome)
        h = np.sqrt(np.maximum(Rd ** 2 - (u ** 2 + v ** 2), 0)) - (Rd - dome)
    else:
        h = np.zeros_like(u)
    P = c0[None, None, :] + u[..., None] * e2 + v[..., None] * e1 + h[..., None] * n
    sig = []
    for c in cen:
        d = np.linalg.norm(P - c, axis=-1)
        sig.append(d < rs); sig.append(d < rb)
    sig = np.array(sig)
    key = np.zeros(u.shape, np.int64)
    for i, s in enumerate(sig): key |= (s.astype(np.int64) << i)
    # inside the face triangle (flat approximation of the three edge lines)
    tri = np.ones(u.shape, bool)
    vs = [np.array([np.dot(x - c0, e2), np.dot(x - c0, e1)]) for x in verts]
    for a, b in zip(vs, vs[1:] + vs[:1]):
        ed = b - a; nn = np.array([ed[1], -ed[0]]); nn /= np.linalg.norm(nn)
        if nn @ (-a) > 0: nn = -nn  # centre is the origin: make nn point away from it
        tri &= ((u - a[0]) * nn[0] + (v - a[1]) * nn[1]) < 0.0
    img = np.zeros(u.shape + (3,))
    rng = np.random.default_rng(1)
    for k in np.unique(key[tri]):
        m = (key == k) & tri
        img[m] = rng.uniform(0.35, 1, 3)
    # boundaries
    edge = np.zeros(u.shape, bool)
    edge[:-1, :] |= key[:-1, :] != key[1:, :]; edge[:, :-1] |= key[:, :-1] != key[:, 1:]
    img[edge] = 0
    img[~tri] = 1
    plt.imsave(out, img)
    print('cells on face:', len(np.unique(key[tri])))

if __name__ == '__main__':
    a = sys.argv
    build(float(a[1]), float(a[2]), float(a[3]), a[4])
