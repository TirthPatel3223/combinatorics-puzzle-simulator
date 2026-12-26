#!/usr/bin/env python3
"""
Joint least-squares fit of the Gear Ball's tile sketches, tile heights and the photo cameras to the colour regions of
three real photos (two studio corner shots of different corners + the blog's face-on shot).

    python tools/gear-ball/sketch_fit.py            -> fit-out/gear-ball/sketch_fit.json

A tile is a radial prism over its sketch: base at radius B, shoulder at T - f, top at T with the outline inset by the
edge rounding f. The visible contour is, sample by sample, whichever of the three rims lies furthest out in the image.
Residual = signed distance (px / image scale) from that contour to the photo's colour region.
Lengths in model units (1 = 30 mm); the crosses' top radius fixes the scale at T = 1.24.
"""
import itertools
import json
import os
import sys

import cv2
import numpy as np
from scipy import ndimage, optimize

sys.path.insert(0, os.path.dirname(__file__))
from em_fit import PHOTOS_DEF, Photo  # noqa: E402
from photo_geom import OUT, Camera, rodrigues  # noqa: E402
from sketch import P0, tile_dirs  # noqa: E402

F = 0.03  # rolled edge of the tiles (0.9 mm); must stay well below the tile height T - B
HUES = {'U': (22, 36), 'D': (0, 17), 'F': (50, 88), 'B': (100, 125), 'R': (135, 172), 'L': (172, 185)}
NORMAL = dict(U=(0, 1, 0), D=(0, -1, 0), F=(0, 0, 1), B=(0, 0, -1), R=(1, 0, 0), L=(-1, 0, 0))
VIEW = {'pm_main': 'FUL', 'pm_9850': 'BRD', 'blog_1': 'FU'}
HELD = os.environ.get('HOLD', '')


def group():
    out = []
    for p in itertools.permutations(range(3)):
        for s in itertools.product((1, -1), repeat=3):
            m = np.zeros((3, 3))
            for i in range(3):
                m[i, p[i]] = s[i]
            if np.linalg.det(m) > 0:
                out.append(m)
    return out


G = group()


