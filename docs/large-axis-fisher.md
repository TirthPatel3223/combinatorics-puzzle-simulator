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

| Puzzle | Axes against the cube | `a` | `b` |
|---|---|---|---|
| Axis 5×5 | turned 60° about the diagonal (1, 1, 1) | 0.137 | 0.405 |
| Axis 6×6 | turned 60° about the diagonal (−1, −1, 1) | 0.214 | 0.426 |
| Dual Fisher 5×5 | those of the Dual Fisher 2×2 | 0.138 | 0.411 |
| Dual Fisher 6×6 | those of the Dual Fisher 2×2 | 0.214 | 0.429 |
| Fisher 6×6 | turned 45° about the front axis | 0.236 | 0.469 |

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

## Layover

The app's final meshes over the photos, with only the camera fitted (`tools/gridmods/big_layover.py`, which uses `layover.py`'s fitter).
"Wrong" is the same model with every cut moved by 0.08. Dice compares what is sticker in the photo with the model's stickers, face by face.

LAYOVER_TABLE

## Guesses and limits

- The borders, rounding and colour shades are read off the photos by eye, not fitted: the fit's groove width ran to its upper limit and
  says nothing about them.
- The mechanism is put exactly at the middle of the cube and the cube is exactly a cube.
- On the Dual Fisher 6×6 eight outsides are triangles about 0.02 by 0.015 (half the cube being 1) at the cube's edges: too small
  for a sticker, they are left black (`BARE` in `ids.ts`). Whether the real cube has these tips does not show in the photos.
- Inside the puzzle the pieces are solid blocks cut by flat planes; the real hidden mechanism is not modelled.
- How the real layers feel (which ones catch or lock up on a thin piece) is not known. Every layer turns.
- The Dual Fisher 5×5's two solved photos are from the same shop, taken from nearly the same side.
