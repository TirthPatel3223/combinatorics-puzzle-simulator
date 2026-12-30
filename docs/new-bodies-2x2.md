# X-2×2 V2 and V3, SQ224, SQ224 Plus and the two Devil Fruits

Six puzzles from chunk 30 of the HKNowStore list: small mechanisms in new bodies. They run on the generic engine
[`src/assorted`](../src/assorted) ([assorted.md](assorted.md)), in [`families/newbodies.ts`](../src/assorted/families/newbodies.ts),
[`families/fruits.ts`](../src/assorted/families/fruits.ts) and [`families/fruitshapes.ts`](../src/assorted/families/fruitshapes.ts).

| Puzzle | `?puzzle=` | What it is | Pieces |
|---|---|---|---|
| [X-2×2 V2](https://strefa-kostek.pl/lee-x-cube-ii-7868.html) (Lee, sold as Lee X-Cube II) | `calvins-x-2x2-v2` | Twelve wedges, the lower half set a quarter turn round | 12 |
| [X-2×2 V3](https://strefa-kostek.pl/lee-x-cube-iii-7867.html) (Lee X-Cube III) | `calvins-x-2x2-v3` | Twelve wedges in two layers, the back one set a quarter turn round | 12 |
| [WitEden SQ224](https://www.cubezz.com/Buy-3802-WitEden+SQ224+Magic+Cube+Puzzle+-+Black.html) | `witeden-sq224` | 2×2×4 whose corners are a cube and three wedges | 32 |
| [SQ224 Plus](https://www.speedcubeshop.com/products/sq224-plus-cube-ji-mod) (Ji) | `sq224-plus` | 2×2×2 whose corners are a cap and four wedges | 40 |
| [Devil Fruit 2×2 V1](https://globalcube.store) (ZePuzzles) | `zepuzzles-devil-fruit-2x2-v1` | 2×2×2 in a purple fruit covered in swirls | 8 |
| [Devil Fruit 2×2 V2](https://globalcube.store) (ZePuzzles) | `zepuzzles-devil-fruit-2x2-v2` | 2×2×2 in a pink fruit of spotted petals | 8 |

**Left out: X-2×2 V1** (Lee X-Cube I). Two layers of six 60° wedges in a cube, layers in sixths, halves that turn over: the pieces and
turns of the Kanyon Square Honeycomb (`kanyon-square-honeycomb`), which is only a little lower. The lines on its face-on photo stand
at 60.6°. None of the three has the cut of the DianSheng X2 Cube, a 2×2×2 set at 45° with 8 pieces.

## Mechanisms

- **X-2×2 V3.** The V1 with its back layer turned by 90° when solved. As the wedges repeat every 60°, that is 30° out of step: no cut
  runs through, so only `F` and `B` turn. A half turns over when both layers are an even number of sixths apart.
- **X-2×2 V2.** The V1 with its lower half turned by 90° when solved. Only `U` and `D` turn. After a quarter turn all wedges point the
  same way: two layers across from each other turn in sixths and two slanted halves turn over.
- **WitEden SQ224.** Four cubes at either end and two flat rings between them, each of twelve wedges. On two photos the cuts of a ring lie 0.572
  ± 0.005 of the half edge from the middle, which is 29.8°, so the wedges are 30° wide; a wedge goes round every upright edge without a seam.
- **SQ224 Plus.** The rings of the SQ224 in a cube, but of sixteen wedges: a photo with turned rings shows the seam at the corner. A ManQube tutorial of the SQ224 (`jZu9-DmcoQY`) shows a ring turning by
  itself (0:38 to 0:52) and halves turning by quarters, out of shape (0:54 to 1:04, 2:25 to 2:54). That the Plus shares it is read from the same lines on
  its stickers and from the shop's photo with turned layers. The ring's 32 wedges are 22.5° wide each; the corners of the cube are split along the diagonal.
- **Devil Fruits.** A small Eastsheen 2×2×2 with printed shells glued on, 52 mm, 50 g, says the shop.

## Moves

| Puzzle | Layers | Halves |
|---|---|---|
| X-2×2 V3 | `F B`, 30° (three make a quarter turn) | `U UUR URR R DRR DDR`, 180°, named by where they point, like the hours from 12 to 5 |
| X-2×2 V2 | `F B R L`, 60° | `U D`, 90°; `UR UL UF UB`, 180°, slanting 60° |
| WitEden SQ224 | rings `u d f b r l`, 30° | `U D F B R L`, 90° |
| SQ224 Plus | rings `u d f b r l`, 22.5° | `U D F B R L`, 90° |
| Devil Fruits | | `U D F B R L`, 90° |

A layer that is held up has a red button.

## Solved

- X-2×2s, SQ224 and SQ224 Plus: every side in one colour, whichever way round the wedges were swapped.
- Devil Fruits: every place on the shell looks different, so a corner turned on the spot counts as unsolved.

## The fruits' shells

The camera of each photo was fitted to the cut lines, their crossings and the stem. Then the photos were laid out on a
ball and the shell traced by hand: the grooves of the V1 on the six sides of a cube round it, the petals of the V2 on a flat map about each flower.
`render/sculpt.ts` builds them: the V1 as a height over a ball, the V2 as separate thin petals, cut and joined.

The stem stands in the middle of one corner. On the V2 the two flowers lie across from each other on the same cut, 45° from two crossings.

## Guesses

- **V1 shell:** the lower left and back, about a third of it, are on no photo. The swirls there (`SWIRLS`) are made up.
- **V2 shell:** two rows of petals lie under all the traced ones and show where no photo does (`ROWS`). They are made up.
- **V2 stem:** the shops disagree. At Cubein the curl points one way, at Globalcube the other, with a brighter green. Cubein's is built.
- Inside the fruits: the real ones sit on a small black 2×2×2. Here they have the fruit's own colour to the middle, as every stickerless puzzle does.
- **WitEden SQ224:** that a ring can stop at every twelfth, and halves turn from there, follows from its cuts; no photo shows it. The logo on one white cube is left out.
- **SQ224 Plus:** the rings are as high as the caps (0.5 of a half edge).

## Scrambles

Every turn is a real one, listed and played from solved; undo takes it all back. Over 12 seeds (SQ224 Plus 6), measured with `tools/assorted/mixlook.gen.ts`:

| Puzzle | Method | Turns | Pieces at home, mean (worst) | Neighbours still together |
|---|---|---|---|---|
| X-2×2 V2 | Two layers are turned until their cuts line up, then a half; 14 rounds | 28 to 33 | 0.05 (0.17) | 0.05 |
| X-2×2 V3 | The same, 12 rounds | 31 to 34 | 0.03 (0.17) | 0.04 |
| WitEden SQ224 | As the SQ224 Plus | 60 to 63 | 0.02 (0.06) | 0.04 |
| SQ224 Plus | Halves, and a short search for the way that brings four caps to one side, which frees a ring | 60 to 61 | 0.01 (0.03) | 0.08 |
| Devil Fruits | Random halves | 20 | 0.11 (0.38) | 0.04 |

Every layer and half of each puzzle came into play, on the SQ224 and the SQ224 Plus all six rings. The X-2×2s and both SQ224s always ended out of shape. No drawn piece
reaches over a cut in any turn of three scrambles each (`meshclash.gen.ts`).

## Layover

The final meshes, seen through a camera fitted to the photo's corners and refined on its outline (`tools/assorted/bodyfit.py`). Dice of the outline and of all stickers;
"wrong" is the same photo with a wrong model: slants at 52° instead of 60°, or the ring's edge at 0.44 instead of 0.5 (SQ224: 0.42).

| Puzzle | Photo | Outline | Stickers | Wrong |
|---|---|---|---|---|
| X-2×2 V2 | `ccc-i-2` (CCCstore) | 0.992 | 0.937 | 0.865 |
| X-2×2 V2 | `sk-ii-35546` (Strefa Kostek) | 0.996 | 0.931 | 0.845 |
| X-2×2 V3 | `ccc-i-3` (CCCstore) | 0.993 | 0.930 | 0.840 |
| X-2×2 V3 | `sk-iii-35545`, face-on | 0.979 | 0.955 | 0.837 |
| WitEden SQ224 | `cn_black` (Cube Nation), white, orange and green | 0.935 | 0.877 | 0.850 |
| WitEden SQ224 | `3802_P_1377609775167` (Cubezz), yellow, green and orange | 0.984 | 0.930 | 0.884 |
| SQ224 Plus | `sq224-plus-cube-ji-mod-1` | 0.991 | 0.913 | 0.897 |
| SQ224 Plus | `sq224-plus-cube-ji-mod-2` | 0.994 | 0.921 | not tried |

**SQ224:** the ring's height (0.5) and the box's (1.5, or 46 × 46 × 69 mm as one shop says) beat every other tried on both photos: rings of 0.46 and 0.54
score 0.869 and 0.865 on the first, 0.909 and 0.914 on the second; boxes of 1.42 and 1.46 score 0.853 and 0.864, 0.901 and 0.926. A shop's watermark and
shadow touch the puzzle on the first photo, and one white sticker merges with the background there.

**SQ224 Plus:** the height of the ring is weakly held: 0.47 scores 0.907 and 0.53 scores 0.911.

### The fruits

Laid over with the cameras of `tools/assorted/fruit-poses.json` (`fruitlay.py`, then `fruitoutline.py`). "Grooves or spots" compares the dark lines of the V1 and the dark spots of the V2,
within 0.86 of the radius; "turned" is the best of the same model turned by one, two or three quarters.

| Puzzle | Photo | Outline without stem | Size | Stem | Grooves or spots | Turned |
|---|---|---|---|---|---|---|
| V1 | Cubein 1 | 0.907 | 0.92 | 0.815 | 0.644 | 0.31 |
| V1 | Cubein 3 | 0.931 | 0.96 | 0.714 | 0.655 | 0.30 |
| V1 | Globalcube 1 | 0.972 | 1.00 | 0.618 | 0.463 | 0.23 |
| V1 | Globalcube 4 | 0.931 | 1.00 | 0.561 | 0.622 | 0.26 |
| V2 | Cubein 10 | 0.929 | 0.98 | 0.600 | 0.546 | 0.40 |
| V2 | Cubein 8 | 0.935 | 0.99 | 0.836 | 0.686 | 0.40 |

**The outlines pass 0.85; the grooves, spots and stems do not.** They are thin, and a camera that is off by a few percent of the radius moves them by their own width: on Cubein 1 the ball
stands 9% of its radius to the side, on Globalcube 4 it is 11% too high. Shading in the photos is read as groove or spot as well. Each swirl, petal and stem can be told on the sheets and is where it belongs.
Two more photos of the V2 are left out of the table: on Cubein 9 (outline 0.867) a shadow and on Globalcube 1 (0.858) the background count as fruit, and the latter has its stem the other way round.

## Stored geometry

`npm run bake` thins triangles out by shape and shading and does not look at the paint, which smeared the pictures on these two smooth shells. `banded` in `render/sculpt.ts`
takes the shell apart into bands of about the same shade, whose edges the bake keeps. `PACK=1` with `tools/assorted/quicklook.gen.ts` shows a mesh as it is stored.
