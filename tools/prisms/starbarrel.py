"""Cameras and sizes of the YJ Star Barrel from points marked on its photos.  python tools/prisms/starbarrel.py
The body's radius is 1. Tip i of the star stands at 72 i degrees between two coloured sides: 0 pink|green, 1 green|blue,
2 blue|teal, 3 teal|orange, 4 orange|pink; v i is the star's inner corner between tips i and i + 1. Sizes: the upright cuts'
distance, half the height, the level cuts' height, how far the edge's rounding takes a tip in and down. Writes the photos'
cameras to tools/gridmods/photos.json and layover.json, whose layover.py and silhouette.py are used for this puzzle as well."""
import json, os, sys
import numpy as np
sys.path.insert(0, 'tools/gridmods')
from three_marks import solve
def pts(x):
    d, h, v = x; a = {}
    for i in range(5):
        t = np.radians(72 * i); s = t + np.radians(36); r = d / np.cos(np.radians(36))
        for k, y in dict(t=h, b=-h, p=v, q=-v).items(): a[f'{k}{i}'] = (np.sin(t), y, np.cos(t))
        for k, y in dict(B=-h, Q=-v, P=v, T=h).items(): a[f'{k}{i}'] = (-y, np.sin(t), np.cos(t))   # with side F turned by F'
        a[f'v{i}'] = (r * np.sin(s), h, r * np.cos(s))
    return a
ALL = [(a, e, r) for a in range(0, 360, 60) for e in (25, 55) for r in range(0, 360, 60)]
W = ([0, 0, 800, 800], 1, (0, 0))
P = {'csb2': (*W, dict(t0=(290, 282), t1=(576, 260), t2=(592, 131), t3=(362, 86), t4=(168, 160), v1=(488, 192), v3=(330, 158), v4=(314, 208), p0=(290, 422), q0=(290, 565), b0=(293, 700), p1=(573, 400), q1=(570, 547), b1=(567, 668)), ALL),
     'csb4': (*W, dict(t0=(467, 476), t1=(293, 157), t2=(53, 227), t3=(76, 533), t4=(307, 702), v0=(302, 375), v1=(204, 313), v2=(149, 403), v3=(218, 522), v4=(307, 502), p0=(582, 422), q0=(693, 384), b0=(769, 347), p1=(422, 129), q1=(524, 100), b1=(627, 76)), ALL),
     'csb1': (*W, dict(t0=(444, 731), t1=(536, 558), t2=(400, 351), t3=(255, 413), t4=(284, 627), v0=(431, 588), v1=(420, 492), v2=(354, 463), v3=(324, 529), v4=(373, 604), p1=(627, 526), q1=(707, 493), b1=(773, 462), p2=(507, 324), q2=(591, 302), b2=(655, 283)), ALL),
     'sb1': ([500, 190, 880, 660], 1, (-500, -190), dict(t1=(680, 217), t3=(598, 343), t4=(790, 345), v2=(633, 290), p3=(597, 437), q3=(597, 541), b3=(597, 605), p4=(787, 435), q4=(782, 532), b4=(772, 608)), ALL)}
P['csb3'] = (*W, dict(t1=(342, 182), t3=(89, 609), t4=(356, 742), v0=(349, 397), v1=(236, 357), v2=(172, 462), v3=(252, 566), v4=(351, 538), B0=(644, 135), Q0=(647, 320), P0=(650, 507), T0=(653, 680), B1=(345, 163), Q1=(351, 364), P1=(357, 562)), ALL)   # sides F and BR turned
P['sb1'] = (P['sb1'][0], 1, (500, 190), *P['sb1'][3:])
MORE = {'csb2': {'bright': 'paper'}, 'csb4': {'bright': 'paper'}, 'csb3': {'mesh': 'pattern', 'bright': 'paper'}}
if __name__ == '__main__':
    x, c = solve(P, [.309, .95, .32], pts, [.2, .7, .1], [.45, 1.3, .6]); print(np.round(x, 4))
    H = 'tools/gridmods/'; A, U = json.load(open(H + 'photos.json')), json.load(open(H + 'layover.json')); F = dict(csb2='csb-2.jpg', csb4='csb-4.jpg', csb1='csb-1.jpg', sb1='sbarrel-1.jpg', csb3='csb-3.jpg')
    for n, k in enumerate(P):
        id = f'yj-star-barrel-{n + 1}'; A[id] = [f'three9/photos/{F[k]}', c[k]['box']]; U[id] = {'puzzle': 'yj-star-barrel', 'cam': c[k]['cam'], **MORE.get(k, {})}
    json.dump(A, open(H + 'photos.json', 'w'), indent=0); open(H + 'layover.json', 'w').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in U.items()) + '\n}\n')
