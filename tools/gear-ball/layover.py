#!/usr/bin/env python3
"""
Lay renders of the app's own Gear Ball meshes over the real photos.

    python tools/gear-ball/layover.py [mesh.json]

pm_main, pm_9850, blog_1: the photos the sketches were fitted to, through the fitted cameras. blog_2 was never used in
the fit: it shows the ball part way through a turn, and only its camera and the turn (one number, from which the slice
and gear angles follow) are solved for here. Prints Dice per colour and per tile family, and writes
fit-out/gear-ball/layover_<photo>.png (photo | render | blend | outlines) .
"""
import json
import os
import sys

import cv2
import numpy as np
from scipy import optimize, ndimage

sys.path.insert(0, os.path.dirname(__file__))
import mesh_check  # noqa: E402
import sketch_fit as sf  # noqa: E402
from photo_geom import OUT  # noqa: E402
from sketch import tile_dirs  # noqa: E402

SCALE = 0.9533  # the fit fixes the crosses' height at 1.24; in the model the corner balls reach 40 mm (80 mm ball)
FAMILIES = ['centre', 'bracket', 'cross', 'crown']
FACES = {'#f4cf1a': 'U', '#ee8419': 'D', '#12ad4b': 'F', '#1f5fd0': 'B', '#8c2cb4': 'R', '#d2182b': 'L'}
sf.PHOTOS_DEF['blog_2'] = dict(dir='blog', file='gearball_blog_2.jpg', kind='persp', view=(-0.35, 0.75, 0.62), up=(0, 1, 0), roi=(500, 40, 1400, 880))
sf.VIEW['blog_2'] = 'UFL'


def about(axis, a):
    return cv2.Rodrigues(np.asarray(axis, float) / np.linalg.norm(axis) * a)[0]


def pose(d, gear, t):
    """Turn of a piece at `d` after the fraction t of an R half turn (the L side stays put)."""
    if abs(t) < 1e-9 or d[0] < 0 or not any(d):
        return np.eye(3)
    if d[0] > 0:
        return about([1, 0, 0], -np.pi * t)
    m = about([1, 0, 0], -np.pi / 2 * t)
    return m @ about(d, np.radians(300) * t) if gear else m


def render(mesh, cam, t, W, H):
    P, depth, fam, col, shade = [], [], [], [], []
    eye = cam.R.T @ np.array([0, 0, cam.dist]) if cam.f else None
    L = cam.R.T @ (np.array([0.35, 0.6, 0.75]) / np.linalg.norm([0.35, 0.6, 0.75]))
    pal = [(46, 44, 46)] + [tuple(int(h[k:k + 2], 16) for k in (5, 3, 1)) for h in FACES]
    keys = list(FACES)
    for p in mesh['placed']:
        g = mesh['meshes'][p['mesh']]
        M = pose(p['dir'], p['gear'], t) @ np.array(p['m']).reshape(3, 3)
        T = (g['V'] @ M.T)[g['F']]
        c = T.mean(1)
        n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
        ln = np.linalg.norm(n, axis=1)
        v = eye - c if eye is not None else np.broadcast_to(cam.R[2] * 10, c.shape)
        ok = (np.sum(n * v, 1) > 0) & (ln > 1e-12)
        T, c, n, v = T[ok], c[ok], n[ok] / ln[ok, None], v[ok]
        P.append(cam.project(T.reshape(-1, 3))[0].reshape(-1, 3, 2))
        depth.append(np.linalg.norm(v, axis=1) if eye is not None else -(c @ cam.R[2]))
        k = len(T)
        fam.append(np.full(k, FAMILIES.index(g['family']) + 1 if p['color'] else 0))
        col.append(np.full(k, keys.index(p['color']) + 1 if p['color'] else 0))
        h = v / np.linalg.norm(v, axis=1, keepdims=True) + L
        spec = np.maximum(0, np.sum(n * h, 1) / np.linalg.norm(h, axis=1)) ** 40
        shade.append(np.stack([0.62 + 0.42 * np.maximum(0, n @ L), 60 * spec], 1))
    P, depth, fam, col, shade = map(np.concatenate, (P, depth, fam, col, shade))
    rgb = np.full((H, W, 3), 255, np.uint8)
    famr, colr = np.zeros((H, W), np.uint8), np.full((H, W), 255, np.uint8)
    Q = np.round(P * 16).astype(np.int32)
    for i in np.argsort(-depth):
        s, a = shade[i]
        cv2.fillConvexPoly(rgb, Q[i], tuple(min(255, x * s + a) for x in pal[col[i]]), cv2.LINE_8, 4)
        cv2.fillConvexPoly(famr, Q[i], int(fam[i]), cv2.LINE_8, 4)
        cv2.fillConvexPoly(colr, Q[i], int(col[i]), cv2.LINE_8, 4)
    return rgb, famr, colr


def dice(a, b):
    return 2 * (a & b).sum() / max(1, a.sum() + b.sum())


