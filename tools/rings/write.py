"""Cuts the puzzles of puzzles.py and writes src/rounds/puzzles/rings.data.ts: python tools/rings/write.py"""
import math

import numpy as np

from cells import pieces_of
from puzzles import DISCS

OUT = 'src/rounds/puzzles/rings.data.ts'


def turned(p, a):
    c, s = math.cos(a), math.sin(a)
    return c * p[0] - s * p[1], s * p[0] + c * p[1]


def sound(cell):
    """Whether the walls alone tell the piece, looking outwards from its middle: that is how the app draws it."""
    m = cell.middle
    for x, y in cell.line:
        for t in np.linspace(0.02, 0.985, 40):
            p = m + t * (np.array([x, y]) - m)
            for cx, cy, r, side in cell.walls:
                if (r - math.hypot(p[0] - cx, p[1] - cy)) * side > 1e-4:
                    return False
    return True


def same(shape, corners, walls):
    """By how much a known shape is turned to give this one, if it does."""
    if len(shape[1]) != len(corners):
        return None
    for q in corners:
        a = math.atan2(q[1], q[0]) - math.atan2(shape[1][0][1], shape[1][0][0])
        if all(min(math.dist(turned(p, a), c) for c in corners) < 1e-4 for p in shape[1]) and all(
            any(w[3] == v[3] and abs(w[2] - v[2]) < 1e-4 and math.dist(turned(w, a), v[:2]) < 1e-3 for v in walls) for w in shape[0]
        ):
            return a
    return None


num = lambda x, n=6: f'{round(x, n) + 0.0:.{n}f}'.rstrip('0').rstrip('.')
lines = ["/** Written by tools/rings/write.py, which cuts the circles until every turn takes whole pieces to whole pieces. Seen from above: x to the right, y up. */", '',
         'export interface Shape {', '  /** Middle of a circle from the middle of the piece, its radius, and whether the piece lies outside it (1) or inside (-1). */',
         '  readonly walls: readonly (readonly [x: number, y: number, r: number, side: number])[];', '  readonly corners: readonly (readonly [x: number, y: number])[];', '}',
         '/** Shape, middle, degrees it is turned by. */', 'export type Placed = readonly [shape: number, x: number, y: number, degrees: number];',
         'export interface Ring {', '  readonly shapes: readonly Shape[];', '  readonly pieces: readonly Placed[];', '}', '']
out = {}
for name, discs in DISCS.items():
    cells = sorted(pieces_of(discs), key=lambda c: (-round(c.middle[1], 3), round(c.middle[0], 3)))
    shapes, placed = [], []
    for c in cells:
        if not sound(c):
            print(name, 'not told by its walls:', c.middle.round(3), len(c.arcs))
        m = c.middle
        corners = [(p[0] - m[0], p[1] - m[1]) for p in c.corners]
        walls = list({(round(x - m[0], 7), round(y - m[1], 7), round(r, 7), s) for x, y, r, s in c.walls})
        for i, s in enumerate(shapes):
            a = same(s, corners, walls)
            if a is not None:
                placed.append((i, m, a))
                break
        else:
            shapes.append((walls, corners))
            placed.append((len(shapes) - 1, m, 0.0))
    print(name, len(cells), 'pieces of', len(shapes), 'shapes', [sum(p[0] == i for p in placed) for i in range(len(shapes))])
    out[name] = (shapes, placed)
lines.append('export const RINGS = {')
for name, (shapes, placed) in out.items():
    lines.append(f"  '{name}': {{")
    lines.append('    shapes: [')
    for walls, corners in shapes:
        lines.append('      { walls: [' + ', '.join(f'[{num(x)}, {num(y)}, {num(r)}, {s}]' for x, y, r, s in sorted(walls)) + '], corners: [' + ', '.join(f'[{num(x)}, {num(y)}]' for x, y in corners) + '] },')
    lines.append('    ],')
    row = [f'[{i}, {num(m[0])}, {num(m[1])}, {num(math.degrees(a) % 360, 4)}]' for i, m, a in placed]
    lines.append('    pieces: [')
    lines += ['      ' + ', '.join(row[k:k + 6]) + ',' for k in range(0, len(row), 6)]
    lines += ['    ],', '  },']
lines += ['} as const satisfies Readonly<Record<string, Ring>>;', '']
open(OUT, 'w', encoding='utf-8', newline='\n').write('\n'.join(lines))
