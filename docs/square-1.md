# Square-1

`?puzzle=square-1`, code in `src/square1/`.

## What the puzzle is

A cube in three layers. The top and bottom are cut like a pie into 8 corners of 60° and 8 edges of
30°. The middle layer is two halves. Two moves exist: turn the top or bottom layer, and flip the
half right of the slice by 180° (the "slash"), which is only possible when no corner lies across the
slice. Flipping a half trades pieces between the top and bottom, so the layers can stop being square
and the cube changes shape.

## Geometry

Looking down, with angles counter-clockwise from the right:

- Piece boundaries are 15° either side of each face's middle: 15°, 75°, 105°, …
- The slice is the vertical plane along the 75°/255° boundary, front-left to back-right. It cuts the
  front face of the middle into 0.366 (left) and 0.634 (right) of the edge, the same on the back.
- A slash is a half turn about the horizontal axis 15° from the left-right axis. That axis is not a
  symmetry of the cube. So from solved a bare `/` leaves cube shape, while `(1,0)/` keeps both layers
  square, and the middle bulges after an odd number of slashes.
- Size 57 mm. The middle layer is thinner than the other two: 15.9 mm (half height 0.28 of the half
  edge), measured on the rectified photo. Top and bottom are equal, as the slash trades them.
- Black border round a sticker 1.1 mm from the plastic's edge, corner radius 1.2 mm.

## Position and notation

Each layer is a ring of twelve 30° slots, starting at the slice and running clockwise as seen from
that layer's own face. A turn adds to the slot number; a slash swaps slots 0–5 of the two rings and
toggles the middle. Where a piece sits fixes which way round it is, so nothing else is stored.

Notation is WCA 12c: `(x,y)` turns the top x and the bottom y steps of 30°, each clockwise seen from
its own face, with x and y from -5 to 6, and `/` slices. The starting hold is yellow up, red in front,
short middle sticker front-left. Colours: U yellow, D white, F red, B orange, R green, L blue.

Three independent sources agree with this layout and direction convention: the official WCA scrambler
(TNoodle), cubing.js, and Jaap's page. `tests/square1/fixtures/cubingjs.json` holds 40 positions
computed by cubing.js that the engine must reproduce.

## Scrambles

Random state, as WCA regulation 4b3 requires: a position is drawn uniformly from every position
whose slice is free (3678 layer shapes × 8! × 8! × 2), solved, and the solution is played backwards
from solved. Every listed move is played on screen.

`solver.ts` is a two-phase solver. Phase 1 brings both layers to squares using an exact table over
the 3678 shapes and a parity bit. Phase 2 searches "turn, then slash" with the layers kept square,
pruned by a table for the corners and one for the edges. The tables take about 0.25 s to build, then
a scramble has about 12 slashes. Over 3000 scrambles every one was solved, in 24 ms typically, under
0.7 s for 99 in 100 and 1.1 s at worst. It runs in a web worker.

The 11-move minimum (4b3d) is checked against this solver's length, which is not always the shortest
possible. Positions that near to solved are far rarer than one in a thousand.

## Layover against photos

Photos of one real black stickered Square-1, from Wikimedia Commons (not committed):

| File in `dev-assets/square1/` | Source |
|---|---|
| `solved.jpg` | <https://commons.wikimedia.org/wiki/File:Square-1_solved.jpg> |
| `half-slice.jpg` | <https://commons.wikimedia.org/wiki/File:Square-1_half-turn.jpg> |
| `scrambled.jpg` | <https://commons.wikimedia.org/wiki/File:Square-1_scrambled.jpg> |

```
python -I tools/square1/fit.py                      # cameras, rectified faces, sticker masks
npx vitest run -c tools/square1/vitest.config.ts    # the app's meshes through those cameras
python -I tools/square1/layover.py                  # fit-out/square1/layover-*.png
```

| Comparison | Sticker Dice |
|---|---|
| Solved faces, rectified, against face-on renders (front, right, top) | 0.94, 0.92, 0.95 |
| Solved, 3/4 view | 0.90 |
| A slice caught half way | 0.88 |
| A scrambled, shape-shifted position | 0.87 |

The solved cube in the photo is held the other way up from ours, which the render allows for.

**The slice axis.** On the half-way photo the camera is fitted to the still half, then the angle of
the moving half and its unseen pieces are searched for. With the axis at 15° the stickers overlap
0.77 (intersection over union), with the half turned 272°, that is, half way through a slice. With
the axis at -15°, 0°, 30° or 45° the best is 0.70, found by hardly turning the half at all.

## Other sources

- Jaap's puzzle page: <https://www.jaapsch.net/puzzles/square1.htm>
- WCA regulations 4b3, 4d3, 12c: <https://www.worldcubeassociation.org/regulations/>
- TNoodle's `SquareOnePuzzle.java`: <https://github.com/thewca/tnoodle-lib> (read for conventions only)
- cubing.js: <https://github.com/cubing/cubing.js>
- Cubyr, "Square-1 Notation Tutorial (WCA)": <https://www.youtube.com/watch?v=X6_znemj0sI> (the hold
  and the notation in a real hand)
