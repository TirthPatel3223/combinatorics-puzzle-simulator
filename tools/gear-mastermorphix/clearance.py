"""
2D check of the gear train on the sphere of directions: every part is a radial prism, so two parts can only touch if their
outlines do. The slice stands still, the +X layer turns through 360 deg while the gear spins 10/3 times as fast, and the
edge bases stand both ways round (a quarter turn of the slice swaps their tip end and plate end).

    python tools/gear-mastermorphix/clearance.py [body.json]     smallest gaps, mm at the surface (1 unit = 30 mm)
"""
import json, os, sys
import numpy as np
from shapely import affinity
from shapely.geometry import Polygon
sys.path.insert(0, os.path.dirname(__file__))
from geom import *
from photos import OUT
from sketches import SK, outline

MM = 30 * 1.2  # mm per radian on a typical part of the surface


def grow(D, d):
    t = np.roll(D, -1, 0) - np.roll(D, 1, 0); o = np.cross(t, D); o /= np.linalg.norm(o, axis=1, keepdims=True); q = D + o * d
    return q / np.linalg.norm(q, axis=1, keepdims=True)


def tip_body(k, b):
    """Three toothed stickers' outline joined across the ridges by a V notch."""
    R = [(k['ex'], k['ey'], k['er']), (k['dx'], k['dy'], k['dr']), (k['cx'], k['cy'], k['cr']), (k['bx'], k['by'], k['br']), (k['tx'], k['ty'], k['tr'])]
    third = R + [(-x, y, r) for x, y, r in R[::-1]] + [(-b['notch'] * np.sin(np.pi / 3), b['notch'] / 2, b['nr'])]; P = []
    for s in range(3):
        a = 2 * np.pi / 3 * s; c, d = np.cos(a), np.sin(a); P += [(c * x - d * y, d * x + c * y, r) for x, y, r in third]
    return P, [0] * len(P)


def bodies(K, b):
    o = lambda P: outline(*P, n_edge=10, n_arc=8); h, r = b['h'], b['hr']; e = b['rim']
    return dict(gear=grow(dirs(EDGE, o(SK['gear'](K['gear']))), e), plate=grow(dirs(PLATE, o(SK['plate'](K['plate']))), e), brk=grow(dirs(EDGE, o(SK['brk'](K['brk']))), e),
                tip=grow(dirs(TIP, o(tip_body(K['tip'], b))), e), centre=dirs(FACE, o(([(h, -h, r), (h, h, r), (-h, h, r), (-h, -h, r)], [0] * 4))))


def rx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def sweep(K, b, steps=721):
    B = bodies(K, b); mir = B['brk'] @ np.diag([1, 1, 1])
    E = EDGE; flat = lambda D, C: Polygon((D @ C.T)[:, :2] / (D @ C.T)[:, 2:]).buffer(0)
    M = np.diag([-1.0, 1, 1]); C2 = E.T @ np.diag([-1.0, -1, 1]) @ E          # mirror x, half turn about the hub
    side = lambda D: (D @ E.T @ M) @ E
    base = [B['brk'], side(B['brk'])]
    ring = []
    for m in G:
        t = m @ [1, 1, 1]; p = m @ [-1, 1, 1]; h = m @ [0, 1, 1]
        for f, v, D in (('tip', t, B['tip']), ('plate', p, B['plate'])):
            if v[0] > 0 and not any(n == f and np.allclose(v, w) for n, w, _ in ring): ring.append((f, v, D @ m.T))
        if h[0] > .5:
            for q in base:
                ring.append(('base', h, q @ m.T)); ring.append(('base', h, q @ C2.T @ m.T))
    own = [('own base', D) for D in base] + [('own base', D @ C2.T) for D in base]
    slice_ = own + [('centre', B['centre']), ('centre', B['centre'] @ rx(-np.pi / 2).T)]
    worst = {}

    def note(k, g, t):
        if k not in worst or g < worst[k][0]: worst[k] = (g, t)
    gear0 = flat(B['gear'], E); sl = [(n, D, flat(D, E) if (D @ E[2]).min() > .3 else None) for n, D in slice_]
    for t in np.linspace(0, 1, steps):
        A = rx(2 * np.pi * t); g = affinity.rotate(gear0, b.get('dir', 1) * 1200 * t, origin=(0, 0))
        for n, D, P in sl[:6]: note(f'gear - {n}', gap(g, P), 360 * t)
        for n, v, D in ring:
            Q = D @ A.T; z = Q @ E[2]
            if z.min() < .3: continue
            q = flat(Q, E); note(f'gear - {n}', gap(g, q), 360 * t)
            for w, _, P in sl: note(f'{w} - {n}', gap(P, q), 360 * t)
    for n, D, P in sl[4:]:
        for w, _, O in sl[:4]: note(f'{w} | {n}', gap(P, O), 0)
    return worst


def gap(a, b):
    d = a.distance(b)
    return d if d > 0 else -np.sqrt(a.intersection(b).area)


BODY = dict(rim=.02, h=.229, hr=.03, notch=.417, nr=.012)
if __name__ == '__main__':
    q = json.load(open(f"{OUT}/{sys.argv[1] if len(sys.argv) > 1 else 'sketch.json'}")); b = {**BODY, **q.get('body', {})}
    for d in (1, -1):
        w = sweep(q['shapes'], {**b, 'dir': d}, 361); print('gear spins', d)
        for k, (g, t) in sorted(w.items(), key=lambda x: x[1][0]): print(f'  {k:22s} {g * MM:7.2f} mm at {t:.1f} deg')
