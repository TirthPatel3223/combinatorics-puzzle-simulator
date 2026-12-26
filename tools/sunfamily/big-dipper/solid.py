"""Prototype of the Big Dipper solid: a trapezo-rhombic dodecahedron (face inradius 1)
whose six four-valent corners are dimples of four three-valent corner pieces."""
import numpy as np
from itertools import combinations

AXIS = np.array([0.0, 0.0, 1.0])
EL = np.arcsin(np.sqrt(2.0 / 3.0))  # 54.74 deg: elevation of the cap faces


def normal(az, el):
    a = np.radians(az)
    return np.array([np.cos(el) * np.cos(a), np.cos(el) * np.sin(a), np.sin(el)])


FACES = {}  # name -> (normal, colour)
for k, col in enumerate(['lightblue', 'red', 'white', 'lightgreen', 'pink', 'yellow']):
    FACES['T%d' % k] = (normal(60 * k, 0), col)
for k, col in enumerate(['blue', 'cream', 'orange']):
    FACES['U%d' % (k + 1)] = (normal(90 + 120 * k, EL), col)
for k, col in enumerate(['green', 'grey', 'purple']):
    FACES['B%d' % (k + 1)] = (normal(90 + 120 * k, -EL), col)

DIMPLE_COLOUR = {('top', 30): 'yellow', ('top', 150): 'red', ('top', 270): 'lightgreen',
                 ('bot', 30): 'white', ('bot', 150): 'pink', ('bot', 270): 'lightblue'}


def vertices():
    names = list(FACES)
    N = np.array([FACES[n][0] for n in names])
    out = []
    for i, j, k in combinations(range(12), 3):
        M = N[[i, j, k]]
        if abs(np.linalg.det(M)) < 1e-6:
            continue
        p = np.linalg.solve(M, np.ones(3))
        if (N @ p <= 1 + 1e-9).all() and not any(np.linalg.norm(p - q) < 1e-6 for q, _ in out):
            out.append((p, [names[m] for m in range(12) if abs(N[m] @ p - 1) < 1e-7]))
    return out


def order_around(c, pts, n):
    e1 = pts[0] - c
    e1 /= np.linalg.norm(e1)
    e2 = np.cross(n, e1)
    return sorted(range(len(pts)), key=lambda i: np.arctan2((pts[i] - c) @ e2, (pts[i] - c) @ e1))


def build():
    verts = vertices()
    dimples = []
    for p, fs in verts:
        if len(fs) != 4:
            continue
        w = p / np.linalg.norm(p)
        ns = [FACES[f][0] for f in fs]
        order = order_around(w, [n - w * (n @ w) + w for n in ns], w)
        fs = [fs[i] for i in order]
        ns = [ns[i] for i in order]
        az = int(round(np.degrees(np.arctan2(w[1], w[0])))) % 360
        d = dict(w=w, faces=fs, colour=DIMPLE_COLOUR[('top' if w[2] > 0 else 'bot', az)], K=[], M=[], X=[])
        for i in range(4):
            a, b = ns[i], ns[(i + 1) % 4]
            # third face of a three-valent corner: unit, at 60 deg to both a and b
            base = (a + b) * 0.5 / (1 + a @ b)
            c = np.cross(a, b)
            c /= np.linalg.norm(c)
            h = np.sqrt(1 - base @ base)
            sols = [base + h * c, base - h * c]
            other = [ns[(i + 2) % 4], ns[(i + 3) % 4]]
            # of the two solutions one is the outer face of an ordinary corner; the dimple needs the
            # one leaning across the axis
            x = max(sols, key=lambda s: s @ w)
            d['X'].append(x)
            d['K'].append(np.linalg.solve(np.array([a, b, x]), np.ones(3)))
        for i in range(4):
            a = ns[i]
            x = d['X'][i]
            side = np.cross(w, a)  # plane through the dimple axis and the face normal
            side /= np.linalg.norm(side)
            d['M'].append(np.linalg.solve(np.array([a, x, side]), np.array([1.0, 1.0, 0.0])))
        d['C'] = w / (d['X'][0] @ w)
        dimples.append(d)
    faces = {}
    for name, (n, col) in FACES.items():
        vs = [(p, fs) for p, fs in verts if name in fs]
        c = sum(p for p, _ in vs) / len(vs)
        order = order_around(c, [p for p, _ in vs], n)
        poly = []
        for idx, oi in enumerate(order):
            p, fs = vs[oi]
            if len(fs) == 3:
                poly.append(p)
                continue
            d = next(d for d in dimples if np.linalg.norm(d['w'] * np.linalg.norm(p) - p) < 1e-6)
            i = d['faces'].index(name)
            prev = vs[order[idx - 1]][0]
            K1, K0, M = d['K'][i], d['K'][(i - 1) % 4], d['M'][i]
            if np.linalg.norm(K1 - prev) < np.linalg.norm(K0 - prev):
                poly += [K1, M, K0]
            else:
                poly += [K0, M, K1]
        faces[name] = (np.array(poly), n, col)
    facets = []
    for d in dimples:
        for i in range(4):
            poly = np.array([d['C'], d['M'][i], d['K'][i], d['M'][(i + 1) % 4]])
            facets.append((poly, d['X'][i], d['colour']))
    return faces, facets, dimples, verts


if __name__ == '__main__':
    faces, facets, dimples, verts = build()
    d = dimples[0]
    print('3-valent', sum(len(f) == 3 for _, f in verts), '4-valent', len(dimples))
    print('corner radius', np.linalg.norm(d['w'] / (d['X'][0] @ d['w'])), 'sharp', max(np.linalg.norm(p) for p, _ in verts))
    print('K', np.linalg.norm(d['K'][0]), d['K'][0] @ d['w'], 'M', np.linalg.norm(d['M'][0]), d['M'][0] @ d['w'])
