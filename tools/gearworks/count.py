"""How many positions the gear puzzles have, by enumeration or by the order of the group of their moves."""
import sys, itertools, numpy as np
def timur():
    from sympy.combinatorics import Permutation, PermutationGroup
    E = [e for e in itertools.product((-1, 0, 1), repeat=3) if sum(map(abs, e)) == 2]; C = list(itertools.product((-1, 1), repeat=3)); gens = []
    for i, c in enumerate(C):
        v = np.array(c) / 3 ** .5; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); R = np.eye(3) - np.sin(2 * np.pi / 3) * K + 1.5 * K @ K; p = list(range(96 + 72))
        for j, e in enumerate(E):
            if np.dot(e, c) == 2:
                q = E.index(tuple(int(a) for a in np.rint(R @ np.array(e))))
                # A tooth mark on the edge gear: 0 to 7 counterclockwise from the first face of the slot, in the order of E.
                for k in range(8): p[8 * j + k] = 8 * q + (k + mark(e, E[q], R) + 1) % 8
        for k in range(9): p[96 + 9 * i + k] = 96 + 9 * i + (k + 1) % 9
        gens.append(Permutation(p))
    return PermutationGroup(gens).order()
def first(e):
    n = [np.eye(3)[i] * e[i] for i in range(3) if e[i]]; return n[0]
def mark(e, q, R):
    """0 if the carrier's turn brings the first face of the edge to the first face of its new place, 4 if to the second."""
    return 0 if np.allclose(R @ first(e), first(q)) else 4
if __name__ == '__main__':
    n = timur(); print('timur', n, n / (239500800 * 8 ** 12 * 9 ** 8))
