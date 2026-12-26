"""Rhomdo Plus: which plane splits the edge pieces. Marks on the short extra lines, carried back to 3D with the fitted cameras, against every image of a cut after one turn to a stop."""
import json, numpy as np
from scipy.optimize import least_squares
from PIL import Image
from posefit import project, val
from rhomdoface import N, frame
from rhomdo import A, C, surf
J = json.load(open('fit-out/prisms/rhomdo.json')); d = float(np.mean(J['params'])); S = surf([d, d]); a = np.radians
def rot(n, t):
    K = np.array([[0, -n[2], n[1]], [n[2], 0, -n[0]], [-n[1], n[0], 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
cand = {}
for pi, p in enumerate(N):
    u, w = frame(p); near = [(i, np.degrees(np.arctan2(m @ w, m @ u)), round(m @ p, 3)) for i, m in enumerate(N) if -.2 < m @ p < .9]
    for i, x, c in near:
        for j, y, e in near:
            if c != e or i == j: continue
            t = round((y - x) % 360, 2)
            for k, *_ in near:
                m = rot(p, a(t)).T @ N[k]
                if not any(np.allclose(m, q, atol=1e-4) for q in N): cand.setdefault(tuple(np.round(m, 4) + 0.), set()).add((pi, t, k))
def back(photo, face, x, y):
    cam = np.array(J['cams'][photo]['cam']); size = Image.open(A + photo).size; n = N[face]; u, w = frame(n)
    r = least_squares(lambda q: (project(cam, (n + q[0] * u + q[1] * w)[None], size)[0] - (x, y)) / 100, [0, 0]).x; return n + r[0] * u + r[1] * w
SPLIT = {'0-6 (trapezoid, rhombus)': [(C % 1, 0, 258, 345, 337, 405), (C % 1, 6, 247, 345, 197, 362)], '0-9': [(C % 1, 0, 552, 345, 478, 405)], '0-5 left': [(C % 1, 0, 397, 545, 375, 455), (C % 1, 5, 397, 552, 370, 603)],
  '0-5 right': [(C % 1, 0, 417, 545, 438, 455), (C % 1, 5, 417, 552, 443, 603)], '6-8': [(C % 3, 6, 341, 398, 361, 488), (C % 3, 8, 336, 383, 243, 345)], '6-7': [(C % 3, 6, 517, 393, 498, 485)], '6-0': [(C % 3, 6, 338, 640, 357, 548)], '6-1': [(C % 3, 6, 520, 638, 497, 545)]}
for name, ls in SPLIT.items():
    P = np.array([back(f, k, *q) for f, k, x0, y0, x1, y1 in ls for q in ((x0, y0), (x1, y1))])
    r = sorted((np.sqrt(np.mean((P @ np.array(m) - d) ** 2)), m) for m in cand)[:4]
    print(name); [print('   %.3f' % e, m, sorted(cand[m])[:4]) for e, m in r]
