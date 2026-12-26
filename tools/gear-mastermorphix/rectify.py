"""Unroll photo patches onto the piece charts: python rectify.py [cameras.json]"""
import json, sys, os
import cv2, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from geom import *
from photos import OUT, load
from cameras import ITEMS, FAM
Z = 260
WIN = dict(gear=(-.62, .62, -.62, .62), plate=(-.62, .62, -.62, .62), tri=(-.42, .42, -.42, .42), brk=(-.62, .62, -.62, .62), tip=(-.75, .75, -.55, .75))

def patch(im, cam, chart, m, sh, win, z=Z):
    x0, x1, y0, y1 = win
    X, Y = np.meshgrid(np.arange(x0, x1, 1 / z), np.arange(y1, y0, -1 / z))
    D = dirs(chart, np.stack([X.ravel(), Y.ravel()], 1)) @ m.T
    r = np.min([cap_radius(D, N, sh[4], sh[5]) for N in TET], 0)
    q = cam.project(D * r[:, None]).astype(np.float32)
    return cv2.remap(im, q[:, 0].reshape(X.shape), q[:, 1].reshape(X.shape), cv2.INTER_LINEAR, borderValue=(255, 255, 255))

if __name__ == '__main__':
    q = json.load(open(f'{OUT}/' + (sys.argv[1] if len(sys.argv) > 1 else 'cameras.json')))
    sh = q['shape']
    ims = {n: load(n) for n in q['cams']}
    cams = {n: Cam(np.array(c['R0']), c['p']) for n, c in q['cams'].items()}
    for f in ('gear', 'plate', 'tip', 'tri'):
        tiles = []
        for n in cams:
            for g, m, s in ITEMS:
                if g != f: continue
                d = m @ FAM[f][0][2] * 1.1
                if cams[n].facing(d[None], (m @ N0)[None])[0] < .55: continue
                if n == 'move' and (m @ N0 - N0).any(): continue
                t = patch(ims[n], cams[n], FAM[f][0], m, sh, WIN[f])
                h, w = t.shape[:2]
                if (np.all(t == 255, 2)).mean() > .3: continue
                cv2.putText(t, n, (5, 15), 0, .5, (255, 0, 255), 1)
                cv2.drawMarker(t, (int(-WIN[f][0] * Z), int(WIN[f][3] * Z)), (255, 0, 255), 0, 12, 1)
                tiles.append(t)
        c = 5
        while len(tiles) % c: tiles.append(np.full_like(tiles[0], 255))
        cv2.imwrite(f'{OUT}/rect_{f}.png', np.vstack([np.hstack(tiles[i:i + c]) for i in range(0, len(tiles), c)]))
        print(f, len(tiles))
