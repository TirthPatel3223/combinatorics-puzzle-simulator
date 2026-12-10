"""Number of positions of the YuXin Multi-Skewb Cube, and how long a scramble has to be.

    python tools/multiskewb/mixing.py

The positions are counted with the permutation group that the eight corner turns generate on the
stickers (sympy's Schreier-Sims). Mixing: for one sticker of each kind of piece, the total variation
distance of its place from uniform after N random turns (never the same corner twice running),
estimated by simulating many scrambles.
"""
import itertools
import random
from collections import Counter

from sympy import factorial
from sympy.combinatorics import Permutation, PermutationGroup

CORNERS = [s for s in itertools.product((1, -1), repeat=3)]
FACES = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def neighbours(a, b):
    return sum(x != y for x, y in zip(a, b)) == 1


def turn(v, k, d):
    """Rotate v a third of a turn about corner k's diagonal (a cyclic permutation of signed axes)."""
    c = CORNERS[k]
    w = [v[i] * c[i] for i in range(3)]  # into the frame where the diagonal is (1, 1, 1)
    w = [w[2], w[0], w[1]] if d > 0 else [w[1], w[2], w[0]]
    return tuple(w[i] * c[i] for i in range(3))


def turn_caps(caps, k, d):
    return frozenset(CORNERS.index(turn(CORNERS[j], k, d)) for j in caps)


def sticker_points():
    """(kind, corners that carry the piece, face looked at): one per sticker, but only one pair for
    an edge (its ball stickers go with its shell ones) and none for the core, which never moves."""
    points = []
    for size in (1, 2, 3, 4):
        for caps in itertools.combinations(range(8), size):
            vs = [CORNERS[j] for j in caps]
            shared = [f for f in FACES if all(dot(v, f) > 0 for v in vs)]
            fs = frozenset(caps)
            if size == 1:
                points += [("ball corner", fs, f) for f in shared]
            elif size == 2 and neighbours(*vs):
                points += [("edge", fs, f) for f in shared]
            elif size == 3 and len(shared) == 1:
                points.append(("bar", fs, shared[0]))
            elif size == 4:
                if len(shared) == 1:
                    points.append(("centre", fs, shared[0]))
                for j in caps:
                    if all(neighbours(CORNERS[j], CORNERS[i]) for i in caps if i != j):
                        points += [("corner", fs, f) for f in FACES if dot(CORNERS[j], f) > 0]
    return points


POINTS = sticker_points()
INDEX = {p: i for i, p in enumerate(POINTS)}
COUNTS = Counter(p[0] for p in POINTS)
assert COUNTS == {"ball corner": 24, "edge": 24, "bar": 24, "centre": 6, "corner": 24}, COUNTS
ALL = ("ball corner", "edge", "bar", "centre", "corner")


def permutation(k, d):
    image = []
    for kind, caps, face in POINTS:
        if k in caps:
            image.append(INDEX[(kind, turn_caps(caps, k, d), turn(face, k, d))])
        else:
            image.append(INDEX[(kind, caps, face)])
    return image


TURNS = {(k, d): permutation(k, d) for k in range(8) for d in (1, -1)}


def orbit(point):
    """The places a sticker can reach."""
    seen = {point}
    todo = [point]
    while todo:
        at = todo.pop()
        for k in range(8):
            to = TURNS[(k, 1)][at]
            if to not in seen:
                seen.add(to)
                todo.append(to)
    return sorted(seen)


def order(kinds):
    keep = [i for i, p in enumerate(POINTS) if p[0] in kinds]
    at = {i: n for n, i in enumerate(keep)}
    return PermutationGroup([Permutation([at[TURNS[(k, 1)][i]] for i in keep]) for k in range(8)]).order()


def count_positions():
    whole = order(ALL)
    each = {k: order((k,)) for k in ALL}
    without_bars = order(tuple(k for k in ALL if k != "bar"))
    kernel = whole // without_bars
    print("group order", whole)
    print("per kind", each)
    orbits = sorted({tuple(orbit(i)) for i, p in enumerate(POINTS) if p[0] == "bar"})
    print("bars: orbits of", [len(o) for o in orbits], "stickers; permutations with everything else fixed",
          kernel, "= (12!/2)^2:", kernel == (factorial(12) // 2) ** 2)
    assert [len(o) for o in orbits] == [12, 12] and kernel == each["bar"]
    # in each orbit two bars of every colour look alike (swapping them also covers the parity)
    for o in orbits:
        assert Counter(POINTS[i][2] for i in o) == {f: 2 for f in FACES}
    positions = without_bars * (factorial(12) // factorial(2) ** 6) ** 2
    print("distinct positions", positions, "= %.4e" % float(positions))
    print(
        "product of the kinds without bars",
        each["ball corner"] * each["edge"] * each["centre"] * each["corner"],
        "joint",
        without_bars,
    )


def mixing():
    first = {kind: next(i for i, p in enumerate(POINTS) if p[0] == kind) for kind in ALL}
    rng = random.Random(1)
    trials = 40000
    for n in (30, 50, 80, 120):
        seen = {kind: Counter() for kind in ALL}
        untouched = 0
        for _ in range(trials):
            where = dict(first)
            last = -1
            done = 0
            touched = False
            while done < n:
                k = rng.randrange(8)
                if k == last:
                    continue
                last = k
                g = TURNS[(k, rng.choice((1, -1)))]
                for kind in ALL:
                    where[kind] = g[where[kind]]
                touched = touched or k in POINTS[first["ball corner"]][1]
                done += 1
            for kind in ALL:
                seen[kind][where[kind]] += 1
            untouched += not touched
        line = []
        for kind in ALL:
            # a ball corner's sticker only goes round its own piece, an edge or bar sticker stays in
            # its orbit
            places = orbit(first[kind])
            size = len(places)
            tv = sum(abs(seen[kind][i] / trials - 1 / size) for i in places) / 2
            base = Counter(rng.randrange(size) for _ in range(trials))
            floor = sum(abs(base[i] / trials - 1 / size) for i in range(size)) / 2
            line.append(f"{kind} {tv:.3f} (uniform {floor:.3f})")
        print(f"{n:4d} turns:", ", ".join(line), f"| a ball corner never turned {untouched / trials:.4f}")


if __name__ == "__main__":
    count_positions()
    mixing()
