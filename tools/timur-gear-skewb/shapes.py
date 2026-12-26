"""Forward model of one face: parameters -> sticker polygons (shapely), in half edges, y down as in rectify.py.

Every part is a cone from the puzzle's centre. The sun's outline lies in the face itself; the pronged gear's
outline lies in the plane at distance 1 along the cube's diagonal and is projected onto the face.
"""
import numpy as np
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union
from shapely.affinity import rotate, scale

FACE = box(-1, -1, 1, 1)
R2, R3, R6 = np.sqrt(2), np.sqrt(3), np.sqrt(6)


def tooth(p, n=28):
    """Half outline (r, w) of a tooth: neck, belly and rounded tip."""
    rn, wn, rb, wb, rt, e = p
    u = np.linspace(0, 1, n)
    a = np.c_[rn + (rb - rn) * u, wn + (wb - wn) * (0.5 - 0.5 * np.cos(np.pi * u))]
    s = np.sin(u[1:] * np.pi / 2)
    b = np.c_[rb + (rt - rb) * s, wb * np.maximum(1 - s * s, 0) ** e]
    return np.r_[[[0, wn]], a, b]


def gear(root, fillet, t, teeth, phase):
    h = tooth(t)
    one = Polygon(np.r_[h, (h * [1, -1])[::-1]]).buffer(0)
    g = unary_union([Point(0, 0).buffer(root, 48)] + [rotate(one, phase + 360 / teeth * k, origin=(0, 0)) for k in range(teeth)])
    return g.buffer(fillet, 16).buffer(-fillet, 16)


def onto_face(poly):
    """Outline around the diagonal (1,-1 on the face), at distance 1 along it, seen from the centre on the face z = 1.
    u runs along the face's diagonal away from the vertex, v across it."""
    p = np.asarray(poly.exterior.coords)
    p = np.concatenate([np.linspace(p[i], p[i + 1], 4, endpoint=False) for i in range(len(p) - 1)])
    a = np.array([1, 1, 1]) / R3  # x right, y up, z out
    eu = np.array([-1, -1, 2]) / R6
    ev = np.array([1, -1, 0]) / R2
    d = a + p[:, :1] * eu + p[:, 1:] * ev
    d = d / np.maximum(d[:, 2:], 0.2)
    return Polygon(np.c_[d[:, 0], -d[:, 1]]).buffer(0)


def inset(poly, m, r=0.012):
    return poly.buffer(-(m + r), 12).buffer(r, 12)


NAMES = ['sR', 'sF', 'srn', 'swn', 'srb', 'swb', 'srt', 'se',
         'pR', 'pF', 'prn', 'pwn', 'prb', 'pwb', 'prt', 'pe',
         'cap', 'capR', 'bt', 'bl', 'bi', 'bo', 't0', 't1', 't2', 'tw', 'tb', 'tR', 'mMW', 'mRK']
START = np.array([0.42, 0.07, 0.50, 0.095, 0.62, 0.125, 0.83, 0.6,
                  0.235, 0.05, 0.28, 0.075, 0.36, 0.095, 0.50, 0.6,
                  0.42, 0.03, 0.62, 0.075, 0.075, 0.075, -0.25, 0.02, -0.14, 0.13, 0.062, 0.02, 0.062, 0.066])
MARGIN_BLOCK = 0.036


def plastic(x, sun=0.0, pr=(0.0, 0.0)):
    v = dict(zip(NAMES, x))
    s = gear(v['sR'], v['sF'], [v[k] for k in ('srn', 'swn', 'srb', 'swb', 'srt', 'se')], 8, 0)
    # teeth on either side of the face's diagonal
    g = gear(v['pR'], v['pF'], [v[k] for k in ('prn', 'pwn', 'prb', 'pwb', 'prt', 'pe')], 6, 30)
    out = {'sun': [rotate(s, sun, origin=(0, 0))]}
    tr = onto_face(rotate(g, pr[0], origin=(0, 0))).intersection(FACE)
    bl = rotate(onto_face(rotate(g, pr[1], origin=(0, 0))).intersection(FACE), 180, origin=(0, 0))
    out['pronged'] = [tr, bl]
    L = v['cap']
    cap = Polygon([(-1, -1), (-1 + L, -1), (-1, -1 + L)]).buffer(-v['capR'], 12).buffer(v['capR'], 12)
    out['cap'] = [cap, rotate(cap, 180, origin=(0, 0))]
    # block: along the diagonal from the centre
    t, l, wi, wo = v['bt'], v['bl'], v['bi'], v['bo']
    d, n = np.array([-1, -1]) / R2, np.array([1, -1]) / R2
    c = np.array([-t, -t])
    b = Polygon([c - d * l + n * wi, c + d * l + n * wo, c + d * l - n * wo, c - d * l - n * wi])
    out['block'] = [b, rotate(b, 180, origin=(0, 0))]
    return out, v


def stickers(x, m, sun=0.0, pr=(0.0, 0.0)):
    p, v = plastic(x, sun, pr)
    out = {k: [inset(q, m) for q in p[k]] for k in ('sun', 'pronged', 'cap')}
    out['block'] = [inset(q, MARGIN_BLOCK + (m - x[28]) * 1.0, 0.006) for q in p['block']]
    # edge tooth on the top edge (tall corner on the left): a rounded triangle, given directly as the sticker
    y0 = -1 + v['tb'] + (m - x[28])
    k = m - x[28]
    tri = Polygon([(v['t0'] , y0), (v['t1'], y0), (v['t2'], y0 + v['tw'])]).buffer(-k * 0.8).buffer(-v['tR'], 8).buffer(v['tR'], 8)
    mir = scale(rotate(tri, 90, origin=(0, 0)), 1, -1, origin=(0, 0))  # onto the left edge, mirrored in the diagonal
    mir = Polygon([(b, a) for a, b in tri.exterior.coords]) if not tri.is_empty else tri
    out['tooth'] = [tri, mir, rotate(tri, 180, origin=(0, 0)), rotate(mir, 180, origin=(0, 0))]
    return out
