# LimCube Master Mixup 0, I, II, III and VII

`?puzzle=mixup&mixup=limcube-master-mixup-0` (also `-i`, `-ii`, `-iii`, `-vii`), family `limcube-master`.
Models: `src/mixup/limcubeMaster.ts`. Scrambles: `src/mixup/partingScramble.ts`. Tests: `tests/mixup/limcubeMaster.test.ts`.
Tools: `tools/limcube-master/`.

## What they are

Designed by Guan Yang, made by FangShi / LimCube, 78–79 mm. All five are one 30° mixup with the same cuts, glued together in five ways.
Outer layers turn 90°, middle layers 30°. A middle layer turned 30° puts an inner edge exactly where a centre was, and an outer edge
exactly where a wing was.

| | corners | centres | outer edges | wings | inner edges | pieces | stickers a face |
|---|---:|---:|---:|---:|---:|---:|---:|
| 0 | 8 | 6 whole | 12 | 24 | 24 bars | 74 | 17 |
| I | 8 | 24 quarters | 24 | 48 | 96 squares | 200 | 40 |
| II | 8 | 6 whole | 24 | 48 | 96 squares | 182 | 37 |
| III | 8 | 24 quarters | 24 | 48 | 48 bars | 152 | 32 |
| VII | 8 | 6 whole | 24 | 48 | 48 bars | 134 | 29 |

The museum gives the same differences: III has 48 pieces fewer than I, VII 66 fewer than I and 18 fewer than III.
0 has three layers on every axis, the others four.

**Sources.** TheCubicle's product pages and photos of all five; Twisty Puzzles museum 5342 (I), 5343 (II), 9172 (III), 9175 (VII); Ziicube
photos; tutorial videos `mHpFw92oJ6M`, `QHSAxMI9Iik`, `RAyEeRWebv0`, `FlkABTbtn7M`. The photos are in the gitignored
`dev-assets/limcube-master-mixup/`.

## Cuts

In units of half the cube, with T = 3√3 − 5 ≈ 0.1962. From the middle of a face to its edge:

| piece | from | to |
|---|---:|---:|
| centre | 0 | T |
| wing | T | C1 = (1 − 2T)/√3 ≈ 0.3509 |
| inner edge | C1 | C3 = (1 + 2T)/√3 ≈ 0.8038 (cut at C2 = 1/√3 ≈ 0.5774 on I and II) |
| outer edge | C3 | 1 |

T is not a fitted number. The width of the outer edge, 1 − C3, has to equal T, so that an outer edge turned 30° fills a wing place, and that
fixes T. The outer edge is one piece with two colours. Turned 30° it lies wholly on one side of every cut, so no turn could ever part two
halves of it; the photos show one piece too.

Inside, the walls follow from the turns: every wall is a cut plane, or a cut plane turned 30°. The inside was not photographed.

## Which layers can turn

- The outer layers and the whole middle layers (M, E, S) always turn.
- On I, nothing ever locks: all 21 slices are always free.
- On II, III and VII a half of a middle layer, and with it a two-layer turn, is locked while a whole centre or an inner-edge bar lies
  across the plane between the halves. The shortest ways to clear a plane from solved are `M E` on II and `M E3 S3 M3` on VII.
  III is solved with every plane clear; turning its bars can lock it.

## Scrambles

Random turns mix these badly, because on the locked ones the halves hardly ever get to turn. After 1000 random turns on VII not one pair of
halves had parted, and 80 random turns left 63% of them together on II. So a scramble is built from algorithms:

1. **Open.** Search for a short sequence that stores the blocks where they leave a middle plane clear.
2. **Mix.** Weigh 600 algorithms (`x y x'`, `x y z y' x'`, `x y x' y'`, and the published `(E R2 E' L2)` that cycles wings and edges) and
   play the one that parts the most pieces that belong side by side, with a plane still clear at the end.
3. **Again.** When the open plane has nothing left to part, clear another one.
4. End with the shared jumbling walk (`jumbleWalk`), so that the puzzle stops out of shape.

Every turn is legal, is listed and is played from solved. Measured over 40 seeds (`scramble_check.gen.ts`; median, worst in brackets):

| | turns | neighbours still joined | the same across a middle plane | time |
|---|---:|---:|---:|---:|
| 0 | 55 (66) | 0% (2.1%) | none to part | 0.2 s |
| I | 65 (84) | 1.1% (1.9%) | 0.9% (4.6%) | 0.7 s |
| II | 109 (123) | 1.4% (2.5%) | 2.4% (3.6%) | 1.5 s (2.7 s) |
| III | 92 (110) | 0.9% (2.6%) | 0% (3.6%) | 0.6 s |
| VII | 142 (157) | 2.2% (4.6%) | 6.7% (16.7%) | 4 s (6 s) |

It runs in a web worker. VII is the slowest, since its planes are the hardest to clear.

## Photo layovers

The model's stickers against rectified photos (`layover.py`, sheets in the gitignored `fit-out/limcube-master-mixup-*/`). Dice, 1 is perfect:

| | black body, Dice of the stickers | stickerless, agreement of the grooves |
|---|---|---|
| 0 | 0.969 | 0.842, 0.985 |
| I | 0.960, 0.960, 0.941 | |
| II | 0.961, 0.947, 0.943 | 0.826 |
| III | 0.966, 0.963 | 0.817 |
| VII | 0.966, 0.970 | 0.822 |

Fitted freely with C3 held, the photos give T = 0.194–0.206 and C1 = 0.350–0.366, against 0.1962 and 0.3509. Moving T by 0.03 lowers every
score.

## Known limits

- C3 is not confirmed by the photos: moving it outwards by 0.03 changes the scores by a point at most, sometimes upwards. The real cubes have a
  rounded rim, so the photos do not fix the overall scale. C3 comes from the geometry.
- The insides of the pieces are derived from the cuts, not seen.
- The app draws every face in one colour. Some black copies have other colours on the arms.
- Master Mixup 0 has the cuts and pieces of the older [LimCube 3x3 Mixup Ultimate](limcube-3x3-mixup-ultimate.md).
- Master Mixup I turns exactly like the LimCube 4x4 Mixup I; it is drawn here with its one-piece outer edges.
- No solver ladder.
