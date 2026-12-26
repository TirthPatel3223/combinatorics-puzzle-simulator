"""Cameras of the Jumble Prism photos from marked corners. Prism edge = 1, upright edges at 0, 120, 240 degrees."""
import json, numpy as np
from PIL import Image
from scipy.optimize import least_squares
from posefit import project
s3 = 3 ** .5; az = lambda t, y: np.array([np.sin(np.radians(t)) / s3, y, np.cos(np.radians(t)) / s3]); A = 'dev-assets/prisms13/'; out = json.load(open('fit-out/prisms/jumble.json')); a, b, c, h = 0, 240, 120, .5
P = lambda *k: np.mean(k, 0)
SETS = {'photos/mf8-oskar-jumble-prism-ii-1.jpg': (lambda x, y: (450 + x / 2.0889, 222 + y / 2.0889), [(az(0, h), 252, 128), (az(240, h), 440, 705), (az(0, -h), 648, -5), (az(240, -h), 818, 490), (az(120, h), 28, 482), (P(az(0, h), az(240, -h)), 555, 310), (P(az(0, h), az(240, h)), 348, 408), (P(az(0, -h), az(240, -h)), 732, 228), (P(az(0, h), az(240, h), az(120, h)), 222, 432)]),
 'museum/02973-01.jpg': (lambda x, y: (x / 2.6857, y / 2.6857), [(az(0, -h), 370, 365), (az(240, -h), 795, 92), (az(120, -h), 148, 5), (az(0, h), 330, 932), (az(240, h), 716, 612), (P(az(0, h), az(240, -h)), 572, 518), (P(az(0, -h), az(240, -h)), 605, 215), (P(az(0, -h), az(120, -h)), 228, 162), (P(az(120, -h), az(240, -h)), 465, 42), (P(az(0, -h), az(240, -h), az(120, -h)), 435, 135), (P(az(0, h), az(240, h)), 540, 772)])}
for f, (to, marks) in SETS.items():
    size = Image.open(A + f).size; Q = np.array([m[0] for m in marks]); T = np.array([to(*m[1:]) for m in marks]); best = None
    for i in range(40):
        q = np.r_[np.random.default_rng(i).normal(size=3) * 1.5, 0, 0, np.log(5.), np.log(1.5), 0, 0]
        r = least_squares(lambda c: np.r_[(project(c, Q, size) - T).ravel(), .3 * (c[5] - np.log(5)), 1000 * c[7:]], q, loss='soft_l1', f_scale=3)
        if best is None or r.cost < best.cost: best = r
    print(f, 'rms', np.sqrt(((project(best.x, Q, size) - T) ** 2).sum(1).mean()).round(2), 'px of', size[0]); out['cams'][f] = dict(cam=best.x.tolist())
json.dump(out, open('fit-out/prisms/jumble.json', 'w'))
