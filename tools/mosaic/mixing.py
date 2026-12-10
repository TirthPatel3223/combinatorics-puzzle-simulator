"""How many random turns scramble the Mosaic Cube, and how many positions there are.

Total variation distance from uniform of three pieces of one orbit (every ordered placement of the
three), and of the eight corner twists, after n turns of the app's scramble. Also the order of the
whole group, from the same move tables, by Schreier-Sims.
"""
import itertools
from math import factorial

import numpy as np

CORNERS = [np.array([1 if n[2] == "R" else -1, 1 if n[0] == "U" else -1, 1 if n[1] == "F" else -1])
           for n in "UFR UFL UBL UBR DFR DFL DBL DBR".split()]


def rotation(c, sign):
    """The 120 degree rotation about the diagonal through corner c (a signed permutation)."""
    axis = c / np.sqrt(3)
    a = sign * 2 * np.pi / 3
    k = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
    return np.rint(np.eye(3) + np.sin(a) * k + (1 - np.cos(a)) * k @ k).astype(int)


def inside(p, c, radius):
    return np.linalg.norm(p - c) < radius


def orbit(seed):
    """Every place a representative point can reach."""
    seen = [np.array(seed, float)]
    for p in seen:
        for c in CORNERS:
            for radius in (1.0, np.sqrt(2)):
                if inside(p, c, radius):
                    q = rotation(c, 1) @ p
                    if not any(np.allclose(q, s) for s in seen):
                        seen.append(q)
    return seen


PETALS_A = orbit((-0.2, 0.88, 0.88))
PETALS_B = orbit((0.2, 0.88, 0.88))
EDGES = orbit((0, 0.75, 0.75))
print("orbit sizes: petals", len(PETALS_A), len(PETALS_B), "edge diamonds", len(EDGES))


def table(points, corner, radius, sign):
    c = CORNERS[corner]
    r = rotation(c, sign)
    out = np.arange(len(points))
    for i, p in enumerate(points):
        if inside(p, c, radius):
            out[i] = next(j for j, q in enumerate(points) if np.allclose(q, r @ p))
    return out


MOVES = [(c, radius, sign) for c in range(8) for radius in (1.0, np.sqrt(2)) for sign in (1, -1)]


def distance_curve(points, checkpoints, pieces=3):
    tables = {m: table(points, *m) for m in MOVES}
    n = len(points)
    states = list(itertools.permutations(range(n), pieces))
    index = np.full((n,) * pieces, -1)
    for k, s in enumerate(states):
        index[s] = k
    s = np.array(states)
    images = np.stack([index[tuple(tables[m][s].T)] for m in MOVES])  # move x state
    corner = np.array([m[0] for m in MOVES])
    # the chain remembers the last corner, which the scramble never repeats
    p = np.zeros((8, len(states)))
    start = index[tuple(range(pieces))]
    for c in range(8):
        p[c, start] = 1 / 8
    out = {}
    for turn in range(1, max(checkpoints) + 1):
        total = p.sum(0)
        new = np.zeros_like(p)
        for k, m in enumerate(MOVES):
            c = corner[k]
            new[c, images[k]] += (total - p[c]) / (7 * 4)
        p = new
        if turn in checkpoints:
            out[turn] = 0.5 * np.abs(p.sum(0) - 1 / len(states)).sum()
    return out


def group_order():
    """Order of the group on petal places, diamond places and corner stickers together."""
    from sympy.combinatorics import Permutation, PermutationGroup

    stickers = [(i, k) for i in range(8) for k in range(3)]
    gens = []
    for corner, radius, sign in MOVES:
        if sign < 0:
            continue
        image = []
        offset = 0
        for points in (PETALS_A, PETALS_B, EDGES):
            image += [offset + int(j) for j in table(points, corner, radius, sign)]
            offset += len(points)
        r = rotation(CORNERS[corner], sign)
        for i, k in stickers:
            if i != corner:
                image.append(offset + 3 * i + k)
                continue
            normal = np.zeros(3, int)
            normal[k] = CORNERS[i][k]
            moved = r @ normal
            image.append(offset + 3 * i + int(np.flatnonzero(moved)[0]))
        gens.append(Permutation(image))
    return PermutationGroup(gens).order()


if __name__ == "__main__":
    checkpoints = [20, 50, 100, 150, 200]
    for name, points in (("petals", PETALS_A), ("edge diamonds", EDGES)):
        curve = distance_curve(points, checkpoints)
        print(f"3 {name}: " + "  ".join(f"{n}: {v:.2%}" for n, v in curve.items()))
    order = group_order()
    expected = 3**8 * (factorial(12) // 2) ** 3
    print(f"group order {order:.4e}; 3^8 (12!/2)^3 = {expected:.4e}; equal: {order == expected}")
