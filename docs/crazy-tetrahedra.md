# Crazy tetrahedra and Calvin's Crazy Pyraminx

Eleven puzzles from TheCubicle: tetrahedra with circles cut into their faces. Ten turn by faces and run on the engine of [`src/assorted`](assorted.md) (family
[`crazytetra.ts`](../src/assorted/families/crazytetra.ts)). The eleventh turns by corners and stands with the [Pyraminx family](pyraminxes.md) in `src/tetra`.

| Puzzle | `?puzzle=` | Circles of the faces F, R, L, D | Pieces |
|---|---|---|---|
| [mf8 Crazy Tetrahedron Plus](https://www.thecubicle.com/products/mf8-crazy-tetrahedron-plus-mars) - Mercury | `mf8-crazy-tetrahedron-plus-mercury` | 0 0 0 1 | 38 |
| Venus | `mf8-crazy-tetrahedron-plus-venus` | 2 2 1 0 | 26 |
| Earth | `mf8-crazy-tetrahedron-plus-earth` | 0 2 2 2 | 20 |
| Mars | `mf8-crazy-tetrahedron-plus-mars` | 0 0 1 1 | 38 |
| Jupiter | `mf8-crazy-tetrahedron-plus-jupiter` | 0 1 1 1 | 38 |
| Saturn | `mf8-crazy-tetrahedron-plus-saturn` | 2 1 1 0 | 32 |
| Uranus | `mf8-crazy-tetrahedron-plus-uranus` | 0 0 0 2 | 32 |
| Neptune | `mf8-crazy-tetrahedron-plus-neptune` | 0 0 2 2 | 26 |
| [Calvin's Full-Function Crazy Tetrahedron](https://www.thecubicle.com/products/calvins-full-function-crazy-tetrahedron-center-locking) | `calvins-full-function-crazy-tetrahedron` | 0 0 0 0 | 26 |
| [AJ Double Crazy Pyramid](https://www.thecubicle.com/products/aj-double-crazy-pyramid) | `aj-double-crazy-pyramid` | two each: F, R both turn along, L inner stays, D both stay | 62 |
| [Calvin's Crazy Pyraminx](https://www.thecubicle.com/products/calvins-crazy-pyraminx) | `calvins-crazy-pyraminx` | six petals each, turn alone too | 34 |

0 = the circle is held by the core and stays when its face turns, 1 = it turns along, 2 = there is no circle: the pieces on both sides of it are one.

## How they turn

- **Every turn is 120°,** and every turn ends in shape. None of them jumbles or shifts its shape, so there are no stops in between and no shape-shifting algorithms.
- **Which planet is which** comes from mf8's own table, on the third picture of [HKNow's listing](https://www.hknowstore.com/locale/en-US/product/Crazy-Tetrahedron-Plus-in-4-Solid-Colors---Earth-NS-CB682). mf8 gives it for white, yellow, blue and orange, here F, R, L and D.
  The units TheCubicle photographed as Venus and Uranus have the same circles on other colours; it is the same puzzle.
- **Locked faces.** On Venus, Earth, Saturn, Uranus and Neptune some pieces are whole across a circle (2) and some circles stay (0). As soon as a whole piece lies across a circle that stays, that
  face cannot turn, as on the real puzzle. The status line says how many faces can turn. In a long random walk the white face of the Earth is free 0.3% of the time, that of Venus' orange one 1%.
- **Calvin's Crazy Pyraminx:** a corner (`U L R B`) takes three petals of each circle beside it along; the circles (`Uo Lo Ro Bo`) turn alone.

## Scrambles

Every turn of a scramble is a real one, listed and played from solved; undo takes all of it back.

Random turns are enough here. That was measured, not assumed: a random walk of 12,000 turns was compared with 300 scrambles of 40 turns (`mixing.gen.ts`). *Places reached* counts every piece, place and
direction the walk ever saw; *spread* is how far the scrambles' share of places is from the walk's (0 = the same), beside what two halves of the walk differ by from chance alone.

| Puzzle | Pieces at home (walk) | Neighbours together (walk) | Places reached | Spread (chance) |
|---|---|---|---|---|
| Mercury | 0.243 (0.240) | 0.092 (0.095) | all 360 | 0.078 (0.094) |
| Venus | 0.223 (0.178) | 0.143 (0.126) | all 274 | 0.223 (0.090) |
| Earth | 0.190 (0.179) | 0.111 (0.210) | all 202 | 0.080 (0.091) |
| Mars | 0.214 (0.211) | 0.086 (0.084) | all 416 | 0.091 (0.103) |
| Jupiter | 0.219 (0.213) | 0.100 (0.084) | all 418 | 0.087 (0.099) |
| Saturn | 0.168 (0.161) | 0.106 (0.105) | all 346 | 0.136 (0.095) |
| Uranus | 0.305 (0.264) | 0.197 (0.165) | all 270 | 0.134 (0.070) |
| Neptune | 0.341 (0.279) | 0.201 (0.158) | 231 of 233 | 0.207 (0.081) |
| Calvin's | 0.398 (0.392) | 0.159 (0.158) | all 160 | 0.059 (0.066) |
| AJ | 0.164 (0.163) | 0.102 (0.085) | all 704 | 0.089 (0.102) |

- **Where nothing locks** (Mercury, Mars, Jupiter, Calvin's, AJ) 40 random turns mix as well as thousands: the spread is what chance gives. Commutators would add nothing.
- **Where faces lock** (Venus, Earth, Saturn, Uranus, Neptune) plain random turns would hardly ever turn the locked face. So the scramble gives every kind of face its turn: if it is locked, a short search
  finds the turns that free it. Earth's white face turns about once a scramble, Neptune's white and yellow over three times each. This leans towards positions in which those faces are free, which is
  the larger spread in the table.
- **At home** counts pieces that never leave their place: the middles, and on Calvin's all that is held by the core.
- **Calvin's Crazy Pyraminx** gets random turns of its eight parts, as the Petal Pyraminx.
- **Clashes:** 2,500 to 4,200 points spread over each body were followed through three scrambles (`tools/assorted/clash.gen.ts`). No turn carried any point through another piece.

## Geometry

Lengths are in units of the distance from the centre to the middle of a face. All are in `CRAZY_TETRA` in `crazytetra.ts`.

| | Radius of a face | Cut under a layer, at distance r from the axis | Circles | Fitted by |
|---|---|---|---|---|
| mf8 | 6.29 | 0.326 - 0.361 r + 0.0616 r² | 1.023 | `fit.py`, `hand.py`, `corners.py`, 16 photos |
| AJ | 2.77 | 0.451 - 0.4835 r | 0.731, 0.935 | `fit.py`, 4 photos |
| Calvin's | 13.7 | 0.127, flat | through the corners of the middle triangle | `points.py`, 3 photos |
| Crazy Pyraminx | flat | the Petal's arcs | 1.28 | `pyraminx.py`, 3 photos |

- **The cuts are bent.** With flat cuts no photo of mf8's or AJ's could be matched: the grooves bow outwards on the faces.
- **How round the faces are.** The grooves alone say little about it, and a first fit had mf8's corners 7% short. `corners.py` fits grooves and corners together: corners within 1 to 3 pixels of 700, and the
  model's lines within 1.2 to 1.9 pixels on 13 of the 16 photos, 2.4 to 3 on Earth's, Saturn's and Neptune's angled ones.
- **Calvin's** has its edges and corners worn off in bare plastic (`bevel` 0.06, `tips` 2.33), which gives the broad black bands of the real one.
- **The Crazy Pyraminx is the YJ Petal Pyraminx's mould** in black with stickers. Its flat face, straightened from three photos, gives a circle of 1.28 and arcs ending 0.222 along the side; the
  Petal has 1.28 and 0.226.

## Layover

The app's final meshes over the photos; only the camera moves. "Moved" is the same puzzle with every cut 0.06 off (Pyraminx: 10%). On the stickered ones Dice compares the stickers. mf8's plastic itself is
coloured, so there Dice compares whole faces and cannot see the cuts: for them **lines** tells, the share of grooves and edges that have one in the other picture within 3 of 700 pixels.
Sheets: `fit-out/<puzzle>/layover.png` (not in git).

<!-- layovers -->
| Puzzle | Outline | Dice | Moved | Lines | Lines, moved |
|---|---|---|---|---|---|
| Mercury * | 0.985, 0.907 | 0.984, 0.879 | 0.983, 0.878 | 0.662, 0.554 | 0.302, 0.266 |
| Venus * | 0.982, 0.924 | 0.983, 0.913 | 0.971, 0.913 | 0.649, 0.290 | 0.351, 0.221 |
| Earth * | 0.958, 0.943 | 0.956, 0.932 | 0.956, 0.927 | 0.602, 0.395 | 0.300, 0.278 |
| Mars * | 0.952, 0.946 | 0.951, 0.943 | 0.883, 0.943 | 0.594, 0.497 | 0.258, 0.285 |
| Jupiter * | 0.883, 0.936 | 0.883, 0.939 | 0.892, 0.938 | 0.579, 0.520 | 0.256, 0.261 |
| Saturn * | 0.951, 0.938 | 0.948, 0.916 | 0.976, 0.916 | 0.647, 0.379 | 0.366, 0.263 |
| Uranus * | 0.973, 0.948 | 0.974, 0.916 | 0.973, 0.925 | 0.600, 0.192 | 0.270, 0.212 |
| Neptune * | 0.984, 0.919 | 0.982, 0.879 | 0.982, 0.873 | 0.621, 0.451 | 0.299, 0.270 |
| Calvin's Full-Function | 0.951, 0.988, 0.987 | 0.886, 0.860, 0.855 | 0.734, 0.775, 0.744 | 0.340, 0.552, 0.387 | 0.175, 0.314, 0.319 |
| AJ Double | 0.974, 0.987, 0.994, 0.991 | 0.955, 0.883, 0.902, 0.880 | 0.709, 0.772, 0.704, 0.745 | 0.682, 0.459, 0.435, 0.398 | 0.147, 0.181, 0.174, 0.162 |
| Calvin's Crazy Pyraminx | 0.986, 0.979, 0.987 | 0.913, 0.842, 0.892 | 0.793, 0.781, 0.803 | | |
<!-- end -->

Every puzzle has at least two photos at 0.85 or more. \* marks coloured plastic, where Dice cannot tell the model from the moved one and the lines do. Two things to know about the lines: seen straight on, the model's
score 0.58 to 0.66 and the moved ones 0.26 to 0.37. On TheCubicle's angled photos they score less, because bright white plastic hides the grooves; on that of Uranus they decide nothing (0.192 and 0.212).

## What is a guess

- **Calvin's fourth face** (D, green): no photo shows it.
- **AJ's colours.** The puzzle is sold with loose stickers, so units differ. HKNow gives the setting: two faces free, one with the inner circle held, one with both. Mid-turn photos of cubein.cn show which
  colour is which; the placement is that of TheCubicle's photos.
- **Year of the Crazy Pyraminx** (2024), from the dates of the shop listings.
- **Insides** are plain walls without a mechanism.

## Sources

Product pages of TheCubicle (links above); HKNow's pages of [mf8's](https://www.hknowstore.com/locale/en-US/product/Crazy-Tetrahedron-Plus-in-4-Solid-Colors---Earth-NS-CB682), [Calvin's](https://www.hknowstore.com/locale/en-US/product/Full-Function-Crazy-Tetrahedron-Center-Locking-Black-Body-NS-CB5210), [AJ's](https://www.hknowstore.com/locale/en-US/product/AJ-Double-Crazy-Pyraminx-Pink-Body-limited-edition-NS-CB5926)
and the [Crazy Pyraminx](https://www.hknowstore.com/locale/en-US/product/Crazy-Pyraminx-Black-Body-NS-CB5820); the TwistyPuzzles.com museum, one photo of each planet. mf8's was designed by
Daqing Bao, 2011: 100 mm edge, 200 g, stickerless. Calvin's: 90 mm, 110 g. AJ's: 88 mm. The Crazy Pyraminx: 98 mm, 84 g.

## Not done

There is no solver ladder for these puzzles, so the "Solver rungs" link is hidden on their pages.

## Tools

In `tools/crazytetra`; the `.gen.ts` run with `npx vitest run --config tools/crazytetra/vitest.config.ts <file>`: `pieces.gen.ts` (pieces, free faces), `mixing.gen.ts`, `mesh.gen.ts` then `layover.py`,
`view.py` (pictures of the meshes). The photos are not in git; `photos.json` names them.
