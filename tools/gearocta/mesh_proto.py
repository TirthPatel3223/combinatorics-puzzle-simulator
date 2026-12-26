"""Do the teeth mesh? Every gear is a cone from the centre, so contact is a 2D question on the sphere of directions.
Checks the 5/8 and 7/8 spins of a quarter turn (Jaap) against the fitted outlines, and the two states that differ in phase."""
import json, sys, numpy as np
from shapely.geometry import Polygon
from pose import OUT
import shape
s2 = 2 ** -.5
def rot(ax, deg):
    a = np.radians(deg); x, y, z = np.array(ax) / np.linalg.norm(ax); c, s = np.cos(a), np.sin(a); C = 1 - c
    return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])
def cone(poly, axis, u):
    axis = np.array(axis, float) / np.linalg.norm(axis); u = np.array(u, float) / np.linalg.norm(u); w = np.cross(axis, u)
    P = np.array(poly.exterior.coords); d = axis + P[:, :1] * u + P[:, 1:] * w; return d / np.linalg.norm(d, axis=1)[:, None]
def overlap(A, B, mid):
    """area shared by two outlines, seen in the gnomonic plane at mid (deg^2) """
    mid = mid / np.linalg.norm(mid); u = np.cross(mid, [.3, .5, .81]); u /= np.linalg.norm(u); w = np.cross(mid, u)
    g = lambda D: Polygon(np.stack([D @ u / (D @ mid), D @ w / (D @ mid)], 1)).buffer(0)
    a, b = g(A), g(B); return a.intersection(b).area * 3283, a.distance(b) * 57.3
def run(p, spin_e=5 / 8, spin_v=5 / 8, n=60, verbose=True):
    ge, gv = shape.gear(*p['e'], 0), shape.gear(*p['v'], 22.5)
    U, F, R = np.eye(3)[2], np.eye(3)[0], np.eye(3)[1]
    uf, fr = (U + F) * s2, (F + R) * s2
    E0 = cone(ge, uf, np.cross(uf, [0, 1, 0])); Vf, Vr, Vu = cone(gv, F, U), cone(gv, R, U), cone(gv, U, F); Efr = cone(ge, fr, [1, -1, 0])
    worst = {}; near = {}
    for i in range(n + 1):
        a = 90 * i / n                                   # counterclockwise from outside; F -> R
        L = rot(U, a); E = E0 @ rot(uf, spin_e * 360 * i / n).T @ L.T; V = Vu @ rot(U, -spin_v * 360 * i / n).T @ L.T
        e = L @ uf
        for name, B, c in (('vertex U', V, U), ('vertex F', Vf, F), ('vertex R', Vr, R), ('edge FR', Efr, fr)):
            if np.degrees(np.arccos(np.clip(e @ c, -1, 1))) > 62: continue
            o, d = overlap(E, B, e + c); worst[name] = max(worst.get(name, (0, 0)), (round(o, 3), round(a, 1))); near[name] = min(near.get(name, 99), round(d, 2))
    if verbose: print('spin', round(spin_e, 3), 'worst overlap deg^2 @angle', worst, '\n   nearest deg', near)
    return sum(v[0] for v in worst.values())
if __name__ == '__main__':
    import os
    p = json.load(open(f'{OUT}/' + ('shape2.json' if os.path.exists(f'{OUT}/shape2.json') else 'joint.json')))['x']; from joint import unpack; p = unpack(p)
    for s in (5 / 8, -5 / 8, 4 / 8, 6 / 8, 7 / 8, 3 / 8): run(p, s, s)
    # the four pointers on each corner's carrier stand in the ring that the edge gears roll on
    n = np.ones(3) / 3 ** .5
    for hw, lo, hi in ((.036, .273, .447), (.03, .273, .447), (.036, .29, .447), (.03, .30, .44)):
        t = np.array([1, 0, 0]) - n / 3 ** .5; t /= np.linalg.norm(t); w = np.cross(n, t)
        P = [(lo, .5 * hw), (lo, -.5 * hw), (lo + .3 * (hi - lo), -hw), (lo + .7 * (hi - lo), -.8 * hw), (hi, -.0), (lo + .7 * (hi - lo), .8 * hw), (lo + .3 * (hi - lo), hw)]
        N = np.array([n + a * t + b * w for a, b in P]); N /= np.linalg.norm(N, axis=1)[:, None]
        ge = shape.gear(*p['e'], 0); U = np.eye(3)[2]; uf = np.array([1, 0, 1]) * s2; E0 = cone(ge, uf, [0, 1, 0]); wo, ne = (0, 0), 99
        for a in np.arange(-90, 91, 1.0):       # both edge gears that pass the pointer
            L = rot(U, a); E = E0 @ rot(uf, -225 * a / 90).T @ L.T; e = L @ uf
            if np.degrees(np.arccos(np.clip(e @ N[0], -1, 1))) > 60: continue
            o, d = overlap(E, N, e + N[0]); wo = max(wo, (round(o, 3), a)); ne = min(ne, d)
        print('pointer', hw, lo, hi, 'worst', wo, 'nearest', round(ne, 2))
