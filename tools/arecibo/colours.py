"""Reads the colour of every piece off a photo laid under the model. python colours.py <dev-assets/hkcircles> <fit-out/arecibo>"""
import json
import math
import sys
from pathlib import Path

import cv2
import numpy as np

from arcs import middle, points
from camfit import back
from model import build

A, OUT = Path(sys.argv[1]), Path(sys.argv[2])
COUNT = {'arecibo-1': 3, 'arecibo-plus-1': 7, 'rainbow-1': 7, 'rainbow-2': 7, 'rainbow-3': 7, 'rainbow-plus-1': 7, 'pyramium-1': 7}
cams = json.loads((OUT / 'cams.json').read_text())
out = {}
for name, k in COUNT.items():
    cam = cams[name]
    img = cv2.imread(str(A / cam['file']))
    img = cv2.resize(img, None, fx=cam['scale'], fy=cam['scale'], interpolation=cv2.INTER_CUBIC)
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(float)
    inv = np.linalg.inv(np.array(cam['h']))
    w = np.exp(1j * math.radians(cam['turn']))
    pieces = build(cam['puzzle'])[2]
    got = []
    for l in pieces:
        m = middle(l)
        p = back(inv, np.array([[z.real, z.imag] for z in ((m + 0.6 * (q - m)) * w for q in points(l, 0.03))]))
        mask = np.zeros(img.shape[:2], np.uint8)
        cv2.fillPoly(mask, [np.round(p).astype(np.int32)], 1)
        got.append(np.median(lab[mask > 0], 0))
    got = np.float32(got)
    # Lightness counts less: shine and shade.
    best = cv2.kmeans(np.float32(got * [0.45, 1, 1]), k, None, (3, 100, 0.01), 40, cv2.KMEANS_PP_CENTERS)
    lab_of = best[1].ravel()
    cs = [np.median(got[lab_of == i], 0) for i in range(k)]
    bgr = cv2.cvtColor(np.uint8([cs]), cv2.COLOR_LAB2BGR)[0]
    d = np.array([[np.linalg.norm((g - c) * [0.45, 1, 1]) for c in cs] for g in got])
    s = np.sort(d, 1)
    print(name, [f'#{r:02x}{g:02x}{b:02x} x{(lab_of == i).sum()}' for i, (b, g, r) in enumerate(bgr)], 'unsure', [(i, lab_of[i]) for i in np.where(s[:, 0] > 0.6 * s[:, 1])[0]])
    out[name] = {'ink': [f'#{r:02x}{g:02x}{b:02x}' for b, g, r in bgr], 'of': lab_of.tolist()}
    show = np.full((620, 620, 3), 255, np.uint8)
    q = [np.array([[z.real, z.imag] for z in (z * w for z in points(l, 0.03))]) for l in pieces]
    al = np.concatenate(q)
    lo, hi = al.min(0), al.max(0)
    f = 600 / (hi - lo).max()
    for i, p in enumerate(q):
        z = np.round(((p - lo) * [1, -1] + [0, (hi - lo)[1]]) * f + 10).astype(np.int32)
        cv2.fillPoly(show, [z], bgr[lab_of[i]].tolist())
        cv2.polylines(show, [z], True, (0, 0, 0), 1, cv2.LINE_AA)
    out[name]['show'] = None
    cv2.imwrite(str(OUT / f'colour-{name}.png'), show)
(OUT / 'colours.json').write_text(json.dumps(out))
cv2.imwrite(str(OUT / 'colours.png'), np.vstack([np.hstack([cv2.imread(str(OUT / f'colour-{n}.png')) for n in r]) for r in (['arecibo-1', 'arecibo-plus-1', 'rainbow-1'], ['rainbow-3', 'rainbow-plus-1', 'pyramium-1'])]))
