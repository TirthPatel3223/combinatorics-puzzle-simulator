"""Lays the stickers of the final meshes over photos of single faces: python layover.py [id ...]   (after meshes.gen.ts)
Prints Dice of the model and of a control that is wrong on purpose (the stickers turned by 7.5° about the middle of the face)."""
import json, os, sys, cv2, numpy as np
import faces as F, hello
from faces import *
OUT = os.path.join(ROOT, 'fit-out', 'gearworks'); K = N / (2 * SPAN)
JOBS = {  # id: (key of FACES, symmetry used to straighten the quads)
 'qiyi-speed-gear-cube': ('speed', 'D4'), 'lanlan-geary-cube': ('geary', 'D4'), 'qiyi-crazy-gear-cube': ('crazy', 'D2'),
 'timur-gear-cube-extreme': ('timur', 'D4'), 'qiyi-2x2-gear-cube': ('twocube', 'D2'), 'sam-gear-orbit-cube': ('orbit', 'D4'), 'sam-gear-orbit-city-cube': ('city', 'D4'), 'hellocube-gear-cube-extreme': ('hello', '1')}
def face(mesh, ax, sg, lift=1.0):
    """Mask of the stickers on a face of the model, seen from outside."""
    ex, ey = {(2, 1): ((1, 0, 0), (0, 1, 0)), (0, 1): ((0, 0, -1), (0, 1, 0)), (1, 1): ((1, 0, 0), (0, 0, -1))}[(ax, sg)]
    m = np.zeros((N * 2, N * 2), np.uint8)
    for b in mesh:
        for s in b['s']:
            p = np.float64(s['p']).reshape(-1, 3)
            if abs(p[:, ax].mean() * sg - lift) > .01 or np.ptp(p[:, ax]) > .01: continue
            q = np.stack([(p @ ex + SPAN) * K * 2, (SPAN - p @ ey) * K * 2], 1) - .5
            for t in np.reshape(s['t'], (-1, 3)): cv2.fillConvexPoly(m, np.int32(np.round(q[t] * 16)), 1, shift=4)
    return cv2.resize(m.astype(np.float32), (N, N), interpolation=cv2.INTER_AREA)
def dice(a, b, s): a = (a > .5) & (s > .5); b = (b > .5) & (s > .5); return 2 * (a & b).sum() / max(1, a.sum() + b.sum())
R = cv2.getRotationMatrix2D(((N - 1) / 2,) * 2, 7.5, 1)
yy, xx = np.mgrid[0:N, 0:N]; INSIDE = (abs((xx + .5) / K - SPAN) < .985) & (abs(SPAN - (yy + .5) / K) < .985)
def align(M, m, s):
    """Best Dice when each corner of the quad may be off by at most 0.06 of half an edge: the camera, not the shape."""
    h = 4; A, B, S = (cv2.resize(np.float32(x), (N // h, N // h), interpolation=cv2.INTER_AREA) for x in (M, m, s)); n = N // h; q = np.float32([(0, 0), (n, 0), (n, n), (0, n)]); lim = .06 * K / h
    B = cv2.GaussianBlur(B * S, (0, 0), 1.5)
    def go(d): return cv2.getPerspectiveTransform(q, np.float32(q + lim * np.tanh(np.reshape(d, (4, 2)))))
    def cost(d): W = cv2.GaussianBlur(cv2.warpPerspective(A, go(d), (n, n)) * S, (0, 0), 1.5); return -2 * (W * B).sum() / ((W * W).sum() + (B * B).sum())
    d = minimize(cost, np.zeros(8), method='Powell', options=dict(maxiter=4, xtol=.02, ftol=1e-4)).x; T = np.diag([h, h, 1.]) @ go(d) @ np.diag([1 / h, 1 / h, 1.]); W = cv2.warpPerspective(M, T, (N, N)); return dice(W, m, s), W
if __name__ == '__main__':
    for id in sys.argv[1:] or JOBS:
        key, sym = JOBS[id]; mesh = json.load(open(os.path.join(OUT, f'mesh-{id}.json'))); sheet = []
        if key == 'hello': todo = [(k, *[np.float32(x) for x in hello.rect(k)[:2]], np.ones((N, N), np.float32), {'left': (2, 1), 'right': (0, 1), 'top': (1, 1)}[k]) for k in hello.Q]
        else: todo = [(f['id'], *load(f, sym), None) for f in FACES[key] if f['id'] != 'shop4side']
        for name, c, m, s, ax in todo:
            s = s * INSIDE
            best = None
            for a in [ax] if ax else [(2, 1), (0, 1)]:
                M = face(mesh, *a)
                for g in SYM['D4'] if not ax else SYM['1']:
                    d = dice(g(M), m, s)
                    if best is None or d > best[0]: best = (d, g(M).copy())
            raw, M = best; w, _ = align(cv2.warpAffine(M, R, (N, N)), m, s); d, M = align(M, m, s); print(f'{id:30s} {name:10s} as rectified {raw:.3f}   Dice {d:.3f}   control {w:.3f}', flush=True)
            c = np.uint8(np.clip(c, 0, 255)); L = cv2.addWeighted(c, .55, np.uint8(np.dstack([M * 0, M * 255, M * 0])), .3, 0); e = (M > .5).astype(np.uint8); cs, _ = cv2.findContours(e, 1, 1); cv2.drawContours(L, cs, -1, (0, 0, 255), 2)
            diff = np.uint8(np.dstack([(m > .5) * 255 * (s > .5), ((m > .5) & (M > .5)) * 255, (M > .5) * 255])); sheet.append(np.hstack([c, L, diff]))
        cv2.imwrite(os.path.join(OUT, f'layover-{id}.png'), cv2.resize(np.vstack(sheet), None, fx=.6, fy=.6, interpolation=3))
