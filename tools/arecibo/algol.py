"""Algol: its four shapes and where they lie when solved. Radii of a circle, y up, the left circle at -G/2.

Ten arcs of the other rim, 36 degrees apart, leave triangles and bones by turns. A leaf and a horn fill the room of a triangle and a
bone: the parent turned by 36 degrees about the other middle is cut by the rim. G is the distance at which the horn's two hollow sides
just touch, and the leaf fits again after a turn by JUMBLE (52.54 degrees). That
angle only builds the shapes: on the finished puzzle nothing but multiples of 36 degrees sets a circle free."""
import cmath
import math

from arcs import Arc, area, cut, lies, meet, points, turn

RAD = math.pi / 180
G = 2 / abs(cmath.exp(-72j * RAD) - (1 - cmath.exp(-36j * RAD)))
JUMBLE = 2 * math.degrees(math.atan(math.sin(36 * RAD) / (2 - math.cos(36 * RAD))))
HUB = 0.296


def pol(r, a):
    return r * cmath.exp(1j * a * RAD)


def inside(walls, near):
    """The cell of some unit circles (centre, inside?) that holds a point."""
    first = next(c for c, keep in walls if keep)
    cells = [[Arc(first, 1.0, 1, first + 1)]]
    for c, keep in walls:
        if c == first:
            continue
        cells = [l for old in cells for l, i in cut(old, c) if i == keep]
    out = [l for l in cells if wind(l, near)]
    assert len(out) == 1, len(out)
    return out[0]


def wind(l, p):
    q = points(l, 0.02)
    return abs(sum(cmath.phase((b - p) / (a - p)) for a, b in zip(q, q[1:] + q[:1]))) > 3


C_STAR = G - pol(G, -36)          # the left middle, turned by 36 degrees about the right one
# All of them for the slot at 0 of a circle round 0.
TRIANGLE = inside([(0, 1), (pol(G, 36), 1), (pol(G, -36), 1)], 0.8 + 0j)
BONE = inside([(0, 1), (pol(G, 54), 0), (pol(G, -54), 0), (pol(G, 18), 1), (pol(G, -18), 1)], 0.8 + 0j)
HORN = inside([(0, 1), (C_STAR, 0), (pol(G, -72), 0), (pol(G, 0), 1)], pol(0.95, -9))
_leaf = inside([(C_STAR, 1), (pol(G, -36), 1)], (C_STAR + pol(G, -36)) / 2)
_mid = (C_STAR + pol(G, -36)) / 2
_u = (pol(G, -36) - C_STAR) / abs(pol(G, -36) - C_STAR)


def _trims():
    """The rim of the own circle and that of the other one trim the ends; the leaf is the same turned over and turned round."""
    out = []
    for c in (0j, G + 0j):
        z = (c - _mid) / _u
        out += [_mid + _u * w for w in (z, -z, z.conjugate(), -z.conjugate())]
    return out


LEAF = _leaf
for _c in _trims():
    LEAF = max((l for l, i in cut(LEAF, _c) if i), key=area)


def flip(l):
    """Mirrored in the line through 0 (y to -y), still anticlockwise."""
    n = len(l)
    return [Arc(l[i].c.conjugate(), l[i].r, l[i].way, l[(i + 1) % n].p.conjugate()) for i in range(n)][::-1]


def disc(at, first, code):
    """A circle's pieces, clockwise from the angle `first`: T triangle, b bone, SL or LS a horn and a leaf."""
    out, a = [], first
    for word in code.split():
        if word in 'Tb':
            out.append((word, turn({'T': TRIANGLE, 'b': BONE}[word], 0j, a)))
            a -= 18
        elif word == 'LS':
            out += [('L', turn(LEAF, 0j, a)), ('S', turn(HORN, 0j, a))]
            a -= 36
        elif word == 'SL':
            # The mirror image reaches from the bone at a to the triangle at a - 18.
            out += [('S', turn(flip(HORN), 0j, a - 18)), ('L', turn(flip(LEAF), 0j, a - 18))]
            a -= 36
        elif word == '-':
            a -= 18
    return [(k, [Arc(p.c + at, p.r, p.way, p.p + at) for p in l]) for k, l in out]


LEFT, RIGHT = complex(-G / 2, 0), complex(G / 2, 0)


def layout():
    """As the photo of the underside shows it, turned over sideways: [(shape, loop, colour)]."""
    left = disc(LEFT, 36, 'T SL b T SL b T b LS T b T b T b T b')
    right = disc(RIGHT, 108 + 18, 'SL b T b LS T b T b T b T b')
    return [(k, l, 0) for k, l in left] + [(k, l, 1) for k, l in right]


if __name__ == '__main__':
    print('G', G, 'jumble', JUMBLE, 'c*', abs(C_STAR), 'areas', {k: round(area(l), 4) for k, l in {'T': TRIANGLE, 'b': BONE, 'S': HORN, 'L': LEAF}.items()})
    for k, l in {'T': TRIANGLE, 'b': BONE, 'S': HORN, 'L': LEAF}.items():
        print(k, [(round(a.p.real, 4), round(a.p.imag, 4)) for a in l])
    p = layout()
    print(len(p), 'across', [sum(lies(l, c, slack=2e-3) == 0 for _, l, _ in p) for c in (LEFT, RIGHT)])
    try:
        from shapely.geometry import Polygon
        q = [Polygon([(z.real, z.imag) for z in points(l, 0.01)]).buffer(0) for _, l, _ in p]
        worst = sorted(((q[i].intersection(q[j]).area, p[i][0], p[j][0], i, j) for i in range(len(q)) for j in range(i)), reverse=True)[:6]
        print('overlaps', worst)
    except ImportError:
        print('no shapely')
