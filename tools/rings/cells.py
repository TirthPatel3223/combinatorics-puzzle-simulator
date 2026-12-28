"""Cuts crossing circles until every turn takes whole pieces to whole pieces.

The rims of the circles are the first cuts. A cut inside a circle is carried along by its turns, and leaves a cut where it
arrives. That is repeated until nothing new turns up; the arcs then part the puzzle into its pieces.
"""
import math

import numpy as np

TAU = 2 * math.pi
EPS = 1e-7


class Arcs:
    """Arcs by circle: (x, y, r) -> merged intervals of angle."""

    def __init__(self):
        self.of = {}

    def key(self, c, r):
        for k in self.of:
            if abs(k[0] - c[0]) < 1e-6 and abs(k[1] - c[1]) < 1e-6 and abs(k[2] - r) < 1e-6:
                return k
        k = (c[0], c[1], r)
        self.of[k] = []
        return k

    def add(self, c, r, a, b):
        """The arc from a to b, anticlockwise. Returns whether any of it is new."""
        if b - a < 1e-6:
            return False
        a0 = a % TAU
        parts = [(a0, min(a0 + b - a, TAU))] + ([(0.0, a0 + b - a - TAU)] if a0 + b - a > TAU + 1e-9 else [])
        k = self.key(c, r)
        new = False
        for p, q in parts:
            have = self.of[k]
            covered = sum(max(0, min(q, v) - max(p, u)) for u, v in have)
            if q - p - covered < 2e-6:
                continue
            new = True
            out = []
            for u, v in sorted(have + [(p, q)]):
                if out and u <= out[-1][1] + 1e-6:
                    out[-1] = (out[-1][0], max(v, out[-1][1]))
                else:
                    out.append((u, v))
            self.of[k] = out
        return new


def crossings(c0, r0, c1, r1):
    """Angles on the first circle where it meets the second."""
    dx, dy = c1[0] - c0[0], c1[1] - c0[1]
    d = math.hypot(dx, dy)
    if d < 1e-9 or d > r0 + r1 + 1e-9 or d < abs(r0 - r1) - 1e-9:
        return []
    x = (d * d + r0 * r0 - r1 * r1) / (2 * d * r0)
    h = math.acos(max(-1, min(1, x)))
    a = math.atan2(dy, dx)
    return [a - h, a + h] if h > 1e-6 else [a]


def inside(c, r, a, b, g):
    """The parts of an arc within the circle g = (x, y, radius, ...)."""
    cuts = [a]
    for t in crossings(c, r, g[:2], g[2]):
        t = a + (t - a) % TAU
        if a + 1e-7 < t < b - 1e-7:
            cuts.append(t)
    cuts = sorted(cuts) + [b]
    for u, v in zip(cuts, cuts[1:]):
        m = (u + v) / 2
        if math.hypot(c[0] + r * math.cos(m) - g[0], c[1] + r * math.sin(m) - g[1]) < g[2] - 1e-9:
            yield u, v


def close(discs, most=60):
    """discs: (x, y, radius, turns in a full circle)."""
    arcs = Arcs()
    todo = [((x, y), r, 0.0, TAU) for x, y, r, _ in discs]
    for q in todo:
        arcs.add(*q)
    for _ in range(most):
        fresh = []
        for c, r, a, b in todo:
            for g in discs:
                for u, v in inside(c, r, a, b, g):
                    for k in range(1, g[3]):
                        t = TAU * k / g[3]
                        dx, dy = c[0] - g[0], c[1] - g[1]
                        c2 = (g[0] + math.cos(t) * dx - math.sin(t) * dy, g[1] + math.sin(t) * dx + math.cos(t) * dy)
                        if arcs.add(c2, r, u + t, v + t):
                            fresh.append((c2, r, u + t, v + t))
        if not fresh:
            return arcs
        todo = fresh
    raise RuntimeError(f'the cuts do not end: {len(todo)} new ones in the last round')


