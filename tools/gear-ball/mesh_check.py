#!/usr/bin/env python3
"""
2D check of the gear train on the sphere of directions: every part is a radial prism, so two parts can only touch if
their outlines do. Sweeps one half turn and reports the smallest gap (mm at the tile surface, negative = overlap).

    python tools/gear-ball/mesh_check.py [sketch json]
"""
import json
import os
import sys

import numpy as np
from shapely.geometry import Polygon

sys.path.insert(0, os.path.dirname(__file__))
from sketch import CHART_CORNER, CHART_EDGE, CHART_F, SK, outline, sk_cross, to_dirs, tooth  # noqa: E402

# Final shapes: the fit, moved until every gap in the sweep is about 0.2 mm or more. Same numbers as BALL in ball.ts.
FINAL = dict(
    rim=0.005,
    centre=dict(h=0.2246, r=0.0311, b=-0.0511),
    bracket=dict(tx=0.2249, ty=0.3027, tr=0.0318, lx=0.2527, ly=0.6003, lr=0.0445, mx=0.1112, my=0.6201, mr=0.0286, sx=0.071, sy=0.4565, sr=0.02, lb=0.0),
    crown=dict(tipR=0.3542, tipA=0.143, tr=0.0401, rootR=0.2124, rootA=0.2621, rr=0.012, tb=0.0, fb=0.0, ex=0.1842, ey=0.0689, er=0.019, hx=0.07, hy=0.0568),
    cross=dict(ny=0.459, nr=0.013, ax=0.1442, ay=0.5359, ar=0.0122, bx=0.1907, by=0.4152, br=0.0159, cx=0.1056, cy=0.3053, cr=0.013, dx=0.1698, dy=0.1995, dr=0.006, ex=0.059, ey=0.137, tb=0.0, fa=0.05, fb=0.05),
    arm=dict(tip=0.401, w=0.0632, tr=0.012, pr=0.012),
)


def sk_cog(k):
    pts, b = [], []
    rb = np.tan((np.pi / 3 - 2 * k['rootA']) / 4)
    for s in range(6):
        t = tooth(k, np.pi / 6 + s * np.pi / 3)
        pts += [(*t[0], k['rr']), (*t[1], k['tr']), (*t[2], k['tr']), (*t[3], k['rr'])]
        b += [k['fb'], k['tb'], k['fb'], rb]
    return pts, b


def sk_corner(c, a):
    """The black corner: three crosses joined under the arms. Per third: arm end, strip, two lobes."""
    pts, b = [], []
    C, D = np.array([c['cx'], c['cy']]), np.array([c['dx'], c['dy']])
    # arm toward the hub at -60 deg from the face axis (direction (sin60, cos60) in this chart)
    u = np.array([np.sin(np.pi / 3), np.cos(np.pi / 3)])
    n = np.array([-u[1], u[0]])  # the side facing this face's cross
    M = np.stack([D - C, -u], 1)
    s = np.linalg.solve(M, n * a['w'] - C)
    P = C + s[0] * (D - C)
    tipR, tipL = u * a['tip'] + n * a['w'], u * a['tip'] - n * a['w']
    half = [(*tipR, a['tr']), (*P, a['pr']), (*C, c['cr']), (c['bx'], c['by'], c['br']), (c['ax'], c['ay'], c['ar'])]
    hb = [0, 0, c['fb'], c['tb'], c['fa']]
    third = half + [(0, c['ny'], c['nr'])] + [(-x, y, r) for x, y, r in half[::-1]]
    tb = hb + [c['fa'], c['tb'], c['fb'], 0, 0, 0]
    for k in range(3):
        t = 2 * np.pi / 3 * k
        cs, sn = np.cos(t), np.sin(t)
        pts += [(cs * x - sn * y, sn * x + cs * y, r) for x, y, r in third]
        b += tb
    return pts, b


