"""How many random turns scramble the DaYan 7x7 Skewb.

For every orbit of stickered pieces: the total variation distance from uniform of where a few of its
pieces are (and, for corners, how they are twisted) after n turns of the app's scramble, which never
turns about the same diagonal twice running.

    python tools/dayan-7x7-skewb/mixing.py
"""
import itertools

import numpy as np
from scipy.optimize import linprog
from scipy.spatial import ConvexHull, HalfspaceIntersection

COMPY, TIP = 4 / 3, 8 / 3
CORNERS = [np.array([1 if n[2] == "R" else -1, 1 if n[0] == "U" else -1, 1 if n[1] == "F" else -1])
           for n in "UFR UFL UBL UBR DFR DFL DBL DBR".split()]
DIAGONALS = [np.array(d) for d in ((1, 1, 1), (1, 1, -1), (1, -1, 1), (-1, 1, 1))]
RANGES = {"half": (0, np.inf), "compy": (COMPY, np.inf), "inner": (0, TIP), "slice": (0, COMPY), "ring": (COMPY, TIP), "tip": (TIP, np.inf)}
DEPTHS = tuple(RANGES)
MOVES = [(c, depth, sign) for c in range(8) for depth in DEPTHS for sign in (1, -1)]


def diagonal_of(c):
    return next(i for i, d in enumerate(DIAGONALS) if np.array_equal(d, CORNERS[c]) or np.array_equal(d, -CORNERS[c]))


def rotation(c, sign):
    """The 120 degree rotation about the diagonal through corner c (a signed permutation)."""
    axis = CORNERS[c] / np.sqrt(3)
    a = -sign * 2 * np.pi / 3
    k = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
    return np.rint(np.eye(3) + np.sin(a) * k + (1 - np.cos(a)) * k @ k).astype(int)


def carried(p, c, depth):
    s = CORNERS[c] @ p
    lo, hi = RANGES[depth]
    return lo < s < hi


def pieces():
    """(centroid, number of stickers) of every cell."""
    levels = [-9, -TIP, -COMPY, 0, COMPY, TIP, 9]
    out = []
    for combo in itertools.product(range(6), repeat=4):
        rows = []  # a.x + b <= 0
        for d, k in zip(DIAGONALS, combo):
            rows += [[*d, -levels[k + 1]], [*-d, levels[k]]]
        for e in np.eye(3):
            rows += [[*e, -1], [*-e, -1]]
        h = np.array(rows, float)
        norm = np.linalg.norm(h[:, :3], axis=1)
        r = linprog([0, 0, 0, -1], A_ub=np.c_[h[:, :3], norm], b_ub=-h[:, 3], bounds=[(None, None)] * 3 + [(0, None)])
        if r.status != 0 or r.x[3] < 1e-3:
            continue
        hull = ConvexHull(HalfspaceIntersection(h, r.x[:3]).intersections)
        mid = hull.points[hull.vertices].mean(0)
        total, centre = 0.0, np.zeros(3)
        faces = set()
        for simplex, eq in zip(hull.simplices, hull.equations):
            a, b, c = hull.points[simplex]
            volume = abs(np.dot(a - mid, np.cross(b - mid, c - mid))) / 6
            total += volume
            centre += volume * (a + b + c + mid) / 4
            axis = int(np.argmax(np.abs(eq[:3])))
            if abs(abs(eq[axis]) - 1) < 1e-6 and abs(abs(eq[3]) - 1) < 1e-6:
                faces.add((axis, int(np.sign(eq[axis]))))
        out.append((centre / total, len(faces)))
    return out


def orbits(cells):
    done, out = [], []
    for seed, stickers in cells:
        if not stickers or any(np.allclose(seed, q, atol=1e-6) for q in done):
            continue
        seen = [seed]
        for p in seen:
            for c, depth, sign in MOVES:
                if carried(p, c, depth):
                    q = rotation(c, sign) @ p
                    if not any(np.allclose(q, s, atol=1e-6) for s in seen):
                        seen.append(q)
        done += seen
        out.append((seen, stickers))
    return out


def table(points, move):
    c, depth, sign = move
    r = rotation(c, sign)
    out = np.arange(len(points))
    for i, p in enumerate(points):
        if carried(p, c, depth):
            out[i] = next(j for j, q in enumerate(points) if np.allclose(q, r @ p, atol=1e-6))
    return out


def distance_curve(points, checkpoints, pieces=3):
    n = len(points)
    pieces = min(pieces, n)
    tables = [table(points, m) for m in MOVES]
    states = list(itertools.permutations(range(n), pieces))
    index = np.full((n,) * pieces, -1)
    for k, s in enumerate(states):
        index[s] = k
    s = np.array(states)
    images = np.stack([index[tuple(t[s].T)] for t in tables])  # move x state
    diag = np.array([diagonal_of(m[0]) for m in MOVES])
    choices = sum(1 for m in MOVES if diagonal_of(m[0]) != 0)  # moves allowed after any given one
    # the chain remembers the diagonal of the last turn
    p = np.zeros((4, len(states)))
    p[:, index[tuple(range(pieces))]] = 1 / 4
    reachable = np.zeros(len(states), bool)
    reachable[index[tuple(range(pieces))]] = True
    while True:
        grown = reachable.copy()
        grown[images[:, reachable].ravel()] = True
        if grown.sum() == reachable.sum():
            break
        reachable = grown
    uniform = reachable / reachable.sum()
    out = {}
    for turn in range(1, max(checkpoints) + 1):
        total = p.sum(0)
        new = np.zeros_like(p)
        for k in range(len(MOVES)):
            d = diag[k]
            new[d, images[k]] += (total - p[d]) / choices
        p = new
        if turn in checkpoints:
            out[turn] = 0.5 * np.abs(p.sum(0) - uniform).sum()
    return out


if __name__ == "__main__":
    cells = pieces()
    print(len(cells), "cells,", sum(s for _, s in cells), "stickers")
    checkpoints = [20, 40, 60, 80, 100, 120, 160, 240]
    for points, stickers in orbits(cells):
        curve = distance_curve(points, checkpoints)
        print(f"{stickers}-sticker orbit of {len(points):2d}: " + "  ".join(f"{n}: {v:6.2%}" for n, v in curve.items()))