class Cell:
    """A piece: its corners in order, and the arc that leads on from each (centre, radius, from, to)."""

    def __init__(self, arcs):
        self.arcs = arcs
        self.line = np.array([[c[0] + r * math.cos(t), c[1] + r * math.sin(t)] for c, r, a, b in arcs for t in np.linspace(a, b, 40)[:-1]])
        x, y = self.line.T
        x1, y1 = np.roll(x, -1), np.roll(y, -1)
        cross = x * y1 - x1 * y
        self.area = cross.sum() / 2
        self.middle = np.array([((x + x1) * cross).sum(), ((y + y1) * cross).sum()]) / (6 * self.area) if abs(self.area) > 1e-12 else self.line.mean(0)

    @property
    def corners(self):
        return [(c[0] + r * math.cos(a), c[1] + r * math.sin(a)) for c, r, a, _ in self.arcs]

    @property
    def walls(self):
        """(x, y, radius, side): 1 lies outside that circle, -1 inside."""
        return [(c[0], c[1], r, -1 if b > a else 1) for c, r, a, b in self.arcs]


def cells(arcs, tol=2e-5):
    """The faces between the arcs."""
    pieces = [(k[:2], k[2], a, b) for k, spans in arcs.of.items() for a, b in spans]
    nodes = []

    def node(p):
        for i, q in enumerate(nodes):
            if abs(q[0] - p[0]) < tol and abs(q[1] - p[1]) < tol:
                return i
        nodes.append(p)
        return len(nodes) - 1

    edges = []
    for i, (c, r, a, b) in enumerate(pieces):
        cuts = [] if b - a > TAU - 1e-6 else [a, b]
        for j, (c1, r1, a1, b1) in enumerate(pieces):
            if i == j or (abs(c[0] - c1[0]) < 1e-6 and abs(c[1] - c1[1]) < 1e-6 and abs(r - r1) < 1e-6):
                continue
            for t in crossings(c, r, c1, r1):
                p = (c[0] + r * math.cos(t), c[1] + r * math.sin(t))
                s = math.atan2(p[1] - c1[1], p[0] - c1[0])
                if (s - a1 + 1e-5) % TAU <= b1 - a1 + 2e-5 and (t - a + 1e-5) % TAU <= b - a + 2e-5:
                    cuts.append(a + (t - a + 1e-5) % TAU - 1e-5)
        cuts.sort()
        if b - a > TAU - 1e-6:
            cuts.append(cuts[0] + TAU)
        for u, v in zip(cuts, cuts[1:]):
            p, q = (node((c[0] + r * math.cos(t), c[1] + r * math.sin(t))) for t in (u, v))
            if p != q or v - u > 1:
                edges.append((p, q, c, r, u, v))
    seen, once = set(), []
    for e in edges:
        m = (e[4] + e[5]) / 2
        k = (min(e[:2]), max(e[:2]), round((e[2][0] + e[3] * math.cos(m)) * 5e3), round((e[2][1] + e[3] * math.sin(m)) * 5e3))
        if k not in seen:
            seen.add(k)
            once.append(e)
    # Half edges, each with the direction and the bend it leaves its corner with.
    half = []
    for p, q, c, r, u, v in once:
        half.append((p, q, c, r, u, v, u + math.pi / 2, 1 / r))
        half.append((q, p, c, r, v, u, v - math.pi / 2, -1 / r))
    out = {}
    for h, e in enumerate(half):
        out.setdefault(e[0], []).append(h)

    def heading(h):
        # A little way along, so that cuts that touch come in the right order.
        e = half[h]
        return (e[6] + e[7] * 0.004) % TAU

    for p in out:
        out[p].sort(key=heading)
    done, faces = set(), []
    for h0 in range(len(half)):
        if h0 in done:
            continue
        h, ring = h0, []
        while h not in done:
            done.add(h)
            ring.append(h)
            around = out[half[h][1]]
            h = around[(around.index(h ^ 1) - 1) % len(around)]
        cell = Cell([half[k][2:6] for k in ring])
        if cell.area > 1e-7:
            faces.append(cell)
    return faces


def merge_straight(cell):
    """Joins arcs of one circle that follow each other."""
    arcs = list(cell.arcs)
    i = 0
    while len(arcs) > 1 and i < len(arcs):
        (c, r, a, b), (c1, r1, a1, b1) = arcs[i], arcs[(i + 1) % len(arcs)]
        if abs(c[0] - c1[0]) < 1e-6 and abs(c[1] - c1[1]) < 1e-6 and abs(r - r1) < 1e-6 and (b > a) == (b1 > a1):
            arcs[i] = (c, r, a, b + (b1 - a1))
            del arcs[(i + 1) % len(arcs)]
            i = 0
        else:
            i += 1
    return Cell(arcs)


def pieces_of(discs):
    got = [merge_straight(c) for c in cells(close(discs))]
    return [c for c in got if any(math.hypot(c.middle[0] - x, c.middle[1] - y) < r for x, y, r, _ in discs)]
