# WitEden Octahedral Mixups

Seven puzzles, all with the mechanism of a WitEden Mixup Cube inside another shell. They live in `src/mixup/` beside the cubes (`?puzzle=mixup&mixup=<id>`), family "Octahedral Mixup".

| puzzle | id | shell | mechanism | pieces | stickers | border, mm | sources |
|---|---|---|---|---|---|---|---|
| I | `octahedral-mixup-1` | flat | 3x3 Mixup | 26 | 56 | 2.5 | [shop](https://www.thecubicle.com/products/witeden-octahedral-mixup-i), [museum](https://www.twistypuzzles.com/app/museum/museum_showitem.php?pkey=6569) |
| I Plus | `octahedral-mixup-1-plus` | flat | 3x3 Mixup Plus | 50 | 88 | 1.8 | [shop](https://www.thecubicle.com/products/witeden-octahedral-mixup-i-plus), [museum](https://www.twistypuzzles.com/app/museum/museum_showitem.php?pkey=6540) |
| II | `octahedral-mixup-2` | regular | 3x3 Mixup | 26 | 56 | 2.0 | [shop](https://www.thecubicle.com/products/witeden-octahedral-mixup-ii), [museum](https://www.twistypuzzles.com/app/museum/museum_showitem.php?pkey=6570) |
| II Plus (Mike Armbrust) | `mike-armbrust-octahedral-mixup` | regular | 3x3 Mixup Plus | 50 | 104 | 1.3 | [shop](https://www.thecubicle.com/products/mike-armbrust-octahedral-mixup), [museum](https://www.twistypuzzles.com/app/museum/museum_showitem.php?pkey=2019) |
| III, Pyramid Pillow | `octahedral-mixup-3` | capped cube | 3x3 Mixup | 26 | 44 | 2.0 | [shop](https://www.thecubicle.com/products/witeden-octahedral-mixup-iii), [museum](https://www.twistypuzzles.com/app/museum/museum_showitem.php?pkey=6571) |
| IV | `octahedral-mixup-4` | flat, a touch steeper | 3x3 Mixup, belt set 45° round | 26 | 56 | 2.4 | [shop](https://www.thecubicle.com/products/witeden-octahedral-mixup-iv), [museum](https://www.twistypuzzles.com/app/museum/museum_showitem.php?pkey=6572) |
| 30° Type II | `octahedral-mixup-30deg` | regular | 30° Mixup | 74 | 152 | 1.2 | [shop](https://www.thecubicle.com/products/witeden-octahedral-mixup-type-ii-30-degree-turn), [museum](https://www.twistypuzzles.com/app/museum/museum_showitem.php?pkey=11807) |

I, I Plus, III and IV are by You YuChun for WitEden (2017). The II Plus is Mike Armbrust's design of 2011, which WitEden made in 2017. The 30° Type II is by Guan Yang (2021).

## Shape

Unit: half an edge of the mechanism's cube, 33 mm. y is up. Everything is in `src/mixup/octaPieces.ts`.

- **Flat octahedron** (I, I Plus): |x|+|y| ≤ √2 and |z|+|y| ≤ √2. Its belt is a square and its sides lean 45°.
- **Regular octahedron** (II, II Plus, 30°): |x|+|y|+|z| ≤ 2√2 − 1.
- **Capped cube** (III): the flat octahedron cut off by the sides of a cube, 12 faces in 8 colours.
- **Steeper octahedron** (IV): |x| + 0.927|y| ≤ 1.354, and the same for z. Fitted on three photos: 0.931, 0.933 and 0.919; 1.355, 1.355 and 1.339. The same fit on photos of the I gives 1.00 and 1.41, the flat octahedron, so the difference is real.

The cuts are those of the cubes, which the photos confirm, except on the 30° one: its layers sit at 0.200 and not 0.183 (fits: 0.201 and 0.197).

- **I Plus:** on the belt the narrow middle strip widens beyond the cube, so those four edges are drawn as two joined parts.
- **IV:** the middle layer is set 45° round before it is shaped. Its edges sit on the sides and its centres at the corners of the belt.

Sticker borders are fitted per puzzle and are the same on every side of every sticker. Colours are read off the photos. Other units use other colour orders.

## What turns, and what stops it

U D L R F B turn 90°. E M S turn 45°, on the 30° puzzle 30°. The cubes' rule (nothing may straddle a cut) is too strict here, because pieces lean over the cuts from the start. Instead `src/mixup/octaTurn.ts` turns the layer in 15° steps and measures how deep any moving piece gets into any still one. Up to 0.08 of a unit (2.6 mm) counts as rubbing, more as blocked.

- That limit is not delicate: over random walks on all seven, the depth is either at most 0.07 or at least 0.18.
- It agrees with a [review of the real II](https://www.thecubicle.com/products/witeden-octahedral-mixup-ii): after a 45° turn, a middle layer "only goes forward or backward by 45 degrees" before it hits. The model rubs 0.06 there at 45° and 0.29 at 90°.
- 15° steps decide the same as 5° steps in all of about 418,000 turns compared.
- A half turn is allowed if either way round is open, and is played that way round.

The maker's [video](https://www.youtube.com/watch?v=3avdK5JQ7zo) shows nothing that contradicts this.

## Scramble

Every move is legal, played from solved and listed; undoing them solves the puzzle. Three stages: outer turns with middle-layer steps, then turns chosen to part neighbours that still sit together (weighed for each kind of pair), then the jumbling walk shared with the other shape-shifters. It is built in a worker, because the II needs up to 3 seconds.

Average over 12 to 16 scrambles each: at most 3% of any kind of solved neighbours still together (up to 17% before the middle stage was added). Largest unbroken block: 16 to 25% of the pieces, and 35 to 39% on the II and II Plus.

## Layover

The app's final meshes over photos of the real puzzles; only the camera is fitted. Dice of the sticker areas, 1 is a perfect match. The wrong model has every cut 10% further out and gets its own best camera. Every puzzle has at least two photos at 0.85 or more; 4b and 30c are below. The sheets are in `fit-out/<id>/` (not in git, nor are the photos).

**I**

| photo | whole puzzle | faces seen squarely | per kind of piece (squarely) | wrong model |
|---|---|---|---|---|
| 1a (museum) | **0.871** | 0.928 | center 0.92, corner 0.82, edge 0.95 | 0.789 |
| 1b (TheCubicle) | **0.866** | 0.942 | center 0.92, corner 0.89, edge 0.96 | 0.785 |
| 1c (TheCubicle) | **0.860** | 0.912 | center 0.87, corner 0.87, edge 0.94 | 0.789 |

**I Plus**

| photo | whole puzzle | faces seen squarely | per kind of piece (squarely) | wrong model |
|---|---|---|---|---|
| p1a (museum, one face in shadow left out) | **0.899** | 0.917 | center 0.92, corner 0.95, plus-inner-edge 0.92, plus-outer-edge 0.85 | 0.830 |
| p1b (TheCubicle) | **0.854** | 0.926 | center 0.89, corner 0.96, plus-inner-edge 0.90, plus-outer-edge 0.90 | 0.823 |

**II**

| photo | whole puzzle | faces seen squarely | per kind of piece (squarely) | wrong model |
|---|---|---|---|---|
| 2a (museum, one face in shadow left out) | **0.907** | 0.952 | center 0.95, corner 0.97, edge 0.95 | 0.828 |
| 2b (TheCubicle) | **0.886** | 0.943 | center 0.92, corner 0.96, edge 0.95 | 0.818 |
| 2c (TheCubicle) | **0.859** | 0.902 | center 0.76, corner 0.94, edge 0.95 | 0.789 |

**II Plus (Mike Armbrust)**

| photo | whole puzzle | faces seen squarely | per kind of piece (squarely) | wrong model |
|---|---|---|---|---|
| p2b (TheCubicle) | **0.871** | 0.906 | center 0.80, corner 0.96, plus-inner-edge 0.86, plus-outer-edge 0.93 | 0.833 |
| p2c (TheCubicle) | **0.857** | 0.926 | center 0.82, corner 0.97, plus-inner-edge 0.91, plus-outer-edge 0.93 | 0.820 |

**III, Pyramid Pillow**

| photo | whole puzzle | faces seen squarely | per kind of piece (squarely) | wrong model |
|---|---|---|---|---|
| 3a (museum) | **0.926** | 0.927 | center 0.93, corner 0.88, edge 0.94 | 0.840 |
| 3b (TheCubicle) | **0.909** | 0.933 | center 0.95, corner 0.90, edge 0.94 | 0.838 |
| 3c (TheCubicle) | **0.875** | 0.920 | center 0.93, corner 0.86, edge 0.93 | 0.800 |

**IV**

| photo | whole puzzle | faces seen squarely | per kind of piece (squarely) | wrong model |
|---|---|---|---|---|
| 4a (museum) | **0.850** | 0.927 | center 0.90, corner 0.87, edge 0.96 | 0.793 |
| 4b (TheCubicle) | **0.841** | 0.917 | center 0.89, corner 0.86, edge 0.95 | 0.772 |
| 4c (TheCubicle) | **0.879** | 0.928 | center 0.90, corner 0.86, edge 0.96 | 0.808 |

**30° Type II**

| photo | whole puzzle | faces seen squarely | per kind of piece (squarely) | wrong model |
|---|---|---|---|---|
| 30a (museum) | **0.941** | 0.942 | center 0.91, corner 0.98, strip30-inner 0.91, strip30-med 0.87, strip30-outer 0.87 | 0.900 |
| 30b (museum) | **0.911** | 0.927 | center 0.73, corner 0.98, strip30-inner 0.88, strip30-med 0.86, strip30-outer 0.89 | 0.871 |
| 30c (TheCubicle) | **0.807** | 0.889 | center 0.68, corner 0.97, strip30-inner 0.78, strip30-med 0.82, strip30-outer 0.82 | 0.781 |

To repeat: `npx vitest run -c tools/octa/vitest.config.ts export`, then `python tools/octa/layover.py`.

## Guesses and limits

- III: the back side's colour (red) is in no photo.
- IV: the photos slightly prefer belt seams at 0.44 instead of 0.414 (less than 1% better), which the mechanism does not allow. The model keeps 0.414.
- Pieces rub up to 2.3 mm into each other at some corners during a turn. The real plastic is rounded there.
- The 30° Type II's narrow strips are the least certain part: they score 0.78 to 0.91.
- No solver stages: the pipeline has no ladder for these yet, so their "Solver rungs" button is hidden.
