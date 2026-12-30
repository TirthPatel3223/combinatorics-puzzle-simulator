# Lee's large Axis and Fisher cubes

Five cubes with a 5×5×5 or 6×6×6 turned inside them: two Axis Cubes, two Dual Fisher Cubes and a Fisher Cube. They run on the engine
of the [N×N mods](gridmods.md), `src/gridmods`; their numbers are in `bignxn.ts`. HKNowStore lists them as Lee mods; none was in the app
(it had the 4×4 and 2×2 Axis Cubes, the 2×2 Dual Fisher and the 5×5 Fisher Cuboid).

| Puzzle | `?puzzle=` | HKNowStore code, size | Pieces | Stickers | Photos |
|---|---|---|---|---|---|
| Lee Axis Cube 5×5 | `lee-axis-cube-5x5` | CB5647, about 95 mm | 98 | 144 | [Strefa Kostek](https://strefa-kostek.pl/lee-5x5-axis-cube-6732.html) |
| Lee Axis Cube 6×6 | `lee-axis-cube-6x6` | CB5682, about 105 mm | 152 | 210 | [CubeIn](https://cubein.cn/products/6x6-axis-jm) |
| Lee Dual Fisher 5×5 | `lee-dual-fisher-5x5` | CB5657, about 95 mm | 98 | 154 | [Strefa Kostek](https://strefa-kostek.pl/lee-5x5-double-fisher-cube-7212.html) |
| Lee Dual Fisher 6×6 | `lee-dual-fisher-6x6` | CB5683, about 105 mm | 152 | 208 | [CubeIn](https://cubein.cn/products/6x6-fisher-cube), [Strefa Kostek](https://strefa-kostek.pl/lee-6x6-double-fisher-cube-7345.html) |
| Lee 6×6 Fisher Cuboid | `lee-6x6-fisher-cuboid` | CB5849, 98 mm | 152 | 192 | [CubeIn](https://cubein.cn/products/jm-66fs) |

The names, codes and sizes come from web search extracts of the store's pages, which were not opened. The photos' cubes carry the mark
聚魔小屋 where one can be seen. That the shops' cubes are the ones the store sells rests on their names and looks.

"Fisher Cuboid 6×6" is a cube: a 6×6 turned by 45° about one line, as CubeIn's photos of the 6×6 Fisher show.

## Turns

`R U F L D B` turn an outer layer a quarter; `2R`, `3R` and so on are the layers below it; a 5×5 has the middle layers `M E S`. Every
layer turns at every moment, as on the real puzzles, and every turn of a layer that is askew to the cube changes the shape. A scramble is
80 random turns on the 5×5s and 100 on the 6×6s.

## Geometry

Half the cube is 1. The mechanism is a plain NxN: parallel flat cuts, at ±`a` and ±`b` from the middle (6×6: also at 0), crossing at the
middle of the cube. Only how it is turned in the cube differs:

| Puzzle | Axes against the cube | `a` | `b` | Sticker border |
|---|---|---|---|---|
| Axis 5×5 | turned 60° about the diagonal (1, 1, 1) | 0.137 | 0.405 | 0.036 |
| Axis 6×6 | turned 60° about the diagonal (−1, −1, 1) | 0.208 | 0.415 | 0.031 |
| Dual Fisher 5×5 | those of the Dual Fisher 2×2, turned 90° about the front axis | 0.138 | 0.411 | 0.036 |
| Dual Fisher 6×6 | those of the Dual Fisher 2×2, turned 90° about the front axis | 0.208 | 0.418 | 0.031 |
| Fisher 6×6 | turned 45° about the front axis | 0.224 | 0.453 | 0.028 |

(x is to the right, y up, z to the front; red, blue and white are there in the solved cube.) The two Axis Cubes turn about different
diagonals against their stickers: that is what each one's photos show.

### How the numbers were fitted

`tools/gridmods/big_fit.py` starts a camera from six marked corners of a photo's outline (`big_corners.json`, found by `big_hex.py`), then
fits the camera, `a`, `b`, where the mechanism's middle is and the width of the grooves so that the predicted cuts lie on the photo's black
plastic, for every choice of the axes. A score of 1 means no relation.

| Photo | Best score | Next choice of axes | `a` | `b` |
|---|---|---|---|---|
| Axis 5×5, kostek 31393 | 0.32 | 0.88 | 0.136 | 0.401 |
| Axis 5×5, kostek 31394 | 0.34 | 0.91 | 0.139 | 0.408 |
| Axis 6×6, CubeIn 1 | 0.29 | 0.93 | 0.214 | 0.425 |
| Axis 6×6, CubeIn 2 | 0.35 | 0.93 | 0.215 | 0.428 |
| Axis 6×6, CubeIn 3 | 0.29 | 0.93 | 0.214 | 0.426 |
| Dual Fisher 5×5, kostek 32735 | 0.29 | 0.84 | 0.139 | 0.411 |
| Dual Fisher 6×6, CubeIn 1 | 0.32 | 0.76 | 0.212 | 0.429 |
| Dual Fisher 6×6, CubeIn 2 | 0.51 | 0.94 | 0.219 | 0.431 |
| Dual Fisher 6×6, CubeIn 4 | 0.53 | 0.96 | 0.214 | 0.427 |
| Fisher 6×6, CubeIn 1 | 0.37 | 0.87 | 0.231 | 0.463 |
| Fisher 6×6, CubeIn 3 | 0.44 | 0.94 | 0.238 | 0.473 |
| Fisher 6×6, CubeIn 2 | 0.44 | 0.87 | 0.236 | 0.468 |
| Fisher 6×6, CubeIn 6 | 0.47 | 0.95 | 0.239 | 0.471 |

The fitted middle of the mechanism was within 0.06 of the middle of the cube, so it is put there. In all five `b` came out two or three
times `a`: the inner layers have one thickness, and the outer ones take what is left of the cube.

The 5×5s take these numbers. On the 6×6s the finished meshes then lay better over the photos with smaller ones, tried in steps with the
layover below: `a` − 0.006 and `b` − 0.011 on the Axis and the Dual Fisher, `a` − 0.012 and `b` − 0.016 on the Fisher. The sticker
borders were chosen the same way, from 0.02 to 0.037: the photos show much black between the stickers. The narrow triangles that the
slanted cuts leave have their stickers with a thinner border.

## Layover

The app's final meshes over the photos, with only the camera fitted (`tools/gridmods/big_layover.py`, which uses `layover.py`'s fitter).
"Wrong" is the same model with every cut moved by 0.08. Dice compares what is sticker in the photo with the model's stickers, face by face.

The pictures are in `fit-out/gridmods/layover/<puzzle>/` (not committed): photo, photo with the model's outlines, and the difference.

| Puzzle | Photo | Dice | Wrong |
|---|---|---|---|
| Axis 5×5 | kostek 31393 | 0.890 | 0.795 |
| | kostek 31394 | 0.870 | 0.800 |
| Axis 6×6 | CubeIn 1 | 0.850 | 0.738 |
| | CubeIn 3 | 0.895 | 0.745 |
| | CubeIn 2 | 0.839 | 0.740 |
| Dual Fisher 5×5 | kostek 32735 | 0.888 | 0.824 |
| | kostek 32584 | 0.853 | 0.795 |
| Dual Fisher 6×6 | CubeIn 1 | 0.862 | 0.785 |
| | CubeIn 2 | 0.861 | 0.813 |
| | CubeIn 4 | 0.857 | 0.648 |
| Fisher 6×6 | CubeIn 1 | 0.850 | 0.746 |
| | CubeIn 3 | 0.853 | 0.812 |
| | CubeIn 6 | 0.848 | 0.819 |
| | CubeIn 2 | 0.836 | 0.794 |

## Guesses and limits

- The rounding and the colour shades are read off the photos by eye.
- The Fisher 6×6 passes by little: two of its four photos reach 0.85, the others stay at 0.836 and 0.848. What is left there are offsets of
  a few pixels on the thin layers. The same holds for the Axis 6×6's first photo (0.850).
- The layover picked the borders and the 6×6 depths, so on those it is no independent test; the wrong model and the fit above are.
- The mechanism is put exactly at the middle of the cube and the cube is exactly a cube.
- Inside the puzzle the pieces are solid blocks cut by flat planes; the real hidden mechanism is not modelled.
- How the real layers feel (which ones catch or lock up on a thin piece) is not known. Every layer turns.
- The two large Dual Fishers have the axes of the app's 2×2 Dual Fisher turned 90° about the front axis, as their photos place them.
  It is the same arrangement held another way, not a mirror image.
- The photos scored for any one puzzle all come from one shop (Strefa Kostek for the 5×5s, CubeIn for the 6×6s), probably of one
  sample. The Dual Fisher 5×5's two solved photos are taken from nearly the same side.
