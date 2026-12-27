"""Cameras of three angled mf8 photos on which fit.py went astray: seeded by corners and groove crossings read off the photos by hand, then
moved onto the photos' own lines. The puzzle's proportions stay as they are. Writes the cameras back into fit-out/crazytetra/mf8all.json."""
import sys, json; sys.path.insert(0, 'tools/crazytetra')
import numpy as np, cv2
from scipy.optimize import fsolve, least_squares
from fit import G, SCALE, lines_of
from lines import N, project, seen
D, R, L, F = range(4)
# Three faces meet in a corner; ('e', i, j, k): the edge of i and j with the cut under k; ('t', i, j, k): on face i, the cuts under j and k. In 1/500 of the width.
P = {'mercury': {(F, R, L): (307, 53), (F, L, D): (48, 382), (F, R, D): (443, 480), ('t', F, R, L): (265, 217), ('t', F, L, D): (175, 333), ('t', F, R, D): (309, 364), ('e', F, L, R): (221, 122), ('e', F, D, R): (329, 480), ('e', F, R, L): (360, 148), ('e', F, D, L): (130, 430), ('e', F, L, D): (88, 292), ('e', F, R, D): (430, 360)},
     'venus': {(F, R, L): (293, 52), (F, L, D): (48, 380), (F, R, D): (362, 468), ('e', F, L, R): (209, 117), ('e', F, D, R): (262, 467), ('e', F, R, L): (315, 139), ('e', F, L, D): (83, 287), ('e', F, R, D): (352, 351), ('e', R, L, F): (352, 111), ('e', R, D, F): (408, 463)},
     'uranus': {(F, R, L): (285, 51), (F, L, D): (50, 365), (F, R, D): (345, 451), ('e', F, L, R): (203, 113), ('e', F, D, R): (250, 453), ('e', F, R, L): (303, 133), ('e', F, L, D): (85, 280), ('e', F, R, D): (334, 338), ('e', R, L, F): (347, 105), ('e', R, D, F): (400, 445)}}
J = json.load(open('fit-out/crazytetra/mf8all.json')); geo = J['geo']; r0, h, k, b = geo[:4]
def spot(key):
    on = lambda i: lambda p: np.linalg.norm(p - N[i] * (1 - r0)) - r0
    def cut(j): return lambda p: p @ N[j] - h - k * np.sqrt(max(p @ p - (p @ N[j]) ** 2, 1e-9)) - b * (p @ p - (p @ N[j]) ** 2)
    if key[0] == 'e': f, s = [on(key[1]), on(key[2]), cut(key[3])], N[key[1]] + N[key[2]] + .5 * N[key[3]]
    elif key[0] == 't': f, s = [on(key[1]), cut(key[2]), cut(key[3])], N[key[1]] + .4 * (N[key[2]] + N[key[3]])
    else: f, s = [on(i) for i in key], 1.8 * sum(N[i] for i in key)
    p, _, ok, _ = fsolve(lambda p: [q(p) for q in f], s, full_output=True); assert ok == 1, key; return p
for name, pts in P.items():
    p = [p for p in G['mf8all']['photos'] if f'plus-{name}' in p['file']][0]; im, size, tree, _, lines = lines_of(p, 3); w, h2 = size; X = np.array([spot(q) for q in pts]); Y = np.array(list(pts.values())) * w / 500; best = None
    for az in (-10, -30, -50):
        a, e = np.radians(az), np.radians(15); Q = np.array([[1, 0, 0], [0, np.cos(e), -np.sin(e)], [0, np.sin(e), np.cos(e)]]) @ np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]); x = np.r_[cv2.Rodrigues(Q)[0].ravel(), 0, 0, np.log(9), 1.]
        s = least_squares(lambda x: np.r_[(project(X, x, size)[0] - Y).ravel() * 500 / w, 60 * (x[5] - np.log(10))], x, x_scale=SCALE, loss='soft_l1', f_scale=3, max_nfev=300); best = s if best is None or s.cost < best.cost else best
    x = best.x; px = np.linalg.norm(project(X, x, size)[0] - Y, axis=1) * 500 / w
    # Now the photo's own lines: the model's, seen from there, lie on them as closely as they can.
    skip = p.get('skip', [])
    for cap in (6, 4):
        n = len(seen(x, geo, size, skip))
        def f(x): d = np.minimum(tree.query(seen(x, geo, size, skip))[0], cap); d = np.resize(np.r_[d, np.full(max(0, n - len(d)), cap)], n); return np.r_[d, 100 * (x[5] - np.log(10)), (project(X, x, size)[0] - Y).ravel() * 500 / w]
        x = least_squares(f, x, x_scale=SCALE, max_nfev=40).x
    d = tree.query(seen(x, geo, size, skip))[0]; print(name, size, 'points off by', px.round(1), 'lines: median %.2f, within 3: %.2f' % (np.median(d), (d < 3).mean()), 'eye %.1f' % np.exp(x[5])); J['cams'][p['file']] = [float(v) for v in x]
json.dump(J, open('fit-out/crazytetra/mf8all.json', 'w'), indent=1)
