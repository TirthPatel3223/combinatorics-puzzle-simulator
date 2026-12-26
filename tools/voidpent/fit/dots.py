"""Measure the round stickers on the walls of the front face's hole in mf8's two face-on photos: how flat they
look (short/long axis, which gives the walls' lean) and how wide they are, next to what the model predicts.

  python tools/voidpent/fit/dots.py
"""
import json, os, sys
import numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from camera import N, V, project, eye

HOLE, SLOPE, DEPTH, RADIUS = 0.338, 0.53, 0.118, 0.105
cameras = json.load(open('fit-out/voidpent/cameras.json'))
for name in ('mf8-white', 'mf8-gray', 'mf8-green-scrambled'):
    c = cameras[name]; cam = np.array(c['cam'])
    im = cv2.resize(cv2.imread(c['file']), None, fx=4, fy=4, interpolation=cv2.INTER_CUBIC)
    # sticker colour (or white, gray) against the black wall
    bright = cv2.morphologyEx((im.max(axis=2) > 90).astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    _, label = cv2.connectedComponents(bright, connectivity=4)
    n = N[0]; vs = V[np.abs(V @ n - 1) < 1e-6]
    mids = [(a + b) / 2 for i, a in enumerate(vs) for b in vs[i + 1:] if np.linalg.norm(a - b) < 0.9]
    found, predicted = [], []
    for m in mids:
        e = -(m - n) / np.linalg.norm(m - n)
        at = n * (1 - DEPTH) + e * (HOLE - SLOPE * DEPTH)
        normal = SLOPE * n - e; normal /= np.linalg.norm(normal)
        a = np.cross(n, e); b = np.cross(normal, a)
        rim = np.array([at + RADIUS * (np.cos(t) * a + np.sin(t) * b) for t in np.linspace(0, 2 * np.pi, 90)])
        q = (project(rim, cam, c['w'], c['h']) * 4).astype(np.float32)
        model = cv2.fitEllipse(q)
        x, y = np.round(q.mean(0)).astype(int)
        k = label[y, x]
        if k == 0: continue
        blob = cv2.findContours((label == k).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0][0]
        area = cv2.contourArea(blob)
        if not 0.5 < area / cv2.contourArea(q) < 1.8: continue   # merged with something else
        photo = cv2.fitEllipse(blob)
        found.append((min(photo[1]) / max(photo[1]), max(photo[1])))
        predicted.append((min(model[1]) / max(model[1]), max(model[1])))
    f, p = np.array(found), np.array(predicted)
    print(f'{name:22} {len(f)} dots  short/long photo {np.median(f[:, 0]):.2f} model {np.median(p[:, 0]):.2f}'
          f'   long axis photo/model {np.median(f[:, 1] / p[:, 1]):.2f}')
