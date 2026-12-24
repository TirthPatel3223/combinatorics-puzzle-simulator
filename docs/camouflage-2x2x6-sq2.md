# Ji Camouflage 2×2×6 SQ2

`?puzzle=ji-2x2x6-sq2`, code in `src/camosq2/`, photo layover in `tools/camosq2/`.

## What the puzzle is

A 2×2×2 whose corners were built out along the long axis. From the middle outwards every corner
carries a quarter of a wedge layer, a quarter of a plain layer (one brick) and a quarter of another wedge layer. Both wedge layers are cut as on a Square-2, into sixteen wedges of 22.5° each.

| Layer (from the top) | Height | Pieces |
| --- | --- | --- |
| U outer ring | 1.0 to 1.5 | 16 wedges |
| bricks | 0.5 to 1.0 | 4, one with each corner of the 2×2×2 |
| U inner ring | 0 to 0.5 | 16 wedges |
| D inner ring, bricks, D outer ring | the same below | 16 + 4 + 16 |

So there are 8 corners and 64 wedges. "Camouflage" because the solved puzzle looks like a harmless 2×2×6.

## Moves

- **Halves**, `U D R L F B` with `'` and `2`: half of the puzzle turns by 90° or 180°, as on a 2×2×2. It is always possible, because
  every corner keeps its bricks and wedges inside its own quarter. A quarter turn of a side changes the shape.
- **Rings**, `Uo Ui Di Do` and a number of steps from 1 to 8, with `'` for the other way: a ring of sixteen wedges turns by steps of
  22.5°. It can only turn while the four corners on that side all point outwards. Otherwise some of its wedges are in another
  direction and it is not a ring.
- Rings do not have to stop where the corners meet: the cuts of the wedges lie on the planes of the 2×2×2 at every step.

These come from the description on TheCubicle's page (a 2×2×2 with two Square-2s) and from the five pictures on cubein.cn, which show
a ring half way round, an end from above and two shape-shifted positions.

## Geometry

Unit: one cubie of the 2×2 end, so the end is [-1, 1]².

- **Heights.** A camera was fitted to the shop photo of the solved puzzle with the three heights left free. It gives 0.515, 0.998 and
  1.527 (each ± 0.014, 2.6 pixels rms). The model uses 0.5, 1 and 1.5: six equal layers, each a quarter as high as the puzzle is wide.
- **Wedge cuts.** Planes through the long axis every 22.5°, starting at the planes of the 2×2×2. They cut the edge of the end at
  tan 22.5° = 0.414, which is where the sticker borders of the photo are.
- **Stickers.** One margin of 0.058 on every side of every cell, corner radius 0.022.
- **Colours.** White up, orange in front, green on the right, as on TheCubicle's photo; yellow, red and blue opposite.

Everything is in `src/camosq2/config.ts`.

## Photo layover

`python tools/camosq2/layover.py`: a camera is fitted, the app's own meshes are drawn through it and the sticker areas of each colour
are compared. The control has layers of the wrong height. Sheets: `fit-out/super-cuboids/sq2-*-layover.png`.

| Photo | Dice (control) | By colour |
| --- | --- | --- |
| cubein.cn, solved | 0.880 (0.784) | white 0.777, orange 0.914, blue 0.905 |
| cubein.cn, from the yellow end | 0.863 (0.764) | yellow 0.896, red 0.918, green 0.906 |
| TheCubicle | 0.894 (0.760) | white 0.469, orange 0.934, green 0.928 |

The white end is seen at a flat angle on both photos that show it, and glare splits its stickers. It is the one colour below 0.85.

## Scramble

Every move is listed and played from the solved puzzle, about 206 of them in some 19 seconds.

1. **Wedges.** In each of 32 rounds all four rings turn by random amounts, two disjoint ones at a time, and a side turns by 180°, which
   hands half of either end to the other. A side cuts a ring in only two places, which is why it takes so many rounds: after 10, a
   wedge ring still had 5.1 pairs of old neighbours. A random deal leaves about 1.2, the 32 rounds 1.4.
2. **Corners.** After every sixth round comes an algorithm that moves three to six corners and leaves both ends whole, such as
   `U B2 U' F2 U B2 U' F2`.
3. **The jumble.** A guided walk of 16 to 28 turns (`src/puzzle/jumble.ts`) breaks the puzzle into ever smaller chunks. The largest
   part that is still in line is 13 % of the pieces, against 18 % after the 14 random quarter turns that used to end the scramble, and
   the corners point three ways, three, three and two of them.

## Guesses

- The hole along the axis is drawn with a radius of 0.1. No photo shows it well.
- The stems that hold the wedges are not modelled. Between turned rings the model shows plain black faces.
- The maker's rings may click at 22.5° or run freely; the app always stops on a step.
