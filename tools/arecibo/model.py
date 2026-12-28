"""The five printed puzzles as circles, stops and the turns that cut them. Radii of a circle; y up."""
import sys
from math import sqrt

from arcs import area, cut_all, discs, lies, turned

D = 0.82
S = D * sqrt(3)
Q = 0.58 * sqrt(2)
RING = [complex(-D / 2, S / 2), complex(D / 2, S / 2), complex(-D, 0), complex(D, 0), complex(-D / 2, -S / 2), complex(D / 2, -S / 2)]
PUZZLES = {
    # name: circles that cut, degrees and turns of each that cut, circles that only turn
    'arecibo': ([complex(-D / 2, 0), complex(D / 2, 0)], [(i % 2, 120) for i in range(16)], []),
    'arecibo-plus': ([complex(-S / 2, -D / 4), complex(S / 2, -D / 4), complex(0, 0.25 * D), complex(0, 1.25 * D)], None, []),
    'rainbow-arecibo': (RING, [(i, 120) for i in range(6) for _ in range(3)], [0j]),
    'rainbow-arecibo-plus': ([*RING, 0j], [(i, 60) for i in range(7) for _ in range(5)], []),
    'pyramium': ([complex(-2 * Q, 0), complex(-Q, Q), 0j, complex(Q, Q), complex(2 * Q, 0), complex(0, 2 * Q)], [(i, 90) for i in (0, 4, 2, 1, 3, 5) for _ in range(4)], []),
}
A, B, C = [(0, 120)], [(1, 120)], [(3, 120)]
PUZZLES['arecibo-plus'] = (PUZZLES['arecibo-plus'][0], [*A * 3, *B * 3, *C * 3, *(A + B * 3 + C * 3) * 2, *(B + A * 3 + C * 3) * 2, *(C + B * 3 + A * 3) * 2], [])


def build(name):
    circles, turns, extra = PUZZLES[name]
    pieces = discs(circles)
    for i, degrees in turns:
        pieces = turned(pieces, circles[i], degrees)
        pieces = cut_all(pieces, [c for j, c in enumerate(circles) if j != i])
    return circles, extra, pieces


def blocked(pieces, c):
    return sum(lies(l, c) == 0 for l in pieces)


if __name__ == '__main__':
    for name in sys.argv[1:] or PUZZLES:
        circles, extra, pieces = build(name)
        a = sorted(area(l) for l in pieces)
        print(name, len(pieces), 'smallest', [round(x, 5) for x in a[:3]], 'sum', round(sum(a), 4), 'across', [blocked(pieces, c) for c in [*circles, *extra]])
        for i, c in enumerate(circles):
            for k in (60, 90, 120, 180):
                after = turned(pieces, c, k)
                print('  ', i, k, [blocked(after, d) for d in [*circles, *extra]])
