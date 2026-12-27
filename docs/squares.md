# Nine Squares from TheCubicle

Square-1 mechanisms with other wedges, from the Square-0 to the Square-5. They run on the shape mod engine ([shapemods.md](shapemods.md));
[`src/shapemods/squares.ts`](../src/shapemods/squares.ts) holds the nine, with all their measurements.

| Puzzle | `?puzzle=` | Wedges in a layer | Step | Pieces |
|---|---|---|---|---|
| [ShengShou Mr. M Square-0](https://www.thecubicle.com/products/shengshou-mr-m-square-0) | `shengshou-mr-m-square-0` | 4 × 90° | 90° | 10 |
| [Calvin's Square-2](https://www.thecubicle.com/products/calvins-square-2) | `calvins-square-2` | 12 × 30° | 30° | 26 |
| [Calvin's Square-3 Plus V1](https://www.thecubicle.com/products/calvins-square-3-plus-v1-w-sq2-y-sq1) | `calvins-square-3-plus-v1` | yellow 4 × 60°, 4 × 30°; white 12 × 30° | 30° | 22 |
| [Calvin's Square-3 Plus V2](https://www.thecubicle.com/products/calvins-square-3-plus-v2-w-sq1-y-sq2) | `calvins-square-3-plus-v2` | yellow 12 × 30°; white 4 × 60°, 4 × 30° | 30° | 22 |
| [YLogic Square-4](https://www.thecubicle.com/products/ylogic-square-4-tiled) | `ylogic-square-4` | 18 × 20° | 20° | 38 |
| [Square-5 (3 layers)](https://www.thecubicle.com/products/square-5-cube-3-layers) | `square-5-cube-3-layers` | 12 × 9°, 8 × 18°, 4 × 27° | 9° | 50 |
| [Lam Curvy Square-5 (Ge Mod)](https://www.thecubicle.com/products/lam-curvy-square-5-cube-ge-mod) | `lam-curvy-square-5` | as the Square-5 | 9° | 50 |
| [Kanyon Square-Equal](https://www.thecubicle.com/products/kanyon-square-equal) | `kanyon-square-equal` | 8 × 45° | 45° | 18 |
| [Kanyon 2×3 Square-1](https://www.thecubicle.com/products/kanyon-2x3-square-1) | `kanyon-2x3-square-1` | 4 × 72°, 2 × 36° | 36° | 14 |

Every puzzle also has a middle layer in two halves. The slice turns one side of the whole puzzle by 180°.

## What differs from the other shape mods

- **Turn buttons** are those of the Square-1: a wide slice button and a row of arrows for each layer. Where the wedges differ in width (`rows.more` is `'cut'`), the
  plain arrows, a click on a piece and the keys turn on to the next place where the layer leaves the slice free. Keys: `U`, `D` (Shift reverses), `S`.
- **`hole`** is the round hole down the middle of the outer layers, **`inner`** the radius of the edges between two cuts. That radius makes the small round holes
  where the grooves of a Square-0 meet.
- **`pillow`** is a rounded box, (|x|^p + |z|^p)^(q/p) + |y|^q = 1: the body of the Lam Curvy.
- **Scrambles** are 14 to 18 slices with random free layer turns between them, played from solved. Over ten scrambles of each puzzle, 30% to 70% of the top layer's pieces
  end up below on average, and at least nine of the ten change the shape (`tests/shapemods/squares.test.ts`).

## Measurements

Cuts and heights were fitted to the shop's photos with a perspective camera (`tools/shapemods/squares.py`, `lam.py`). Lengths are in units of half the cube's width; h is
half the height of the middle layer.

| Puzzle | Fitted | In the model |
|---|---|---|
| Square-0 | cuts 14.7° off the middle, h 0.338, height 1.044 | 15°, h 0.332, height 1.036. The maker gives 56 × 56 × 58 mm and a middle layer of 18 mm (h 0.321); h is between the two |
| Square-2 | h 0.265 (white), 0.307 (black V2) | h 0.27 |
| Square-3 Plus V1, V2 | h 0.274, 0.277 | h 0.275 |
| Square-4 | h 0.344 (black), 0.357 (clear) | h 0.35 |
| Square-5 | cuts at 4.55°, 13.5° and 31.2° from a side's middle, h 0.335 | 4.5°, 13.5°, 31.5°, h 0.335 |
| Lam Curvy | p 3.289, q 3.664, height 0.982, middle off by (0.075, −0.137, −0.044), h 0.309 | the same |
| Square-Equal | cuts 22.2° off the middle, h 0.364, height 1.058 | 22.5°, h 0.353, height 1.058 |
| 2×3 Square-1 | cuts 17.7° off the middle, h 0.357, width 1.349, height 1.061 | 18°, h 0.355, width 1.35, height 1.06 |

The two Kanyon puzzles have three layers of the same height in the model, and the Square-0 lies between its fit and the maker's drawing. The layover cannot tell these from
the fitted heights: the colours' Dice differs by 0.001 at most, and the grooves of the Square-Equal prefer the equal layers (0.649 to 0.620).

The Square-5's grid of 9° was compared with 5/15/35°, 5/15/30° and 4/12/32° on photos of two puzzles (this one and a mirror version): 9° fits best on both, clearly on this
one, narrowly on the mirror version.

## Layover

The **final meshes** of the app over the photos (`squares_layover.py`). "Moved cuts" is the same model with every cut 0.05 units off, to show whether a number tells right from
wrong. Tiled puzzles: Dice of the stickers. Stickerless ones: the mean Dice of the colours, and of the grooves, whose lines count as met within 1.2% of the
puzzle's width.

| Puzzle | Photo | Dice | Moved cuts | Grooves | Moved cuts |
|---|---|---|---|---|---|
| Square-0 | SpeedCubeShop, yellow up | 0.984 | 0.984 | 0.664 | 0.243 |
| Square-0 | SpeedCubeShop, white up | 0.985 | 0.985 | 0.720 | 0.647 |
| Square-0 | KewbzUK, not used in the fit | 0.981 | 0.981 | 0.679 | 0.350 |
| Square-2 | shop, white plastic | 0.904 | 0.827 | | |
| Square-2 | DLitwin V2, black plastic | 0.867 | 0.824 | | |
| Square-3 Plus V1 | shop | 0.898 | 0.847 | | |
| Square-3 Plus V2 | shop | 0.915 | 0.834 | | |
| Square-4 | shop, black | 0.887 | 0.809 | | |
| Square-4 | shop, clear | 0.863 | 0.781 | | |
| Square-5 | shop | 0.921 | 0.757 | | |
| Lam Curvy | shop (outline) | 0.998 | 0.998 | 0.799 | 0.356 |
| Square-Equal | shop | 0.888 | 0.872 | 0.649 | 0.218 |
| 2×3 Square-1 | shop | 0.892 | 0.875 | 0.711 | 0.458 |

- **Only one photo** shows the Square-3 Plus V1 and V2, the Square-5, the Lam Curvy and both Kanyon puzzles. The second picture of a Kanyon puzzle is the same shot without its
  background. The backs of these six are not checked. Only the KewbzUK photo was kept out of the fits.
- **The Dice of the Square-0 and of the Lam say nothing about their cuts**: each side has one colour, so moved cuts score the same. There the grooves count. Their numbers are low for a good
  match, because the photos' shadows and the faint grooves on white and yellow count as misses; compare them with the moved cuts.
- On the 2×3 the red reaches only 0.766; it is hard to tell from the orange next to it. On the Square-Equal, white (0.807) and black (0.808) on the top are lowest.
- The Square-4's photos show its middle layer turned (by 36° and 35°). For this puzzle the camera and that angle were fitted again on the final meshes, with the same effort for the moved cuts.

## What is a guess

- Everything on the sides no photo shows, and the inside: flat walls, no mechanism. Stickerless pieces are coloured through.
- **Kanyon's solved colours.** The shop's photos show a pattern, not the solved puzzle. The colours were worked out from the pieces: black opposite white, and the middle
  layer as it stands.
- **Square-0:** KewbzUK's photos show the cuts of the yellow and the white side the other way round. The model follows TheCubicle's photo.
- **Square-2:** the model is black like the DLitwin V2; TheCubicle's first photo is the white one. Calvin's logo is left out.
- **Square-5:** the real stickers keep a wider border at the cube's edges than along the grooves. The model has one border all round, like the other puzzles here.
- Steps of 9° (Square-5) and 36° (2×3) follow from the wedges; no source gives them.

## Not done

There is no solver ladder for these puzzles, so the "Solver rungs" link is hidden on their pages.

## Tools

```
python tools/shapemods/squares.py                                                           # fits; pictures and numbers in fit-out/squares
python tools/shapemods/lam.py
npx vitest run --config tools/shapemods/vitest.config.ts tools/shapemods/layover.gen.ts    # final meshes
python tools/shapemods/squares_layover.py                                                   # Dice and pictures
PORT=5397 bash tools/shapemods/shots.sh OUT 1280 820 ylogic-square-4 corner scramble        # screenshots, with a dev server on that port
```

The photos are not in the repository (`dev-assets/` is ignored).
