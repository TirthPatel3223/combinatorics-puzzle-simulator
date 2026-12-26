"""Flat model of the octahedral Mixups: the solid's faces cut by the cells of the 3x3 Mixup mechanisms.
Units: half the edge of the mechanism's cube = 1 for the Greenhill shapes, centre to vertex = 1 for the Trajber ones."""
import itertools, math
import numpy as np
R2, R3 = math.sqrt(2), math.sqrt(3)
def solid(shape, h=None):
    """Half spaces n.x <= d (n not normalised), one per colour face."""
    if shape in ('greenhill', 'capped'):
        h = h or R2; out = [((sx, sy, 0), h) for sy in (1, -1) for sx in (1, -1)] + [((0, sy, sz), h) for sy in (1, -1) for sz in (1, -1)]
        if shape == 'capped': out += [((1, 0, 0), 1), ((-1, 0, 0), 1), ((0, 0, 1), 1), ((0, 0, -1), 1)]
        return [(np.array(n, float), d) for n, d in out]
    return [(np.array(s, float), h or 1.) for s in itertools.product((1, -1), repeat=3)]
def rot45(cell):
    """The same cell turned 45 degrees about y."""
    c = 1 / R2; M = np.array([[c, 0, c], [0, 1, 0], [-c, 0, c]]); return [(M @ n, d) for n, d in cell]
def cells(family, d, taper=True, m=None, o=None):
    """List of (kind, half spaces). m: half width of the middle strip of a split edge as a - b; o: where the Plus cut turns parallel to the cube's face."""
    e = np.eye(3); out = []
    for s in itertools.product((1, -1), repeat=3): out.append(('corner', [(-s[i] * e[i], -d) for i in range(3)]))
    k = R3 if family == '30' else 1; q = 2 * d if family == '30' else R2 * d
    for a in range(3):
        for s in (1, -1):
            c = [(t * e[m], d) for m in range(3) if m != a for t in (1, -1)]
            if taper: c += [(k * t * e[m] - s * e[a], -q) for m in range(3) if m != a for t in (1, -1)]
            else: c += [(-s * e[a], -d)]
            out.append(('centre', c))
    for c in range(3):
        a, b = (c + 1) % 3, (c + 2) % 3
        for sa, sb in itertools.product((1, -1), repeat=2):
            A, B = sa * e[a], sb * e[b]; box = [(-A, -d), (-B, -d), (e[c], d), (-e[c], d)]
            if family == 'oskar': out.append(('edge', box))
            elif family == 'plus':
                w = R2 * d if m is None else m; o = 9 if o is None else o
                out.append(('edge', box + [(A - B, w), (B - A, w)]))
                if o < 9: out += [('edge+', box + [(B - A, -w), (-B, -o)]), ('edge+', box + [(A - B, -w), (-A, -o)])]
                out += [('cap', box + [(B - A, -w), (B, o)]), ('cap', box + [(A - B, -w), (A, o)])]
            else:
                # strips at 0, 30, 60, 90 degrees, each 2d wide; what is left between them
                w = 2 * d if m is None else m
                for A, B in ((A, B), (B, A)):
                    out.append(('thin', box + [(-A + R3 * B, -w)]))
                    out.append(('med', box + [(R3 * B - A, w), (A - R3 * B, w)]))
                out.append(('mid', box + [(A - R3 * B, -w), (B - R3 * A, -w)]))
    return out
def puzzle(p, d, h=None, m=None, o=None):
    shape, family, belt = {'om1': ('greenhill', 'oskar', 0), 'om1p': ('greenhill', 'plus', 0), 'om2': ('trajber', 'oskar', 0), 'om2p': ('trajber', 'plus', 0),
                           'om3': ('capped', 'oskar', 0), 'om4': ('greenhill', 'oskar', 1), 'om30': ('trajber', '30', 0)}[p]
    C = cells(family, d, True, m, o); e = np.eye(3)
    if belt: C = [(k, rot45(c) if all(any(abs(n @ (t * e[1])) > .99 and abs(x - d) < 1e-9 and n @ (t * e[1]) > 0 for n, x in c) for t in (1, -1)) else c) for k, c in C]
    return solid(shape, h), C
def clip(poly, n, d):
    out = []; s = [float(n @ p) - d for p in poly]
    for i in range(len(poly)):
        j = (i + 1) % len(poly)
        if s[i] <= 1e-9: out.append(poly[i])
        if (s[i] < -1e-9 and s[j] > 1e-9) or (s[i] > 1e-9 and s[j] < -1e-9): out.append(poly[i] + (poly[j] - poly[i]) * s[i] / (s[i] - s[j]))
    return out
def area(q): q = np.array(q); return np.linalg.norm(sum(np.cross(q[i] - q[0], q[i + 1] - q[0]) for i in range(1, len(q) - 1))) / 2
def face_polys(planes):
    out = []
    for i, (n, d) in enumerate(planes):
        u = np.cross(n, [.3, .5, .81]); u /= np.linalg.norm(u); w = np.cross(n, u) / np.linalg.norm(n); c = n * d / (n @ n)
        q = [c + 9 * u, c + 9 * w, c - 9 * u, c - 9 * w]
        for j, (m, e) in enumerate(planes):
            if j != i: q = clip(q, m, e)
        out.append(np.array(q))
    return out
def stickers(planes, C):
    out = []
    for i, f in enumerate(face_polys(planes)):
        for k, c in C:
            q = list(f)
            for n, d in c:
                q = clip(q, n, d)
                if len(q) < 3: break
            if len(q) >= 3 and area(q) > 1e-5: out.append((i, k, np.array(q)))
    return out
if __name__ == '__main__':
    from collections import Counter
    V = 2 * R2 - 1; D = {'o': R2 - 1, 'p': 1 / (1 + 2 * R2), '3': (R3 - 1) / 4}
    for p, d, h, o in [('om1', D['o'], R2, 9), ('om1p', D['p'], R2, (1 + R2) * D['p']), ('om2', D['o'], V, 9), ('om2p', D['p'], V, 9), ('om3', D['o'], R2, 9), ('om4', D['o'], R2, 9), ('om30', D['3'], V, 9)]:
        s, C = puzzle(p, d, h, None, o); st = stickers(s, C); fa = [area(f) for f in face_polys(s)]
        print(p, 'pieces', len(C), 'stickers', len(st), dict(Counter(k for _, k, _ in st)), 'covered', round(sum(area(q) for _, _, q in st) / sum(fa), 4))
