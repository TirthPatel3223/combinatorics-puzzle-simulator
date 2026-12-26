"""Trapezo-rhombic dodecahedron: the lines twelve equal face cuts draw on a trapezoid and on a rhombus, for several depths."""
import numpy as np
from PIL import Image, ImageDraw
a = np.radians
N = [np.array([np.cos(a(60 * k)), np.sin(a(60 * k)), 0]) for k in range(6)]
c, s = (2 / 3) ** .5, (1 / 3) ** .5
N += [np.array([s * np.cos(a(30 + 120 * k)), s * np.sin(a(30 + 120 * k)), e * c]) for e in (1, -1) for k in range(3)]
def frame(n):
    u = np.cross([0, 0, 1.], n); u /= np.linalg.norm(u); return u, np.cross(n, u)
def clip(n, u, w, cuts, L=3):
    P = [np.array(p, float) for p in ((-L, -L), (L, -L), (L, L), (-L, L))]
    for A, B, C in cuts:                    # A x + B y <= C
        Q = []
        for i in range(len(P)):
            p, q = P[i], P[(i + 1) % len(P)]; f, g = A * p[0] + B * p[1] - C, A * q[0] + B * q[1] - C
            if f <= 0: Q.append(p)
            if f * g < 0: Q.append(p + (q - p) * f / (f - g))
        P = Q
    return P
if __name__ == '__main__':
    ds = [.5, .55, .6, .65, .7, .75]; S = 260; im = Image.new('RGB', (S * 2 * len(ds) // 1, 2 * S * 2 // 1 // 1), 'white'); im = Image.new('RGB', (S * len(ds), S * 2), 'white'); g = ImageDraw.Draw(im)
    for i, d in enumerate(ds):
        for j, k in enumerate((0, 6)):
            n = N[k]; u, w = frame(n); body = [(m @ u, m @ w, 1 - m @ n) for m in N if abs(m @ n) < .999]; P = clip(n, u, w, body)
            X = lambda p: (S * i + S / 2 + p[0] * 120, S * j + S / 2 - p[1] * 120)
            g.polygon([X(p) for p in P], outline='black', width=2)
            for m in N:
                if abs(m @ n) > .999: continue
                A, B, C = m @ u, m @ w, d - m @ n; pts = []
                for q in range(len(P)):
                    p, r = P[q], P[(q + 1) % len(P)]; f, h = A * p[0] + B * p[1] - C, A * r[0] + B * r[1] - C
                    if f * h < 0: pts.append(p + (r - p) * f / (f - h))
                if len(pts) == 2: g.line([X(pts[0]), X(pts[1])], fill=['red', 'blue', 'green', 'orange'][int(round((1 - m @ n) * 3)) % 4], width=2)
            g.text((S * i + 5, S * j + 5), f'd={d}', fill='black')
    im.save('dev-assets/prisms13/rf.png')
