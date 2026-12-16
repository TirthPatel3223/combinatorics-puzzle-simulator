"""Predict the groove circles a set of edge-midpoint spheres leave on one tetrahedron face."""
import itertools, sys
import numpy as np
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt

def run(rs, rb, out, extra=()):
    n = np.array([1, 1, -1.0]) / np.sqrt(3)
    c0 = n / np.sqrt(3)  # face centre
    verts = np.array([[1, 1, 1], [1, -1, -1], [-1, 1, -1.0]])
    # in-plane basis: e1 toward vertex V1 (top), e2 perpendicular
    e1 = (verts[0] - c0); e1 /= np.linalg.norm(e1)
    e2 = np.cross(n, e1)
    P = lambda x: np.array([np.dot(x - c0, e2), np.dot(x - c0, e1)])
    centers = [np.array(p, float) for p in itertools.product([-1, 0, 1], repeat=3) if sum(abs(v) for v in p) == 2]
    fig, ax = plt.subplots(figsize=(7, 7))
    tri = np.array([P(v) for v in verts]); ax.fill(*tri.T, color='#eee')
    for c in centers:
        d = np.dot(n, c) - np.dot(n, c0)
        for r, col in [(rs, 'b'), (rb, 'r')] + [(e, 'g') for e in extra]:
            if r * r - d * d <= 0: continue
            rr = np.sqrt(r * r - d * d)
            p = P(c)
            ax.add_patch(plt.Circle(p, rr, fill=False, color=col, lw=1))
    ax.plot(*np.vstack([tri, tri[:1]]).T, 'k-')
    ax.set_xlim(-1.3, 1.3); ax.set_ylim(-1.3, 1.6); ax.set_aspect('equal'); ax.set_title(f'rs={rs} rb={rb}')
    fig.savefig(out, dpi=90)

if __name__ == '__main__':
    run(float(sys.argv[1]), float(sys.argv[2]), sys.argv[3])
