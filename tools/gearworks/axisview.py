"""A piece seen along its own axis, straight from the photo (no averaging). python axisview.py key sym axis r out"""
import sys, cv2, numpy as np
from faces import *
from outlines import frame
from crazy_pose import sample
key, sym, kind, r, out = sys.argv[1:6]; r = float(r)
ax = dict(corner=((1,1,1),(0,0,1)), edge=((0,1,1),(1,0,0)), centre=((0,0,1),(1,0,0)))[kind]
a = np.linspace(-r, r, 560); U, V = np.meshgrid(a, -a); d = np.stack([U, V, np.ones_like(U)], -1) @ frame(*ax).T
if kind == 'corner':
    i = np.argmax(d, -1)[..., None]; g = lambda k: np.take_along_axis(d, (i + k) % 3, -1)[..., 0]; z = g(0); x, y = g(1) / z, g(2) / z
elif kind == 'edge': z = np.maximum(d[..., 1], d[..., 2]); x, y = d[..., 0] / z, np.minimum(d[..., 1], d[..., 2]) / z
else: x, y = d[..., 0], d[..., 1]
T = []
for f in FACES[key]:
    c, m, s = load(f, sym); im = np.stack([sample(c[..., k].astype(np.float32), x, y) for k in range(3)], -1).clip(0, 255).astype(np.uint8)
    for t in range(0, 360, 20): cv2.line(im, (280, 280), (int(280 + 280 * np.cos(np.radians(t))), int(280 - 280 * np.sin(np.radians(t)))), (0, 0, 255) if t % 60 == 0 else (0, 160, 0), 1)
    for q in (.1, .2, .3, .4): cv2.circle(im, (280, 280), int(q / r * 280), (255, 0, 255), 1)
    T.append(im)
cv2.imwrite(out, np.hstack(T))
