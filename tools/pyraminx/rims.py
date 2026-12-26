"""Distance from each side of the flattened face to the first sticker pixel (rectify.py first).

    python tools/pyraminx/rims.py
"""

import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import numpy as np, cv2
from fit import *
# distance (px of a 960 px face side) from each side of the canonical triangle to the first sticker pixel
C = VERTS.mean(axis=0)
SIDES = {'L': {'outer a (top-left)': (0,1), 'outer b (left-bottom)': (1,2), 'central': (0,2)},
         'R': {'central': (0,1), 'outer b (bottom-right)': (1,2), 'outer a (top-right)': (0,2)}}
out = {}
for n in NAMES:
    for f in 'LR':
        m = photo_mask(n, f)
        for label, (i, j) in SIDES[f].items():
            a, b = VERTS[i], VERTS[j]
            t = (b - a) / np.linalg.norm(b - a); nin = np.array([-t[1], t[0]])
            if nin @ (C - a) < 0: nin = -nin
            vals = []
            for u in np.r_[np.arange(0.12, 0.23, 0.01), np.arange(0.45, 0.56, 0.01), np.arange(0.78, 0.89, 0.01)]:
                p0 = a + (b - a) * u
                for s in np.arange(-8, 70, 0.5):
                    p = p0 + nin * s
                    x, y = int(round(p[0])), int(round(p[1]))
                    if 0 <= x < SIZE and 0 <= y < SIZE and m[y, x] and m[int(round(p[1] + nin[1]*3)), int(round(p[0] + nin[0]*3))]:
                        vals.append(s); break
            key = 'central' if label == 'central' else label.split()[0] + ' ' + label.split()[1]
            out.setdefault(key, []).append(np.median(vals))
for k, v in out.items():
    print(f"{k:10s} median {np.median(v):5.1f} px  range {min(v):.1f}..{max(v):.1f}")
