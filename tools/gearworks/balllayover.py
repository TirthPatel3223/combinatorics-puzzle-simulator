"""Lays the stickers of the final Gear Ball over the four pictures whose camera ball.py found. Control: the stickers turned by 12° about x."""
import json, os, cv2, numpy as np
from outlines import *
from ball import masks, seen
from crazy_pose import rot
mesh = json.load(open(os.path.join(OUT, 'mesh-qiyi-gear-ball.json'))); P = json.load(open(os.path.join(OUT, 'ball-poses.json'))); sheet = []
S = [(np.float64(s['p']).reshape(-1, 3), np.reshape(s['t'], (-1, 3))) for b in mesh for s in b['s']]
FLIP = np.eye(3)[[1, 0, 2]]
def draw(p, shape, W, K=3):
    M = np.zeros((shape[0] * K, shape[1] * K), np.uint8)
    for v, t in S:
        v = v @ W.T; x, y, ok = seen(p, v / np.linalg.norm(v, axis=1)[:, None]); q = np.stack([(x + .5) * K, (y + .5) * K], 1)
        for f in t[ok[t].all(1)]: cv2.fillConvexPoly(M, np.int32(np.round(q[f] * 8)), 1, shift=3)
    return cv2.resize(M.astype(np.float32), (shape[1], shape[0]), interpolation=cv2.INTER_AREA)
for k, ((im, m, c), p) in enumerate(zip(masks(), P)):
    disc = np.zeros(m.shape, np.float32); cv2.circle(disc, (int(p[3]), int(p[4])), int(p[5] * .9), 1, -1); D = lambda M: 2 * ((M > .5) & (m > .5) & (disc > 0)).sum() / (((M > .5) & (disc > 0)).sum() + ((m > .5) & (disc > 0)).sum())
    best = max(((D(draw(p, m.shape, W)), i, W) for i, W in enumerate([np.eye(3), FLIP, rot((0, 0, 1), 90), rot((0, 0, 1), 90) @ FLIP])), key=lambda t: t[0]); M = draw(p, m.shape, best[2]); w = D(draw(p, m.shape, best[2] @ rot((1, 0, 0), 12)))
    print(f'qiyi-gear-ball picture {k}   Dice {best[0]:.3f}   control {w:.3f}   (held {best[1]})', flush=True)
    L = im.copy(); cv2.drawContours(L, cv2.findContours(np.uint8(M > .5), 1, 1)[0], -1, (0, 0, 255), 1); r = int(p[5] * 1.1); a, b = max(int(p[4]) - r, 0), max(int(p[3]) - r, 0); f = np.dstack([(m > .5) * 255, ((m > .5) & (M > .5)) * 255, (M > .5) * 255]).astype(np.uint8)
    sheet.append(np.vstack([cv2.resize(x[a:a + 2 * r, b:b + 2 * r], (420, 420), interpolation=2) for x in (im, L, f)]))
cv2.imwrite(os.path.join(OUT, 'layover-qiyi-gear-ball.png'), np.hstack(sheet))
