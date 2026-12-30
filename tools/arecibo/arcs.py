"""Pieces bounded by arcs of circles, cut exactly. A piece is a closed loop, anticlockwise, of arcs (centre, radius, way, start);
way is +1 where the arc runs anticlockwise round its centre. Points are complex numbers."""
import cmath
import math

EPS = 1e-7
TAU = 2 * math.pi


class Arc:
    __slots__ = ('c', 'r', 'way', 'p')

    def __init__(self, c, r, way, p):
        self.c, self.r, self.way, self.p = c, r, way, p


def sweep(a, q):
    """Angle run through from the start of an arc to q, always positive."""
    d = a.way * cmath.phase((q - a.c) / (a.p - a.c))
    return d if d > 1e-9 else d + TAU


def at(a, angle):
    return a.c + (a.p - a.c) * cmath.exp(1j * a.way * angle)


def end(loop, i):
    return loop[(i + 1) % len(loop)].p


def points(loop, step=0.03):
    out = []
    for i, a in enumerate(loop):
        s = sweep(a, end(loop, i))
        n = max(2, math.ceil(s * a.r / step))
        out += [at(a, s * k / n) for k in range(n)]
    return out


def area(loop):
    p = points(loop, 0.01)
    return sum((a.conjugate() * b).imag for a, b in zip(p, p[1:] + p[:1])) / 2


def middle(loop):
    p = points(loop, 0.01)
    s = m = 0
    for a, b in zip(p, p[1:] + p[:1]):
        w = (a.conjugate() * b).imag
        s += w
        m += w * (a + b)
    return m / (3 * s)


def meet(c1, r1, c2, r2):
    d = abs(c2 - c1)
    if d < EPS or d > r1 + r2 - EPS or d < abs(r1 - r2) + EPS:
        return []
    x = (d * d + r1 * r1 - r2 * r2) / (2 * d)
    h = math.sqrt(max(0, r1 * r1 - x * x))
    u = (c2 - c1) / d
    return [c1 + u * complex(x, h), c1 + u * complex(x, -h)]


def tidy(loop):
    """Joins arcs that run on along the same circle."""
    keep = [a for i, a in enumerate(loop) if abs(end(loop, i) - a.p) > 1e-6 or len(loop) == 1]
    return [a for i, a in enumerate(keep) if len(keep) == 1 or abs(a.c - keep[i - 1].c) > 1e-6 or a.way != keep[i - 1].way or abs(a.r - keep[i - 1].r) > 1e-6]


def cut(loop, c, r=1.0):
    """The pieces a circle cuts a piece into: [(loop, inside?)]."""
    if len(loop) == 1:
        a = loop[0]
        m = meet(a.c, a.r, c, r)
        if not m:
            return [(loop, abs(a.c - c) + a.r < r + EPS)]
        loop = [Arc(a.c, a.r, a.way, m[0]), Arc(a.c, a.r, a.way, m[1])]
    segs = []
    for i, a in enumerate(loop):
        s = sweep(a, end(loop, i))
        cuts = sorted(t for t in (sweep(a, q) for q in meet(a.c, a.r, c, r)) if 1e-6 < t < s - 1e-6)
        marks = [0, *cuts, s]
        for t0, t1 in zip(marks, marks[1:]):
            m = abs(at(a, (t0 + t1) / 2) - c) - r
            on = abs(a.c - c) < 1e-6 and abs(a.r - r) < 1e-6
            segs.append((Arc(a.c, a.r, a.way, at(a, t0)), at(a, t1), (1 if a.way < 0 else -1) if on else (1 if m > 0 else -1), on))
    if len({s for *_, s, on in segs if not on}) < 2:
        side = next((s for *_, s, on in segs if not on), -1)
        return [(tidy(loop), side < 0)]
    out = []
    for side in (-1, 1):
        chains = []
        n = len(segs)
        first = next(i for i in range(n) if segs[i][2] == side and segs[i - 1][2] != side)
        for k in range(n):
            a, q, s, _ = segs[(first + k) % n]
            if s != side:
                continue
            if segs[(first + k - 1) % n][2] == side and k:
                chains[-1][0].append(a)
                chains[-1][1] = q
            else:
                chains.append([[a], q])
        left = list(range(len(chains)))
        while left:
            i = first_ = left.pop(0)
            made = []
            while True:
                made += chains[i][0]
                q = chains[i][1]
                # On along the cutting circle, anticlockwise for what is inside it.
                way = -side

                def far(j):
                    d = (way * cmath.phase((chains[j][0][0].p - c) / (q - c))) % TAU
                    return 0 if d > TAU - 1e-6 else d
                j = min([first_, *left], key=far)
                if far(j) > 1e-6:
                    made.append(Arc(c, r, way, q))
                if j == first_:
                    break
                left.remove(j)
                i = j
            out.append((tidy(made), side < 0))
    return [(l, s) for l, s in out if len(l) > 1 and area(l) > 1e-7]


def turn(loop, c, degrees):
    w = cmath.exp(1j * math.radians(degrees))
    return [Arc(c + w * (a.c - c), a.r, a.way, c + w * (a.p - c)) for a in loop]


def lies(loop, c, r=1.0, slack=1e-5):
    """-1 inside the circle, 1 outside, 0 across its rim."""
    if len(loop) == 1:
        d = abs(loop[0].c - c)
        return -1 if d + loop[0].r < r + slack else 1 if d > r + loop[0].r - slack else 0
    d = [abs(p - c) - r for p in points(loop, 0.02)]
    return -1 if max(d) < slack else 1 if min(d) > -slack else 0


def discs(centres, r=1.0):
    """The cells of some circles."""
    out = []
    for i, c in enumerate(centres):
        new = [[Arc(c, r, 1, c + r)]]
        for b in centres[:i]:
            new = [l for old in new for l, inside in cut(old, b, r) if not inside]
        out = [l for old in out for l, _ in cut(old, c, r)] + new
    return out


def cut_all(pieces, circles, r=1.0):
    for c in circles:
        pieces = [l for old in pieces for l, _ in cut(old, c, r)]
    return pieces


def turned(pieces, c, degrees, r=1.0):
    return [turn(l, c, degrees) if lies(l, c, r) < 0 else l for l in pieces]
