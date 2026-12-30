"""Writes src/rounds/puzzles/arecibo.data.ts: the shapes, places and colours of the six puzzles with crossing circles.

    python tools/arecibo/write.py [fit-out/arecibo/colours.json]

With the colours read off the photos (colours.py) it also says where the rule for a puzzle's colours and its photo differ."""
import cmath
import json
import math
import sys
from pathlib import Path

import algol
from arcs import area, lies, middle, points
from model import build
from shapes import form, sort

HERE = Path(__file__).resolve().parents[2]
NAMES = {  # the model's circles in the order of their names, clockwise from the top or row by row
    'arecibo': [0, 1], 'arecibo-plus': [3, 1, 0, 2], 'rainbow-arecibo': [1, 3, 5, 4, 2, 0],
    'rainbow-arecibo-plus': [1, 3, 5, 4, 2, 0, 6], 'pyramium': [5, 1, 3, 0, 2, 4],
}
TURN = {'rainbow-arecibo': 30, 'rainbow-arecibo-plus': 30}
PHOTO = {'arecibo': 'arecibo-1', 'arecibo-plus': 'arecibo-plus-1', 'rainbow-arecibo': 'rainbow-1', 'rainbow-arecibo-plus': 'rainbow-plus-1', 'pyramium': 'pyramium-1'}


def swirl(on, step):
    """Of the six petals the one that lies over its neighbour, all the way round; 6 in the very middle."""
    six = [k for k in on if k < 6]
    if len(six) == 6:
        return 6
    return next(k for k in six if (k + step) % 6 not in six)


def colour(name, on):
    if name == 'arecibo':
        return {(0,): 0, (0, 1): 1, (1,): 2}[on]
    if name == 'arecibo-plus':
        # Green above, red on the right, blue on the left; light blue, magenta and orange between two, white where all three meet.
        return {(0,): 0, (1,): 1, (2,): 2, (0, 2): 3, (0, 1): 4, (1, 2): 5, (0, 1, 2): 6}[tuple(k for k in on if k < 3)]
    if name == 'rainbow-arecibo':
        return swirl(on, -1)
    if name == 'rainbow-arecibo-plus':
        return swirl(on, 1)
    # Pyramium: blue and light blue lie over the rest, pink over its neighbours; the flower where two crossings meet is orange.
    if {1, 2} <= set(on) or {0, 4} <= set(on):
        return 6
    return next(k for k in (1, 2, 0, 4, 3, 5) if k in on)


def rayed(shape):
    """Area of a shape as the app draws it: by rays from its middle to the nearest of its circles."""
    _, arcs = shape
    n, total = 4000, 0.0
    for i in range(n):
        u = cmath.exp(2j * math.pi * i / n)
        lo, hi = 0.0, 2.0
        far = 2.0
        t = 0.0
        while t < 2 and all((abs(t * u - c) - 1) * way < 0 for _, c, way in arcs):
            t += 0.004
        lo, hi = max(0, t - 0.004), t
        for _ in range(24):
            mid = (lo + hi) / 2
            if all((abs(mid * u - c) - 1) * way < 0 for _, c, way in arcs):
                lo = mid
            else:
                hi = mid
        far = lo
        total += far * far * math.pi / n
    return total


def num(x):
    s = f'{x:.8f}'.rstrip('0').rstrip('.')
    return '0' if s == '-0' else s


def main():
    seen = json.loads(Path(sys.argv[1]).read_text()) if len(sys.argv) > 1 else {}
    out = ['/** Written by tools/arecibo/write.py; docs/rounds.md tells where it comes from. Seen from above: x to the right, y up; circles of radius 1. */',
           "import type { Outline } from './petals.data';", '',
           '/** Kind, middle, how far it is turned (degrees), colour. */', 'export type Lying = readonly [kind: number, x: number, y: number, turn: number, color: number];', '',
           'export interface Crossing {', '  readonly circles: readonly (readonly [x: number, y: number])[];', '  readonly shapes: readonly Outline[];', '  readonly pieces: readonly Lying[];', '}', '']
    for name in [*NAMES, 'algol']:
        if name == 'algol':
            loops = [([algol.Arc(a.c.conjugate(), a.r, a.way, l[(i + 1) % len(l)].p.conjugate()) for i, a in enumerate(l)][::-1], c) for _, l, c in algol.layout()]
            circles, colours = [algol.LEFT, algol.RIGHT], [c for _, c in loops]
            loops = [l for l, _ in loops]
        else:
            all_, _, loops = build(name)
            w = cmath.exp(1j * math.radians(TURN.get(name, 0)))
            circles = [all_[k] for k in NAMES[name]]
            mids = [middle(l) for l in loops]
            colours = [colour(name, tuple(k for k, c in enumerate(circles) if abs(m - c) < 1)) for m in mids]
            if name in PHOTO and PHOTO[name] in seen:
                votes = seen[PHOTO[name]]['of']
                pairs = {}
                for a, b in zip(colours, votes):
                    pairs.setdefault(a, {}).setdefault(b, 0)
                    pairs[a][b] += 1
                print(name, 'rule against photo', pairs)
        shapes, put = sort(loops)
        # A leaf reaches a trim of its own circle and one of the other: each wall once.
        lines = []
        for s, f in enumerate(shapes):
            walls = []
            for _, c, way in f:
                if not any(abs(c - d) < 1e-6 and way == v for d, v in walls):
                    walls.append((c, way))
            true = area(next(l for l, p in zip(loops, put) if p[0] == s))
            drawn = rayed((0, f))
            print(f'  {name} shape {s} x{sum(p[0] == s for p in put)}: area {true:.5f}, by rays {drawn:.5f}')
            assert abs(true - drawn) < 1e-3 * max(1, true / 0.1), name
            lines.append('    { walls: [' + ', '.join(f'[{num(c.real)}, {num(c.imag)}, {-way}]' for c, way in walls) + '], corners: [' + ', '.join(f'[{num(p.real)}, {num(p.imag)}]' for p, _, _ in f) + '] },')
        if name in TURN:
            circles = [c * w for c in circles]
            put = [(k, m * w, (t + TURN[name]) % 360) for k, m, t in put]
        rows = [f'[{k}, {num(m.real)}, {num(m.imag)}, {num(round(t, 7) % 360)}, {c}]' for (k, m, t), c in zip(put, colours)]
        const = name.upper().replace('-', '_')
        out += [f'export const {const}: Crossing = {{', '  circles: [' + ', '.join(f'[{num(c.real)}, {num(c.imag)}]' for c in circles) + '],', '  shapes: [', *lines, '  ],', '  pieces: [']
        out += ['    ' + ', '.join(rows[i:i + 4]) + ',' for i in range(0, len(rows), 4)] + ['  ],', '};', '']
        print(name, len(loops), 'colours', {c: colours.count(c) for c in sorted(set(colours))})
    (HERE / 'src/rounds/puzzles/arecibo.data.ts').write_text('\n'.join(out).rstrip() + '\n', encoding='utf-8', newline='\n')


main()
