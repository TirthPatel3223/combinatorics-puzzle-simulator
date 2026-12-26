"""Average sticker masks on the piece charts, with a grid to read starting values from: python consensus.py cameras.json|fit.json"""
import json, sys, os
import cv2, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from geom import *
from photos import OUT, load, masks
from cameras import ITEMS, FAM, SKIP, rigid
from fit import stand
WIN = dict(gear=(-.36, .36, -.36, .36), plate=(-.48, .48, -.48, .48), tri=(-.3, .16, -.16, .3), brk=(.28, .68, -.32, .32), tip=(-.36, .36, .0, .4))


def average(q, Z=500, surf=None):
    sh = q['surf']
    out = {}
    cams = {n: Cam(np.array(c['R0']), c['p']) for n, c in q['cams'].items()}
    U = {n: np.any(list(masks(load(n)).values()), 0).astype(np.float32) for n in cams}
    for f, (x0, x1, y0, y1) in WIN.items():
        X, Y = np.meshgrid(np.arange(x0, x1, 1 / Z), np.arange(y1, y0, -1 / Z))
        A = np.zeros(X.shape); B = np.zeros(X.shape); used = []
        for n, cam in cams.items():
            for i, (g, m, s) in enumerate(ITEMS):
                if g != f or not rigid(n, i): continue
                d = m @ FAM[f][0][2]
                if cam.facing(d[None], (m @ N0)[None])[0] < .4: continue
                D = dirs(FAM[f][0], np.stack([s * X.ravel(), Y.ravel()], 1)) @ m.T; N = m @ N0
                r = height(f, D, sh)
                P = D * r[:, None]; p = cam.project(P)
                if any(np.hypot(*(p.mean(0) - a)) < 25 for a in SKIP.get(n, [])): continue
                c = cam.facing(P, np.broadcast_to(N, P.shape)).reshape(X.shape)
                p = p.astype(np.float32)
                H, W = U[n].shape
                if p.min() < 0 or p[:, 0].max() > W or p[:, 1].max() > H or c.mean() < (.6 if f == 'plate' else .45): continue
                w = np.maximum(c, 0) ** 2
                v = cv2.remap(U[n], p[:, 0].reshape(X.shape), p[:, 1].reshape(X.shape), cv2.INTER_LINEAR)
                A += w * v; B += w; used.append(n)
        out[f] = (A / np.maximum(B, 1e-9), used)
    return out


if __name__ == '__main__':
    q = json.load(open(f'{OUT}/{sys.argv[1]}'))
    from sketches import curve, P0
    K = q.get('shapes') if len(sys.argv) > 2 else None
    for f, (a, used) in average(q, 400).items():
        a = cv2.resize(a, None, fx=2.5, fy=2.5, interpolation=cv2.INTER_CUBIC).clip(0, 1)
        x0, x1, y0, y1 = WIN[f]; Z = 1000
        im = cv2.cvtColor((255 - a * 200).astype(np.uint8), cv2.COLOR_GRAY2BGR)
        for t in np.arange(-.7, .7, .05):
            c = (200, 160, 90) if round(t * 100) % 10 else (220, 60, 60)
            if x0 < t < x1:
                u = int((t - x0) * Z); cv2.line(im, (u, 0), (u, im.shape[0]), c, 1); cv2.putText(im, f'{t:.2f}', (u + 2, 11), 0, .38, (0, 0, 200), 1)
            if y0 < t < y1:
                u = int((y1 - t) * Z); cv2.line(im, (0, u), (im.shape[1], u), c, 1); cv2.putText(im, f'{t:.2f}', (2, u - 2), 0, .38, (0, 0, 200), 1)
        if K:
            p = curve(f, K[f]); cv2.polylines(im, [np.round(np.stack([(p[:, 0] - x0) * Z, (y1 - p[:, 1]) * Z], 1) * 16).astype(np.int32)], True, (0, 140, 0), 2, cv2.LINE_AA, 4)
        cv2.imwrite(f'{OUT}/cons_{f}.png', im); print(f, len(used), im.shape)