def grow(D, d):
    t = np.roll(D, -1, 0) - np.roll(D, 1, 0)
    o = np.cross(t, D)
    o /= np.linalg.norm(o, axis=1, keepdims=True)
    q = D + o * d
    return q / np.linalg.norm(q, axis=1, keepdims=True)


def rotx(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def rotz2(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, -s], [s, c]])


def main(P=FINAL, spin=-1, steps=181, quiet=False):
    d = P['rim']
    cog = outline(*sk_cog(P['crown']))
    cornerD = grow(to_dirs(CHART_CORNER, outline(*sk_corner(P['cross'], P['arm']))), d)
    brD = grow(to_dirs(CHART_EDGE, outline(*SK['bracket'][0](P['bracket']))), d)
    ceD = grow(to_dirs(CHART_F, outline(*SK['centre'][0](P['centre']))), d)
    cogD = grow(to_dirs(CHART_EDGE, cog), d)

    from sketch_fit import G
    corners = [m for m in G if (m @ [1, 1, 1])[0] > 0]  # R layer; every corner thrice, harmless
    R = np.array([1.0, 0, 0])
    items = []  # everything in the R layer that borders the slice
    seen = set()
    for m in G:
        v = tuple(np.round(m @ [1, 1, 1]).astype(int))
        if v[0] > 0 and ('c', v) not in seen:
            seen.add(('c', v)); items.append(('corner', cornerD @ m.T))
        h, f = np.round(m @ [0, 1, 1]), np.round(m @ [0, 0, 1])
        if h[0] > 0 and f[0] == 0:
            items.append(('bracket', brD @ m.T))
    inside = [('own bracket', brD), ('own bracket', brD @ np.diag([-1, 1, 1]) @ np.array([[1, 0, 0], [0, 0, 1], [0, 1, 0]])), ('centre', ceD)]
    # relative motion in the slice's frame: layer turns 90 deg while the cog spins 300 deg
    worst = {}
    for t in np.linspace(0, 1, steps):
        cg = Polygon((to_chart(cogD) @ rotz2(spin * np.radians(300) * t).T)).buffer(0)
        A = rotx(np.pi / 2 * t)
        obs = [(n, D @ A.T) for n, D in items] + inside
        for n, D in obs:
            z = D @ CHART_EDGE[2]
            if z.max() < 0.75:
                continue
            if z.min() < 0.05:
                continue
            q = Polygon(to_chart(D)).buffer(0)
            g = cg.distance(q)
            if g == 0:
                g = -np.sqrt(cg.intersection(q).area)
            if n not in worst or g < worst[n][0]:
                worst[n] = (g, t)
        ce = Polygon(to_f(ceD))
        for n, D in obs[:len(items)]:
            if (D @ [0, 0, 1]).min() < 0.05:
                continue
            q = Polygon(to_f(D)).buffer(0)
            g = ce.distance(q)
            g = g if g > 0 else -np.sqrt(ce.intersection(q).area)
            k = 'centre-' + n
            if k not in worst or g < worst[k][0]:
                worst[k] = (g, t)
    # static neighbours inside the layer
    pc = Polygon(to_chart(brD)).buffer(0)
    for n, D in [('corner-bracket at rest', cornerD), ('centre-bracket', ceD)]:
        g = pc.distance(Polygon(to_chart(D)).buffer(0))
        worst[n] = (g if g > 0 else -np.sqrt(pc.intersection(Polygon(to_chart(D)).buffer(0)).area), 0)
    if quiet:
        return {k: round(g * 1.18 * 30, 3) for k, (g, t) in worst.items()}
    for k, (g, t) in worst.items():
        print(f'{k:24s} {g * 1.18 * 30:7.3f} mm  t={t:.3f}')


def to_chart(D):
    k = D @ CHART_EDGE.T
    return k[:, :2] / k[:, 2:]


def to_f(D):
    return D[:, :2] / D[:, 2:]


if __name__ == '__main__':
    main()