def hold_out(ph, shapes, heights):
    """Camera and turn of blog_2, from the tile outlines alone."""
    R0 = ph.R0
    D = {t: tile_dirs(t, shapes[t]) for t in FAMILIES}
    home = dict(centre=[0, 0, 1], bracket=[0, 1, 1], crown=[0, 1, 1], cross=[1, 1, 1])
    G = [m for m in sf.G]
    B = heights['B']

    def tiles(x):
        cam = sf.camera(R0, x[:7])
        for t in FAMILIES:
            for m in G:
                f = {v: k for k, v in sf.NORMAL.items()}[tuple(np.round(m @ [0, 0, 1]).astype(int))]
                if f not in ph.regions:
                    continue
                d = np.round(m @ home[t]).astype(int)
                q = D[t] @ (pose(d, t == 'crown', x[7]) @ m).T
                c = np.sum(sf.view_dirs(cam, q * 1.24) * q, 1)
                yield f, c, sf.contour(cam, q, heights['T_' + t], B)[0]

    def res(x, cut):
        r = []
        for f, c, xy in tiles(x):
            v = ndimage.map_coordinates(ph.sdf[f], [xy[:, 1], xy[:, 0]], order=1, mode='nearest') / x[5]
            r.append(np.where(c > 0.45, np.clip(v, -cut, cut), 0))
        return np.concatenate(r)

    best = None
    # Balls of the side that stays put, picked on the photo, to start the camera: corners UFL, UBL, DFL; hubs UL, FL.
    dirs = np.array([[-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, 1, 0], [-1, 0, 1]], float)
    pts = dirs / np.linalg.norm(dirs, axis=1, keepdims=True) * np.array([[1.221]] * 3 + [[1.263]] * 2)
    picks = [[858, 474], [577, 342], [982, 815], [650, 400], [915, 705]]
    lo, hi = np.array([-1.5] * 3 + [800, 300, 230, 0.03]), np.array([1.5] * 3 + [1100, 600, 420, 0.2])
    s = optimize.least_squares(lambda p: ((sf.camera(R0, p).project(pts)[0] - picks) / 300).ravel(), [0, 0, 0, 940, 450, 310, 0.1],
                               x_scale=[.1, .1, .1, 30, 30, 30, .03], bounds=(lo, hi))
    print('blog_2 start, ball picks rms px', round(float(np.sqrt(np.mean(s.fun ** 2)) * 300), 1))
    near = np.array([.15, .15, .15, 40, 40, 40, .05, .12])
    for t0 in (0.05, 0.12, 0.2, 0.28, -0.05, -0.12, -0.2, -0.28):
        x = np.r_[s.x, t0]
        for cut in (0.12, 0.06, 0.03):
            q = optimize.least_squares(res, x, x_scale=[.02, .02, .02, 3, 3, 4, .02, .02], args=(cut,), loss='soft_l1', f_scale=0.01, max_nfev=12,
                                       bounds=(np.r_[s.x, t0] - near, np.r_[s.x, t0] + near))
            x = q.x
        print(f'  from {180 * t0:.0f} deg: {180 * x[7]:.1f} deg, cost {q.cost:.4f}')
        if best is None or q.cost < best[0]:
            best = (q.cost, x)
    return sf.camera(R0, best[1][:7]), best[1][7]


def main():
    name = sys.argv[1] if len(sys.argv) > 1 else 'mesh.json'
    only = sys.argv[2:] or list(sf.VIEW)
    mesh = json.load(open(f'{OUT}/{name}'))
    for m in mesh['meshes']:
        m['V'] = np.array(m['V']).reshape(-1, 3) / SCALE
        m['F'] = np.array(m['F']).reshape(-1, 3)
    fit = json.load(open(f'{OUT}/sketch_fit.json'))
    for n in only:
        ph = sf.Photo(n, sf.PHOTOS_DEF[n])
        ph.regions = {f: sf.region(ph, f) for f in sf.VIEW[n]}
        t = 0.0
        if n == 'blog_2':
            ph.sdf = {f: ndimage.gaussian_filter(sf.sdf(m), 0.7) for f, m in ph.regions.items()}
            cam, t = hold_out(ph, mesh_check.FINAL, fit['heights'])
        else:
            c = fit['cams'][n]
            cam = sf.camera(np.array(c['R0']), np.array(c['p']))
        H, W = ph.im.shape[:2]
        rgb, famr, colr = render(mesh, cam, t, W, H)
        keys = [FACES[k] for k in FACES]
        out, fam = {}, {k: [] for k in FAMILIES}
        for f, G in ph.regions.items():
            M = colr == keys.index(f) + 1
            out[f] = round(dice(M, G), 3)
            for k, kn in enumerate(FAMILIES):
                Mk = M & (famr == k + 1)
                near = cv2.dilate(Mk.astype(np.uint8), np.ones((9, 9))) > 0
                fam[kn].append((dice(Mk, G & near & ~(M & ~Mk)), Mk.sum()))
        print(f'{n:8s}', out, {k: round(np.average([a for a, _ in v], weights=[w + 1 for _, w in v]), 3) for k, v in fam.items()},
              f'turn {180 * t:.1f} deg' if t else '', flush=True)
        ov = ph.im.copy()
        lab = famr.astype(np.int32) * 8 + np.where(colr == 255, 0, colr + 1)
        e = (ndimage.maximum_filter(lab, 3) != ndimage.minimum_filter(lab, 3))
        ov[e] = (255, 0, 255) if n != 'pm_9850' else (255, 255, 255)
        x0, y0, x1, y1 = ph.d.get('roi', (0, 0, W, H))
        cv2.imwrite(f'{OUT}/layover_{n}.png', np.hstack([cv2.resize(i[y0:y1, x0:x1], (800, 800 * (y1 - y0) // (x1 - x0)), interpolation=cv2.INTER_AREA if x1 - x0 > 800 else cv2.INTER_CUBIC) for i in (ph.im, rgb, cv2.addWeighted(ph.im, .5, rgb, .5, 0), ov)]))


if __name__ == '__main__':
    main()
