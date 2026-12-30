"""Sorts pieces into congruent shapes (turned, never mirrored) and says how each lies."""
import cmath
import math

from arcs import area, end, middle, points, sweep


def form(l):
    """A loop seen from its middle: per arc the corner, the circle's middle and the way."""
    m = middle(l)
    return m, [(a.p - m, a.c - m, a.way) for a in l]


def match(f, g):
    """Angle that turns form g into f, or None."""
    if len(f) != len(g):
        return None
    n = len(f)
    for k in range(n):
        w = f[0][0] / g[k][0]
        if abs(abs(w) - 1) > 1e-4:
            continue
        w /= abs(w)
        if all(f[i][2] == g[(k + i) % n][2] and abs(f[i][0] - w * g[(k + i) % n][0]) < 1e-4 and abs(f[i][1] - w * g[(k + i) % n][1]) < 1e-4 for i in range(n)):
            return math.degrees(cmath.phase(w)) % 360
    return None


def sort(loops):
    """(shapes, placements): a shape is a form, a placement (shape, middle, degrees)."""
    shapes, out = [], []
    for l in loops:
        m, f = form(l)
        for k, s in enumerate(shapes):
            t = match(f, s)
            if t is not None:
                out.append((k, m, t))
                break
        else:
            shapes.append(f)
            out.append((len(shapes) - 1, m, 0.0))
    return shapes, out


def sound(l):
    """How far the piece's own circles reach into it, and whether all of it can be seen from its middle."""
    m = middle(l)
    p = points(l, 0.01)
    turn = [cmath.phase((b - m) / (a - m)) for a, b in zip(p, p[1:] + p[:1])]
    return max((abs(q - a.c) - a.r) * a.way for a in l for q in p), min(turn)


if __name__ == '__main__':
    import algol
    from model import PUZZLES, build
    for name in [*PUZZLES, 'algol']:
        loops = [l for _, l, _ in algol.layout()] if name == 'algol' else build(name)[2]
        shapes, put = sort(loops)
        print(name, len(loops), 'shapes', len(shapes))
        for k, s in enumerate(shapes):
            l = next(l for l, p in zip(loops, put) if p[0] == k)
            into, seen = sound(l)
            print('  ', k, 'x', sum(p[0] == k for p in put), 'corners', len(s), 'area', round(area(l), 4), 'into %.4f' % into, 'seen %.4f' % seen, 'BAD' if into > 1e-3 or seen < -1e-6 else '')
