"""Draws circles round the origin (every 0.1 pitch) over a rectified photo, to read radii off. python tools/clocks/grid.py <flat.png> <id> r0 r1"""
import sys; sys.path.insert(0, 'tools/clocks')
from fit import L
import numpy as np
from PIL import Image, ImageDraw
f, name, r0, r1 = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
im = Image.open(f).convert('RGB').resize((1650, 1650)); D = np.array(L[name]['dials']); far = np.hypot(*D.T).max() + .9; s = 825 / far
d = ImageDraw.Draw(im)
for r in np.arange(r0, r1 + .01, .1):
    d.ellipse([825 - r * s, 825 - r * s, 825 + r * s, 825 + r * s], outline=(255, 0, 0) if abs(r * 2 - round(r * 2)) < .01 else (0, 200, 0)); d.text((827, 825 - r * s), f'{r:.1f}', fill='red')
for x, y in D:
    d.ellipse([825 + (x - .5) * s, 825 - (y + .5) * s, 825 + (x + .5) * s, 825 - (y - .5) * s], outline=(255, 160, 0))
im.save('fit-out/clocks/grid.png')
