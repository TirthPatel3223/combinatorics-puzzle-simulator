"""Rhomdo Plus: which one-turn images of the twelve cuts could be the extra short lines. For each face P and each stop, the other cuts seen by the turned layer, drawn on P's neighbours and on P."""
import sys, numpy as np
from rhomdoface import N, frame, clip
from PIL import Image, ImageDraw
d = float(sys.argv[1]) if len(sys.argv) > 1 else .68
def rot(n, t):
    K = np.array([[0, -n[2], n[1]], [n[2], 0, -n[0]], [-n[1], n[0], 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
def key(v): return tuple(np.round(v + 0., 4))
home = {key(n) for n in N}; out = {}
for pi, p in enumerate(N):
    u, w = frame(p); near = [(i, np.degrees(np.arctan2(m @ w, m @ u)) % 360, round(m @ p, 3)) for i, m in enumerate(N) if -.2 < m @ p < .9]
    if pi in (0, 6): print('face', pi, sorted((round(z, 2), c, i) for i, z, c in near))
    st = {}
    for i, a, c in near:
        for j, b, e in near:
            if c == e and i != j: st.setdefault(round((b - a) % 360, 2), []).append((i, j, c))
    if pi in (0, 6): print('  stops', {k: len(v) for k, v in sorted(st.items())}, [k for k, v in sorted(st.items()) if any(x[2] == .5 for x in v)])
    for t, v in st.items():
        if not any(x[2] == .5 for x in v): continue
        R = rot(p, np.radians(t))
        for i, a, c in near:
            m = R.T @ N[i]
            if key(m) not in home: out.setdefault(key(m), []).append((pi, t, i))
print(len(out), 'distinct image cuts')
S = 620; im = Image.new('RGB', (S * 2, S), 'white'); g = ImageDraw.Draw(im); col = {}
for j, k in enumerate((0, 6)):
    n = N[k]; u, w = frame(n); P = clip(n, u, w, [(m @ u, m @ w, 1 - m @ n) for m in N if abs(m @ n) < .999]); X = lambda p: (S * j + S / 2 + p[0] * 290, S / 2 - p[1] * 290)
    g.polygon([X(p) for p in P], outline='black', width=3)
    def seg(m, poly):
        A, B, C = m @ u, m @ w, d - m @ n; pts = []
        for q in range(len(poly)):
            p, r = poly[q], poly[(q + 1) % len(poly)]; f, h = A * p[0] + B * p[1] - C, A * r[0] + B * r[1] - C
            if f * h < 0: pts.append(p + (r - p) * f / (f - h))
        return pts
    for m, why in out.items():
        m = np.array(m)
        for pi in {x[0] for x in why}:
            L = P
            if pi != k:                                       # only inside the layer that turned
                q = N[pi]; L = clip(n, u, w, [(m2 @ u, m2 @ w, 1 - m2 @ n) for m2 in N if abs(m2 @ n) < .999] + [(-(q @ u), -(q @ w), q @ n - d)])
            if len(L) < 3: continue
            s = seg(m, L)
            if len(s) == 2:
                ang = why[0][1]; g.line([X(s[0]), X(s[1])], fill=['red', 'blue', 'green', 'orange', 'purple', 'cyan', 'magenta', 'brown'][int(ang) % 8], width=1)
    for m in N:
        if abs(m @ n) < .999:
            s = seg(m, P)
            if len(s) == 2: g.line([X(s[0]), X(s[1])], fill='black', width=3)
im.save('dev-assets/prisms13/rx.png')
