"""Jumble Prism: radius of the sticker arc on a square side, from the shop's photo. Prism edge = 1."""
import json, numpy as np
from PIL import Image
from scipy.optimize import least_squares
from posefit import project
A = 'dev-assets/prisms13/photos/mf8-oskar-jumble-prism-i-1.jpg'; size = Image.open(A).size
s3 = 3 ** .5; az = lambda t, y: np.array([np.sin(np.radians(t)) / s3, y, np.cos(np.radians(t)) / s3])
# corners by azimuth of the vertical edge (yellow 0, red 240, blue 120) and end; the end in view is up
P = [az(0, .5), az(240, .5), az(0, -.5), az(240, -.5), az(120, .5)]; M = [(455, 300), (835, 1465), (1245, 35), (1600, 1040), (25, 995)]
P += [(P[0] + P[3]) / 2, (P[0] + P[1]) / 2, (P[2] + P[3]) / 2, (P[0] + P[1] + P[4]) / 3]; M += [(1055, 700), (635, 885), (1428, 540), (400, 918)]
T = np.array(M) / 4 + (455, 205); P = np.array(P); best = None
for i in range(40):
    q = np.r_[np.random.default_rng(i).normal(size=3) * 1.5, .23, 0, np.log(6.), np.log(1.5), 0, 0]
    r = least_squares(lambda c: np.r_[(project(c, P, size) - T).ravel(), .3 * (c[5] - np.log(6)), 1000 * c[7:]], q, loss='soft_l1', f_scale=3)
    if best is None or r.cost < best.cost: best = r
cam = best.x; e = project(cam, P, size) - T; print('rms', np.sqrt((e ** 2).sum(1).mean()).round(2), np.round(e, 1).tolist())
c = P[5]; u = az(240, 0) - az(0, 0); u /= np.linalg.norm(u); v = np.array([0, 1., 0])
for x, y in [(822, 845), (1325, 605), (942, 1018), (1318, 850), (1120, 1080)]:
    t = np.array([x, y]) / 4 + (455, 205); q = least_squares(lambda q: project(cam, (c + q[0] * u + q[1] * v)[None], size)[0] - t, [.1, .1]).x; print('radius', np.hypot(*q).round(3))
json.dump(dict(cams={'photos/mf8-oskar-jumble-prism-i-1.jpg': dict(cam=cam.tolist())}), open('fit-out/prisms/jumble.json', 'w'))