def region(ph, face):
    im = cv2.bilateralFilter(ph.im, 7, 25, 5)
    H, S, V = [c.astype(int) for c in cv2.split(cv2.cvtColor(im, cv2.COLOR_BGR2HSV))]
    lo, hi = HUES[face]
    h = np.where((hi >= 180) & (H < 20), H + 180, H)
    m = (h >= lo) & (h <= hi) & (S > 85)
    lum = np.median(V[m & (S > 110) & (V > 75)])
    m &= V > max(60, 0.62 * lum)  # the gaps and side walls between neighbouring tiles are darker than the tiles
    x0, y0, x1, y1 = ph.d.get('roi', (0, 0, m.shape[1], m.shape[0]))
    roi = np.zeros_like(m); roi[y0:y1, x0:x1] = True
    m = cv2.morphologyEx((m & roi).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(1 - m, connectivity=4)  # fill highlights
    lim = m.size * 6e-5
    for i in range(1, n):
        if st[i, 4] < lim:
            m[lab == i] = 1
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
    for i in range(1, n):
        if st[i, 4] < lim * 2:
            m[lab == i] = 0
    return m > 0


def sdf(m):
    return ndimage.distance_transform_edt(m) - ndimage.distance_transform_edt(~m)


def load():
    out = {}
    for n in VIEW:
        ph = Photo(n, PHOTOS_DEF[n])
        ph.regions = {f: region(ph, f) for f in VIEW[n]}
        ph.sdf = {f: ndimage.gaussian_filter(sdf(m), 0.7) for f, m in ph.regions.items()}
        out[n] = ph
    return out


# Rough starting cameras: rotation (rows), and small rotation, centre, px per unit, 1/distance.
CAM0 = {
    'pm_main': ([[-0.72301, -0.68982, -0.03745], [0.44215, -0.50371, 0.74214], [-0.53081, 0.52002, 0.6692]],
        [0.0, 0.0, 0.0, 319.7677, 312.8556, 232.0039, 0.0]),
    'pm_9850': ([[-0.68838, -0.72466, -0.03161], [-0.48335, 0.49078, -0.72492], [0.54083, -0.48374, -0.68811]],
        [0.0, 0.0, 0.0, 321.7044, 307.535, 233.0003, 0.0]),
    'blog_1': ([[0.99573, 0.03555, 0.08518], [0.02456, 0.78752, -0.6158], [-0.08897, 0.61526, 0.78328]],
        [0.0, 0.0, 0.0, 970.8084, 501.0537, 308.812, 0.1443]),
}


def cam0(n):
    R, c = CAM0[n]
    u, _, v = np.linalg.svd(np.array(R))
    return u @ v, np.array(c)


def camera(R0, p):
    """p = small rotation, centre, px per unit at the ball's centre, 1/distance (0 = orthographic)."""
    R = rodrigues(p[:3]) @ R0
    if p[6] < 1e-6:
        return Camera(R, p[3], p[4], p[5])
    return Camera(R, p[3], p[4], None, f=p[5] / p[6], dist=1 / p[6])


def view_dirs(cam, P):
    if cam.f is None:
        return np.broadcast_to(cam.R[2], P.shape)
    v = cam.R.T @ np.array([0, 0, cam.dist]) - P
    return v / np.linalg.norm(v, axis=1, keepdims=True)


def rims(D, T, B, f=F):
    """Base rim, shoulder rim and inset top rim of a tile with unit outline directions D (counter-clockwise)."""
    t = np.roll(D, -1, 0) - np.roll(D, 1, 0)
    out = np.cross(t, D)
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    a = 0.55 * f
    mid = D * (T - f + f * 0.707) - out * f * 0.293
    top = D * T - out * f
    return out, [D * B, D * (T - f), mid, top]


def contour(cam, D, T, B):
    assert T - F > B, 'the edge rounding is taller than the tile'
    out, R = rims(D, T, B)
    xy = np.stack([cam.project(r)[0] for r in R])
    e = cam.project(R[1] + out * 1e-3)[0] - xy[1]
    # image normal of the contour, on the outer side
    tg = np.roll(xy[1], -1, 0) - np.roll(xy[1], 1, 0)
    nm = np.stack([-tg[:, 1], tg[:, 0]], 1)
    nm /= np.linalg.norm(nm, axis=1, keepdims=True) + 1e-9
    nm *= np.sign(np.sum(nm * e, 1))[:, None]
    k = np.argmax(np.sum(xy * nm[None], 2), 0)
    return xy[k, np.arange(len(D))], nm


NAMES = [(t, k) for t in P0 for k in P0[t]]
HE = ['T_centre', 'T_bracket', 'T_crown', 'B']
H0 = np.array([1.26, 1.24, 1.25, 1.165])
CN = list(VIEW)
# Black ball centres read off the photos (px): (direction of the hub or corner, x, y)
z1 = lambda x, y: (x / 2.4, y / 2.4)
z2 = lambda x, y: (560 + x / 1.6, 60 + y / 1.6)
HUBS = {
    'pm_main': [z1(382, 620), z1(1145, 600), z1(795, 1253), z1(393, 165), z1(1110, 140), z1(64, 785), z1(1473, 735), z1(460, 1376), z1(1158, 1340)],
    'pm_9850': [z1(432, 592), z1(1175, 597), z1(795, 1268), z1(448, 133), z1(1145, 148), z1(62, 745), z1(1470, 760), z1(412, 1350), z1(1125, 1340)],
    'blog_1': [z2(722, 638), z2(212, 1038), z2(1190, 1015), z2(178, 340), z2(1157, 322), z2(690, 1365), z2(625, 90)],
}
APEXES = {
    'pm_main': [z1(765, 838), z1(180, 470), z1(1345, 440), z1(820, 1415)],
    'pm_9850': [z1(800, 840), z1(218, 415), z1(1350, 442), z1(785, 1412)],
    'blog_1': [z2(305, 653), z2(1110, 647), z2(335, 1245), z2(1035, 1228)],
}
EDGE_DIRS = np.array([v for v in itertools.product((-1, 0, 1), repeat=3) if sum(map(abs, v)) == 2]) / 2 ** 0.5
CORNER_DIRS = np.array(list(itertools.product((-1, 1), repeat=3))) / 3 ** 0.5
W_BALL = 1.5
CLIP = 0.12
P0INV = float(os.environ.get('P0INV', 0.12))  # starting perspective of the studio shots


def balls(x, R0s):
    """Residuals (model units) of the ball centres; every pick belongs to the nearest predicted front-side ball."""
    _, _, cams = unpack(x)
    r = []
    for n, c in zip(CN, cams):
        cam = camera(R0s[n], c)
        for picks, dirs, D in ((HUBS[n], EDGE_DIRS, x[-2]), (APEXES[n], CORNER_DIRS, x[-1])):
            front = dirs[(dirs @ cam.R[2]) > -0.25]
            xy = cam.project(front * D)[0]
            for p in picks:
                d = xy - p
                r.extend(d[np.argmin(np.hypot(*d.T))] / c[5])
    return W_BALL * np.array(r)


def unpack(x):
    k = {t: dict(P0[t]) for t in P0}
    for (t, n), v in zip(NAMES, x):
        k[t][n] = v
    i = len(NAMES)
    h = dict(zip(HE, x[i:i + 4])); h['T_cross'] = 1.24
    cams = x[i + 4:-2].reshape(len(CN), 7)
    return k, h, cams


def tiles_for(n):
    """(tile, rotation, face letter) of every tile seen well enough on the fitted faces."""
    out = []
    for f in VIEW[n]:
        for t in P0:
            seen = set()
            for m in G:
                if np.allclose(m @ [0, 0, 1], NORMAL[f]):
                    if t == 'centre' and 'c' in seen:
                        continue
                    seen.add('c')
                    out.append((t, m, f))
    return out


def predict(x, R0s, phs, fine=False):
    k, h, cams = unpack(x)
    D = {t: tile_dirs(t, k[t]) for t in P0}
    for n, c in zip(CN, cams):
        cam = camera(R0s[n], c)
        for t, m, f in phs[n].tiles:
            d = D[t] @ m.T
            P = d * h['T_' + t]
            yield n, t, f, cam, c[5], d, np.sum(view_dirs(cam, P) * d, 1), contour(cam, d, h['T_' + t], h['B'])


def weights(x, R0s, phs):
    """Samples usable for the fit: facing the camera and not hidden or touched by another tile or by the black arms."""
    out = []
    pred = list(predict(x, R0s, phs))
    for n in CN:
        ph = phs[n]
        H, W = ph.im.shape[:2]
        lab = np.zeros((H, W), np.int32)
        for i, (nn, t, f, cam, s, d, c, (xy, nm)) in enumerate(pred):
            if nn == n:
                cv2.fillPoly(lab, [np.round(xy).astype(np.int32)], i + 1)
        for i, (nn, t, f, cam, s, d, c, (xy, nm)) in enumerate(pred):
            if nn != n:
                continue
            q = np.round(xy + nm * max(3, 0.02 * s)).astype(int)
            q[:, 0] = q[:, 0].clip(0, W - 1); q[:, 1] = q[:, 1].clip(0, H - 1)
            L = lab[q[:, 1], q[:, 0]]
            w = ((L == 0) | (L == i + 1) | (t == 'crown')) & (c > (0.6 if t == 'crown' else 0.35))
            # Edges along the black arms and bars stand in their shadow: keep them only when looked at from above.
            a = np.sort(np.abs(d), 1)
            w &= (a[:, 1] / a[:, 2] < 0.72) | (c > 0.8)
            seg = np.linalg.norm(np.roll(xy, -1, 0) - np.roll(xy, 1, 0), axis=1) / 2 / s
            out.append(w * np.sqrt(seg))
    return out


def residuals(x, R0s, phs, W):
    r = []
    for (n, t, f, cam, s, d, c, (xy, nm)), w in zip(predict(x, R0s, phs), W):
        v = ndimage.map_coordinates(phs[n].sdf[f], [xy[:, 1], xy[:, 0]], order=1, mode='nearest')
        r.append(np.clip(v / s, -CLIP, CLIP) * w)
    r.append(0.004 * (x[:len(PRI)] - PRI) / SIG)
    r.append(balls(x, R0s))
    return np.concatenate(r)


def block(n, t, x, R0s, phs, W):
    """Residuals of one tile family in one photo."""
    r = []
    for i, (nn, tt, f, cam, s, d, c, (xy, nm)) in predict_some(x, R0s, phs, n, t):
        v = ndimage.map_coordinates(phs[n].sdf[f], [xy[:, 1], xy[:, 0]], order=1, mode='nearest')
        r.append(np.clip(v / s, -CLIP, CLIP) * W[i])
    return np.concatenate(r)


def predict_some(x, R0s, phs, n, t):
    k, h, cams = unpack(x)
    D = tile_dirs(t, k[t])
    cam, c = camera(R0s[n], cams[CN.index(n)]), cams[CN.index(n)]
    base = sum(len(phs[m].tiles) for m in CN[:CN.index(n)])
    for j, (tt, m, f) in enumerate(phs[n].tiles):
        if tt == t:
            d = D @ m.T
            yield base + j, (n, t, f, cam, c[5], d, None, contour(cam, d, h['T_' + t], h['B']))


def jacobian(x, R0s, phs, W):
    """Finite differences, recomputing only the blocks a parameter touches."""
    rows, at = {}, 0
    sizes = [(n, t, len(tile_dirs(t, P0[t]))) for n in CN for t, _, _ in phs[n].tiles]
    pos = {}
    for n, t, m in sizes:
        pos.setdefault((n, t), []).append(np.arange(at, at + m)); at += m
    pos = {k: np.concatenate(v) for k, v in pos.items()}
    b0 = balls(x, R0s)
    J = np.zeros((at + len(PRI) + len(b0), len(x)))
    J[at:at + len(PRI), :len(PRI)] = np.diag(0.004 / SIG)
    base = {b: block(*b, x, R0s, phs, W) for b in pos}
    nk = len(NAMES)
    for j in range(len(x)):
        if j >= len(x) - 2:
            bs = []
        elif j < nk:
            bs = [(n, NAMES[j][0]) for n in CN]
        elif j < nk + 3:
            bs = [(n, HE[j - nk][2:]) for n in CN]
        elif j == nk + 3:
            bs = list(pos)
        else:
            bs = [(CN[(j - nk - 4) // 7], t) for t in P0]
        st = 2e-4 if j < nk + 4 else [1e-4, 1e-4, 1e-4, 0.05, 0.05, 0.05, 1e-4][(j - nk - 4) % 7]
        if j >= len(x) - 2:
            st = 1e-4
        y = x.copy(); y[j] += st
        J[at + len(PRI):, j] = (balls(y, R0s) - b0) / st
        for b in bs:
            J[pos[b], j] = (block(*b, y, R0s, phs, W) - base[b]) / st
    return J


SIG = np.array([0.25 if k in ('b', 'tb', 'fb', 'fa', 'lb') else 0.02 if k.endswith('r') or k == 'r' else 0.1 for _, k in NAMES] + [0.03] * 4)
PRI = np.array([P0[t][k] for t, k in NAMES] + list(H0))


def main():
    phs = load()
    R0s, c0 = {}, []
    for n in CN:
        phs[n].tiles = tiles_for(n)
        R0s[n], c = cam0(n)
        c0.append(c)
    x = np.concatenate([[P0[t][k] for t, k in NAMES], H0, np.concatenate(c0), [1.24, 1.22]])
    lo, hi = np.full(len(x), -np.inf), np.full(len(x), np.inf)
    for i, (t, k) in enumerate(NAMES):
        if k.endswith('r') or k == 'r':
            lo[i], hi[i] = 0.004, 0.02 if k in ('nr', 'sr', 'rr', 'cr') else 0.06
        if k in ('tb', 'fa', 'fb', 'lb', 'b'):
            lo[i], hi[i] = -0.1, 0.25 if (t, k) == ('crown', 'tb') else 0.1
    i = len(NAMES)
    lo[i:i + 4], hi[i:i + 4] = [1.2, 1.2, 1.2, 1.10], [1.32, 1.28, 1.30, 1.22]
    sc = np.concatenate([np.full(len(NAMES), 0.03), np.full(4, 0.02), np.tile([0.02, 0.02, 0.02, 3, 3, 4, 0.02], 3), [0.02, 0.02]])
    for n, j in zip(CN, range(3)):
        if n != 'blog_1':
            lo[i + 4 + 7 * j + 6], hi[i + 4 + 7 * j + 6] = 0, 0.28  # a little perspective in the studio shots
            x[i + 4 + 7 * j + 6] = P0INV
            x[i + 4 + 7 * j + 5] *= 1 - 1.24 * P0INV
        else:
            lo[i + 4 + 7 * j + 6], hi[i + 4 + 7 * j + 6] = 0.05, 0.3
    if os.path.exists(f'{OUT}/sketch_fit.json') and os.environ.get('WARM'):
        q = json.load(open(f'{OUT}/sketch_fit.json'))
        x = np.concatenate([[q['shapes'][t][k] for t, k in NAMES], [q['heights'][a] for a in HE], np.concatenate([q['cams'][n]['p'] for n in CN]), q['balls']])
    x = np.clip(x, lo + 1e-6, hi - 1e-6)
    ITER = int(os.environ.get('ITER', 8))
    ns = len(PRI)
    for it in range(ITER):
        W = weights(x, R0s, phs)
        free = np.arange(len(x)) >= ns if it < 2 and not os.environ.get('WARM') else np.ones(len(x), bool)

        def full(y):
            z = x.copy(); z[free] = y
            return z
        s = optimize.least_squares(lambda y: residuals(full(y), R0s, phs, W), x[free], jac=lambda y: jacobian(full(y), R0s, phs, W)[:, free],
                                   bounds=(lo[free], hi[free]), x_scale=sc[free], loss='soft_l1', f_scale=[0.004, 0.003, 0.002, 0.0015][min(it, 3)], max_nfev=30)
        x = full(s.x)
        r = residuals(x, R0s, phs, [(w > 0).astype(float) for w in W])[:sum(map(len, W))]
        r = r[np.concatenate(W) > 0]
        print(it, 'cost', round(s.cost, 6), 'median |r| mm', round(30 * np.median(np.abs(r)), 3), 'p90', round(30 * np.quantile(np.abs(r), .9), 3), 'n', len(r), flush=True)
    k, h, cams = unpack(x)
    json.dump(dict(balls=list(x[-2:]), shapes=k, heights=h, cams={n: dict(R0=R0s[n].tolist(), p=list(c)) for n, c in zip(CN, cams)}),
              open(f'{OUT}/' + os.environ.get('FIT', 'sketch_fit.json'), 'w'), indent=1)
    for t in k:
        print(t, {a: round(float(b), 4) for a, b in k[t].items()})
    print({a: round(float(b), 4) for a, b in h.items()}); print(np.round(cams, 3), 'balls', x[-2:], 'rms mm', 30 * np.sqrt(np.mean(balls(x, R0s) ** 2)) / W_BALL)
    W = weights(x, R0s, phs)
    for n in CN:
        im = phs[n].im.copy()
        z = 1 if n == 'blog_1' else 2
        im = cv2.resize(im, None, fx=z, fy=z, interpolation=cv2.INTER_CUBIC)
        for (nn, t, f, cam, s, d, c, (xy, nm)), w in zip(predict(x, R0s, phs), W):
            if nn == n and c.max() > .3:
                cv2.polylines(im, [np.round((xy + .5) * z * 8).astype(np.int32)], True, (0, 0, 0), 1, cv2.LINE_AA, 3)
                for q, ww in zip(xy, w):
                    if ww > 0:
                        cv2.circle(im, tuple(np.round((q + .5) * z).astype(int)), 1, (255, 255, 255), -1)
        x0, y0, x1, y1 = phs[n].d.get('roi', (0, 0, im.shape[1], im.shape[0]))
        cv2.imwrite(f'{OUT}/sk_{n}.png', im[y0:y1, x0:x1])


if __name__ == '__main__':
    main()
