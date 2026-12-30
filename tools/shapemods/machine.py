"""Ji's SQ1 Time Machine: its layer height and circle from one still of the maker's video, by marked points.
python tools/shapemods/machine.py -> fit-out/bigsq/machine.json. Marks are pixels of dev-assets/bigsq/video/tm1682.png."""
import sys, json; sys.path.insert(0, 'tools/shapemods')
import numpy as np
from scipy.optimize import least_squares
from trace import View, pose_from
c = np.tan(np.radians(15))
CORNERS = [((57, 393), (-1, 1, 1)), ((708, 405), (1, 1, 1)), ((308, 112), (-1, 1, -1)), ((890, 120), (1, 1, -1)), ((943, 668), (1, -1, -1)), ((290, 399), (-c, 1, 1)), ((462, 402), (c, 1, 1))]
# Points on the level cuts: x, z and the side of the middle.
LEVEL = [((107, 640), (-1, 1, 1)), ((746, 666), (1, 1, 1)), ((912, 362), (1, -1, 1)), ((325, 645), (-c, 1, 1)), ((495, 654), (c, 1, 1)), ((125, 738), (-1, 1, -1)), ((752, 762), (1, 1, -1)), ((925, 452), (1, -1, -1))]
# On the top: the ring's stickers begin (0), the band begins (1) and ends (2).
ROUND = [((205, 285), 0), ((768, 208), 0), ((240, 280), 1), ((727, 212), 1), ((275, 280), 2), ((690, 215), 2), ((310, 338), 1), ((570, 312), 2)]
size = (1089, 818); at = np.array([m for m, _ in CORNERS], float); pts = np.array([p for _, p in CORNERS], float); cam, e = pose_from(at, pts, size, 1500)
def on_top(cam, xy, y):
    v = View(cam, size, 10 ** 6); d = np.array([(xy[0] - v.c[0]) / v.f, (xy[1] - v.c[1]) / v.f, 1.]) @ v.R; p = v.o + d * (y - v.o[1]) / d[1]; return np.hypot(p[0], p[2])
def res(q):
    cam, h = q[:7], q[7]; v = View(cam, size, 10 ** 6); p = [(x, h * s, z) for _, (x, z, s) in LEVEL]
    return np.r_[(v.project(pts) - at).ravel(), (v.project(np.array(p)) - np.array([m for m, _ in LEVEL], float)).ravel()]
r = least_squares(res, np.r_[cam, .2], x_scale=np.r_[.1, .1, .1, .1, .1, 1, 300, .1], loss='soft_l1', f_scale=3); cam, h = r.x[:7], r.x[7]
rad = [[on_top(cam, m, 1 if k == 0 else .95) for m, j in ROUND if j == k] for k in range(3)]
print('off by %.1f px, h %.3f, f %.0f' % (np.sqrt(np.mean(res(r.x) ** 2)), h, cam[6]), 'ring from', np.round(rad[0], 3), 'band', np.round(rad[1], 3), 'to', np.round(rad[2], 3))
json.dump(dict(h=h, cam=cam.tolist(), size=size, rad=rad), open('fit-out/bigsq/machine.json', 'w'))
