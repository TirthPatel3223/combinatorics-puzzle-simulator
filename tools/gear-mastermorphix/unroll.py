"""One photo unrolled on a chart with a grid and the sticker sketches: python unroll.py PHOTO CHART x0 x1 y0 y1 [i]"""
import json, os, sys
import cv2, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from geom import *
from photos import OUT, load
from cameras import ITEMS, FAM
from sketches import curve
q = json.load(open(f'{OUT}/sketch.json'))


def unroll(n, chart, m, win, Z=900):
    x0, x1, y0, y1 = win; cam = Cam(np.array(q['cams'][n]['R0']), q['cams'][n]['p']); im = load(n)
    X, Y = np.meshgrid(np.arange(x0, x1, 1 / Z), np.arange(y1, y0, -1 / Z))
    D = dirs(chart, np.stack([X.ravel(), Y.ravel()], 1)) @ m.T; p = cam.project(D * surface(D, q['surf'])[:, None]).astype(np.float32)
    o = cv2.remap(im, p[:, 0].reshape(X.shape), p[:, 1].reshape(X.shape), cv2.INTER_CUBIC, borderValue=(200, 0, 200))
    o = np.clip(255 * (o / 255.) ** .55, 0, 255).astype(np.uint8)
    C = m @ chart.T
    for f, g, s in ITEMS:
        d = dirs(FAM[f][0], curve(f, q['shapes'][f]) * ([-1, 1] if s < 0 else 1)) @ g.T @ C
        if d[:, 2].min() < .3: continue
        u = d[:, :2] / d[:, 2:]; cv2.polylines(o, [np.round(np.stack([(u[:, 0] - x0) * Z, (y1 - u[:, 1]) * Z], 1) * 16).astype(np.int32)], True, (255, 0, 255), 1, cv2.LINE_AA, 4)
    for t in np.round(np.arange(-1, 1, .1), 1):
        if x0 < t < x1: a = int((t - x0) * Z); cv2.line(o, (a, 0), (a, 8), (0, 255, 255), 2); cv2.putText(o, str(t), (a + 2, 20), 0, .45, (0, 255, 255), 1)
        if y0 < t < y1: a = int((y1 - t) * Z); cv2.line(o, (0, a), (8, a), (0, 255, 255), 2); cv2.putText(o, str(t), (10, a), 0, .45, (0, 255, 255), 1)
    return o


if __name__ == '__main__':
    n, c = sys.argv[1:3]; win = [float(a) for a in sys.argv[3:7]]; chart = dict(edge=EDGE, face=FACE, tip=TIP, plate=PLATE)[c]
    cam = Cam(np.array(q['cams'][n]['R0']), q['cams'][n]['p']); out = []
    v = cam.eye / np.linalg.norm(cam.eye); ms = sorted(G, key=lambda m: -(m @ chart[2] @ v)); seen = []
    for m in ms:
        if any(np.allclose(m @ chart[2], s) for s in seen) and c != 'edge': continue
        seen.append(m @ chart[2]); out.append(unroll(n, chart, m, win))
        if len(out) == int(sys.argv[7] if len(sys.argv) > 7 else 2): break
    cv2.imwrite(f'{OUT}/unroll.png', np.hstack(out))
