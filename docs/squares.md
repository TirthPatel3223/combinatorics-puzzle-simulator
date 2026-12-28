# Eleven Squares from TheCubicle

Square-1 mechanisms with other wedges, from the Square-0 to the Square-5. They run on the shape mod engine ([shapemods.md](shapemods.md));
[`src/shapemods/squares.ts`](../src/shapemods/squares.ts) holds the eleven, with all their measurements.
The last two, whose pieces stand in each other's way, have [a part of their own](#two-that-block-themselves).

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
| [Kanyon 2×2 Constrained Square-1](https://www.thecubicle.com/products/kanyon-2x2-constrained-sq-1) | `kanyon-2x2-constrained-square-1` | yellow 4 × 60°, 4 × 30°; white 4 × 90° | 15° | 14 |
| [Kanyon Bandaged Circle Square-1](https://www.thecubicle.com/products/kanyon-bandaged-circle-square-1) | `kanyon-bandaged-circle-square-1` | 4 × 60°, 4 × 30°, and 7 of a circle | 30° | 32 |

Every puzzle also has a middle layer in two halves. The slice turns one side of the whole puzzle by 180°.

## What differs from the other shape mods

- **Turn buttons** are those of the Square-1: a wide slice button and a row of arrows for each layer. Where the wedges differ in width (`rows.more` is `'cut'`), the
  plain arrows, a click on a piece and the keys turn on to the next place where the layer leaves the slice free. Keys: `U`, `D` (Shift reverses), `S`.
- **`hole`** is the round hole down the middle of the outer layers, **`inner`** the radius of the edges between two cuts. That radius makes the small round holes
  where the grooves of a Square-0 meet.
- **`pillow`** is a rounded box, (|x|^p + |z|^p)^(q/p) + |y|^q = 1: the body of the Lam Curvy.
- **Scrambles** of the first nine are 14 to 18 slices with random free layer turns between them, played from solved. Over ten scrambles of each puzzle, 30% to 70% of the top layer's pieces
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

## Two that block themselves

Kanyon's **2×2 Constrained Square-1** and **Bandaged Circle Square-1**. Random turns mix neither of them, so both have a scramble made of algorithms.

### What they are

- **Constrained.** A Square-1 above, a 2×2 below: 54 mm, "constrained movement", and "watch out for parity – it's 70 moves long!" (shop page). The white layer's cuts lie in the
  middles of the sides, 15° off the slice, so the slice is blocked on the solved puzzle until the white layer is half a step out of line. Half steps are written
  `(0,-0.5)`; the buttons turn by 15°.
- **Bandaged Circle.** A Square-1 with a circle in both outer layers. In each layer the corner between blue and red is one piece with its wedge of the circle. The
  [maker's video](https://www.youtube.com/watch?v=utlnO0XfNHE) shows how it works: with both of these corners in one layer, the circle of the other layer can turn (1:28), and one
  small turn of it takes slices away (1:44). The circles have the letters `u` and `d` and the keys `C` and `V`.
- The puzzle only counts as solved when every wedge of a circle lies under a piece of its own kind. A circle that is one step off has the right colour all over, but its cuts do not
  meet those of the ring.

### The Constrained puzzle, searched completely

`tools/shapemods/constrained.mjs` goes through every state (about 10 s). There are 4,740 shapes that leave the slice free and 65,525,760 states, all of which can be reached; the
farthest is 21 slices from solved. Two swapped edges take at least 19 slices, or 40 single turns. That fits the shop's warning: the model needs a long parity algorithm too, and gets no
short cut the real puzzle lacks. It does not prove the shop's 70 moves.

### Scrambles

**Constrained.** `mixConstrained` plays four algorithms that keep the cube's shape, each after random quarter turns of both layers; in half of all scrambles one more that swaps two edges and
nothing else (20 slices); then the shortest way to one of the 4,740 shapes, drawn at random. Together about 37 slices.

How far the scrambled puzzle is from solved, compared with all states (share that would have to move to make the two spreads equal; 20,000 scrambles):

| Scramble | Off by |
|---|---|
| 14 random slices, as on a Square-1 | 86% |
| 50 random slices | 59% |
| 100 random slices | 36% |
| 200 random slices | 13% |
| 400 random slices | 2.7% |
| **the app's, 37 slices** | **0.9%** |

**Bandaged Circle.** `mixCircle` does what the maker advises (2:10): first slices as on a Square-1, then the circles. Ten times it brings both fused corners into one layer, turns the free
circle and slices again; about 32 slices in all. Compared with 100 such rounds, over 1,200 to 2,000 scrambles:

| | Square-1 slices only (14) | the app's | 100 rounds |
|---|---|---|---|
| wedges still under their own piece | 29% | 24% | 24% |
| ring pieces from above that lie above | 50% | 50% | 50% |
| odd order of the ring's edges, of the circle's edges | 50%, 52% | 49%, 50% | 52%, 50% |
| top circle has four edges | 71% | 60% | 57% |
| both fused corners in one layer | 46% | 38% | 40% |

These are only a few numbers about the state, not a search of all states.

### Measurements and layover

`kanyon2.py` fits a camera to the photos, `kanyon2_layover.py` lays the final meshes over them, each in the state its photo shows. The wrong model has its upright cuts turned by 4° and its layers and
circle 0.05 units off.

| Puzzle | Fitted | In the model |
|---|---|---|
| Constrained | cuts 15.2° off the middle, h 0.349, height 1.023 | 15°, h 0.35, height 1.02 |
| Bandaged Circle | cuts 14.9°, h 0.346, height 1.023, circle 0.662 (0.653 to 0.672 from single photos) | 15°, h 0.345, height 1.024, circle 0.656 |

| Photo | Colours | Wrong model | Grooves | Wrong model |
|---|---|---|---|---|
| Constrained, shop, red and green | 0.991 | 0.991 | 0.690 | 0.294 |
| Constrained, shop, green and orange | 0.992 | 0.992 | 0.535 | 0.262 |
| Circle, shop, black up | 0.984 | 0.984 | 0.528 | 0.364 |
| Circle, shop, white up, after `(-2,0) / u6 / (2,0)` | 0.971 | 0.879 | 0.505 | 0.507 |
| Circle, video at 1:45, after `(-2,0) / u1' / (2,0)` | 0.936 | 0.839 | 0.568 | 0.253 |

Where every side has one colour, the colours say nothing about the cuts; the grooves do. On the white photo it is the other way round: its grooves are too faint to tell the two
models apart, and the black half of the circle does. Every photo in this table was used for the fit.

The model reaches the two mixed patterns with the turns given above, and both fused corners lie where the photos show them. `tests/shapemods/kanyon2.test.ts` checks this.

### What is a guess here

- **Constrained:** the blue side is not in the two photos that were measured. No source says that the mechanism has no further stops; the search only shows that none are needed for the
  shop's long parity.
- **Both:** everything inside. The hole in the middle ends on the coloured middle layer, as on every stickerless puzzle here; on the photos it is dark. No size is given for the Bandaged Circle.

## Not done

There is no solver ladder for these puzzles, so the "Solver rungs" link is hidden on their pages.

## Tools

```
python tools/shapemods/squares.py                                                           # fits; pictures and numbers in fit-out/squares
python tools/shapemods/lam.py
python tools/shapemods/kanyon2.py                                                           # the two that block themselves: fits
npx vitest run --config tools/shapemods/vitest.config.ts tools/shapemods/kanyon2.gen.ts    # their final meshes
python tools/shapemods/kanyon2_layover.py
npx vitest run --config tools/shapemods/vitest.config.ts tools/shapemods/mixing.gen.ts     # how well they mix
node --max-old-space-size=5000 tools/shapemods/constrained.mjs mix
npx vitest run --config tools/shapemods/vitest.config.ts tools/shapemods/layover.gen.ts    # final meshes
python tools/shapemods/squares_layover.py                                                   # Dice and pictures
PORT=5397 bash tools/shapemods/shots.sh OUT 1280 820 ylogic-square-4 corner scramble        # screenshots, with a dev server on that port
```

The photos are not in the repository (`dev-assets/` is ignored).
