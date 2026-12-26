"""Line-and-arc sketches of the five sticker shapes; each returns (corners (x, y, r), bulges) on its chart (geom.py)."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'gear-ball'))
sys.path.insert(0, os.path.dirname(__file__))
from sketch import arc_bulge, outline  # noqa: E402,F401

P0 = dict(
    gear=dict(tipR=.278, tipA=.115, tr=.028, rootR=.195, rootA=.2, rr=.012, tb=.05),
    plate=dict(tx=.034, ty=.355, tr=.03, bx=.045, by=.24, br=.012, sb=.02, cx=.262, cy=.235, cr=.012, dx=.272, dy=.342, dr=.025, ex=.335, ey=.338, er=.025, v=.40, vr=.012),
    tri=dict(a=.19, ar=.035, u=.05, v=.2, ur=.012, lb=.03, hb=.03),
    brk=dict(ax=.335, ay=.205, ar=.02, bx=.575, by=.215, br=.03, cx=.575, cy=.11, cr=.03, dx=.41, dy=.07, dr=.012,
             ex=.40, ey=-.065, er=.012, fx=.545, fy=-.085, fr=.03, gx=.53, gy=-.21, gr=.03, hx=.295, hy=-.215, hr=.02, ab=.17),
    tip=dict(tx=.035, ty=.36, tr=.02, bx=.045, by=.30, br=.012, cx=.165, cy=.285, cr=.012, dx=.21, dy=.35, dr=.012, ex=.32, ey=.35, er=.02,
             fx=.2, fy=.19, fr=.06, b1=.08, b2=.25),
)


def tooth(k, a):
    pol = lambda R, t: (R * np.cos(t), R * np.sin(t))
    return [(*pol(k['rootR'], a - k['rootA']), k['rr']), (*pol(k['tipR'], a - k['tipA']), k['tr']),
            (*pol(k['tipR'], a + k['tipA']), k['tr']), (*pol(k['rootR'], a + k['rootA']), k['rr'])]


def gear(k):
    P, b = [], []
    rb = np.tan((np.pi / 3 - 2 * k['rootA']) / 4)
    for s in range(6):  # teeth at 0, 60, ...: a gap faces the plate (+y) and the tip (-y)
        P += tooth(k, s * np.pi / 3); b += [0, k['tb'], 0, rb]
    return P, b


def plate(k):
    c30, s30 = np.cos(np.pi / 6), np.sin(np.pi / 6)
    half = [(k['tx'], k['ty'], k['tr']), (k['bx'], k['by'], k['br']), (k['cx'], k['cy'], k['cr']), (k['dx'], k['dy'], k['dr']), (k['ex'], k['ey'], k['er'])]
    third = [(-x, y, r) for x, y, r in half] [::-1]
    # counter-clockwise: right half is walked backwards
    P, b = [], []
    for s in range(3):
        a = 2 * np.pi / 3 * s; c, d = np.cos(a), np.sin(a)
        seq = [(k['v'] * c30, k['v'] * s30, k['vr'])] + half[::-1] + third[::-1]
        P += [(c * x - d * y, d * x + c * y, r) for x, y, r in seq]
        b += [0, 0, 0, k['sb'], 0, 0, 0, k['sb'], 0, 0, 0]
    return P, b


def tri(k):
    return [(k['u'], k['v'], k['ur']), (-k['a'], k['a'], k['ar']), (-k['v'], -k['u'], k['ur'])], [k['lb'], k['lb'], k['hb']]


def brk(k):
    P = [(k[c + 'x'], k[c + 'y'], k[c + 'r']) for c in 'hgfedcba']
    return P, [0, 0, 0, 0, 0, 0, 0, -k['ab']]


def tip(k):
    R = [(k['fx'], k['fy'], k['fr']), (k['ex'], k['ey'], k['er']), (k['dx'], k['dy'], k['dr']), (k['cx'], k['cy'], k['cr']), (k['bx'], k['by'], k['br']), (k['tx'], k['ty'], k['tr'])]
    L = [(-x, y, r) for x, y, r in R[::-1]]
    return R + L, [k['b1'], 0, 0, 0, 0, 0, 0, 0, 0, 0, k['b1'], k['b2']]


SK = dict(gear=gear, plate=plate, tri=tri, brk=brk, tip=tip)


def curve(f, k, n_edge=8, n_arc=5):
    return outline(*SK[f](k), n_edge=n_edge, n_arc=n_arc)
