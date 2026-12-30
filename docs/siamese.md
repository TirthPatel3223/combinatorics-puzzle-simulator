# Joined puzzles (23 Siamese cubes, Megaminxes and Pyraminxes)

Two or three puzzles that share some pieces, and one cube that looks like two. They run on the engine of the bandaged cubes,
`src/bandaged/` ([bandaged.md](bandaged.md)), and stand in the library under "Joined & Siamese".

| Part | File |
| --- | --- |
| Joining puzzles, layers of each one | `src/bandaged/bodies.ts` |
| The 12 cubes | `src/bandaged/specs/joined.ts` |
| Barrels, Megaminxes, Pyraminxes, mirror cubes, Overlapping Cube | `src/bandaged/specs/joinedShapes.ts` |
| Pieces that run into each other | `src/bandaged/collide.ts` |
| Photos, layovers, checks | `tools/bandaged/photos_joined.py`, `layover.py`, `clash.gen.ts`, `reach.gen.ts`, `mix.gen.ts` |

## How they work

- **Every puzzle has its own cuts and core.** A turn is named by the puzzle and the layer: `aR` is the right face of the first one, `bU2` a half turn on the second, `cPu` the purple face of the third.
- **The shared pieces belong to both.** A layer that holds all of them swings the whole partner round. A layer that would cut through them is stuck until another turn lays them flat.
- **Running into each other.** On the two mirror cubes and Double Pyraminx V2 a layer can be free by the cuts and still hit the partner. There the engine moves the solids along the turn in steps of 5° and refuses what overlaps by more than 0.04 (a cubie is 1). Sometimes only the long way round is open, so `aU3` is not the same as `aU'` on these three.
- **No drift.** The partner's position is a product of all turns so far. Its rotations are made exact again at each new position; without that, Double Pyraminx V2 seized up after about 450 turns.

## Sources

Shop texts and photos of each product, read on 2026-12-25: TheCubicle, HK Now Store, KewbzUK, SpeedCubeShop and SpeedCubing.
The twistypuzzles.com museum refuses automated visits, so it was not used.

| Product | Tab id |
| --- | --- |
| [3×3 Double Cube I](https://www.thecubicle.com/products/cubetwist-conjoined-3x3) | `3x3-double-cube-1` |
| [3×3 Double Cube II](https://www.thecubicle.com/products/cubetwist-3x3-double-cube-ii) | `3x3-double-cube-2` |
| [3×3 Double Cube III (Fused)](https://www.thecubicle.com/products/3x3-double-cube-iii-fused) | `3x3-double-cube-3` |
| [3×3 Triple Cube I](https://www.thecubicle.com/products/cubetwist-3x3-triple-cube-i) | `3x3-triple-cube-1` |
| [3×3 Triple Cube II](https://www.thecubicle.com/products/cubetwist-3x3-triple-cube-ii) | `3x3-triple-cube-2` |
| [Conjoined Triple 3×3](https://www.thecubicle.com/products/cubetwist-conjoined-triple-3x3) | `conjoined-triple-3x3` |
| [4×4 Double Cube](https://www.thecubicle.com/products/4x4-double-cube) | `4x4-double-cube` |
| [5×5 Double Cube](https://www.thecubicle.com/products/5x5-double-cube) | `5x5-double-cube` |
| [Glubicle Double 2×2](https://www.thecubicle.com/products/glubicle-double-2x2-1) | `glubicle-double-2x2` |
| [Glubicle Double 3×3](https://www.thecubicle.com/products/glubicle-double-3x3) | `glubicle-double-3x3` |
| [Hybrid Siamese 3×3-2×2](https://www.thecubicle.com/products/hybrid-siamese-3x3-2x2) | `hybrid-siamese-3x3-2x2` |
| [Hybrid Siamese 4×4 + 3×3](https://www.thecubicle.com/products/hybrid-siamese-4x4-3x3) | `hybrid-siamese-4x4-3x3` |
| [Double Megaminx](https://www.thecubicle.com/products/double-megaminx) | `double-megaminx` |
| [Triple Megaminx](https://www.thecubicle.com/products/triple-megaminx) | `triple-megaminx` |
| [Double Pyraminx V1](https://www.thecubicle.com/products/double-pyraminx-v1) | `double-pyraminx-v1` |
| [Double Pyraminx V2](https://www.thecubicle.com/products/double-pyraminx-v2) | `double-pyraminx-v2` |
| [Benjy Siamese Octagon I](https://www.thecubicle.com/products/benjy-siamese-octagon-i) | `benjy-siamese-octagon` |
| [Siamese Octagon-Cube](https://www.thecubicle.com/products/siamese-octagon-cube) | `siamese-octagon-cube` |
| [Siamese Cube-Octagon-Cube](https://www.thecubicle.com/products/siamese-cube-octagon-cube) | `siamese-cube-octagon-cube` |
| [Siamese Octagon-Cube-Octagon](https://www.thecubicle.com/products/siamese-octagon-cube-octagon) | `siamese-octagon-cube-octagon` |
| [CubeTwist Siamese Mirror Cube I](https://www.thecubicle.com/products/cubetwist-siamese-mirror-cube-i) | `siamese-mirror-cube-1` |
| [CubeTwist Siamese Mirror Cube II](https://www.thecubicle.com/products/cubetwist-siamese-mirror-cube-ii) | `siamese-mirror-cube-2` |
| [Tony Overlapping Cube](https://www.thecubicle.com/products/tony-overlapping-cube) | `tony-overlapping-cube` |

## Settled by photos

- Which pieces are shared: a column of three (Double I, Triple I, Conjoined Triple), a 1×2×3 (Double II, Triple II), a 2×2×2 (Double III, 4×4 + 3×3), a whole edge (4×4, 5×5), a corner (3×3-2×2), a glued corner side by side (Glubicles), a tip (Pyraminx V1), a tip that is an edge of the other (Pyraminx V2).
- The 2×2×2 of the Hybrid 3×3-2×2 has smaller cubies than the 3×3×3.
- The barrels' slanted sides lie 0.03 outside the diagonal of the corner cells.
- Megaminx cuts at 0.68 of the way to a face. Depths from 0.63 to 0.70 were tried; 0.68 fits best over all photos.
- Mirror cubes: layers differ from 1 by 1/6 across, 1/3 along the box and 1/2 in depth. In I the shared layer is a thin one, in II a thick one.
- Overlapping Cube: a 5×5×5 without the middle edges, with the 24 edges as long as those of a 4×4×4.

## Worked out, not seen

- **What blocks what** on the mirror cubes and Double Pyraminx V2 follows from the shapes. Photos of turned mirror cubes agree with it: the layers across the box are turned, the side layers only when the partner is out of the way.
- **Colours of sides that no photo shows** follow the usual scheme of each maker.
- **The notches in the Overlapping Cube's edges** are round, because the centres could not pass otherwise. The edges are solid beside them, see [tony-overlapping.md](tony-overlapping.md#the-long-edges).

## Scrambles

Nothing here traps a random walk, so a scramble is a walk through the free turns: 40 moves for most, up to 90 for the Triple Megaminx.
Every move is listed and played. Over 40 scrambles each, the share of pieces away from their place in their own puzzle is within 0.03 of a walk of 3,000 turns.
At most 0.09 of the neighbours still sit together (0.03 to 0.07 after the long walk), except on the mirror cubes, where so few layers are free that it is 0.16 to 0.20 (0.12 to 0.17).

## Layovers

The model is rendered over each photo with the best camera and compared by sticker colour (Dice, 1 = the same). The second number is a wrong model, with the puzzles moved a fifth closer together, given the same freedom of camera.
"Cut lines" says how much darker the photo is along the model's cuts, right and wrong model, for the two best photos.

| Puzzle | Dice, right / wrong | Cut lines | Goal met |
| --- | --- | --- | --- |
| 3×3 Double Cube I | 0.90 / 0.68, 0.87 / 0.70 | 116 / 26, 104 / 45 | yes |
| 3×3 Double Cube II | 0.95 / 0.90, 0.93 / 0.89 | 42 / 2, 29 / 3 | yes |
| 3×3 Double Cube III (Fused) | 0.91 / 0.70, 0.89 / 0.72, 0.83 / 0.62 | 90 / 35, 22 / 9 | yes |
| 3×3 Triple Cube I | 0.93 / 0.87, 0.87 / 0.87 | 36 / -5, 40 / -1 | yes |
| 3×3 Triple Cube II | 0.94 / 0.87, 0.87 / 0.83 | 35 / 3, 24 / 6 | yes |
| Conjoined Triple 3×3 | 0.91 / 0.90, 0.88 / 0.68 | 32 / 5, 21 / -5 | yes |
| 4×4 Double Cube | 0.91 / 0.86, 0.91 / 0.84 | 16 / 0, 8 / -1 | yes |
| 5×5 Double Cube | 0.92 / 0.88, 0.91 / 0.87, 0.85 / 0.81 | 8 / 0, 8 / 2 | yes |
| Glubicle Double 2×2 | 0.95 / 0.82 | 15 / 3 | no |
| Glubicle Double 3×3 | 0.93 / 0.82 | 10 / 1 | no |
| Hybrid Siamese 3×3-2×2 | 0.90 / 0.78, 0.88 / 0.79, 0.83 / 0.72 | 51 / 35, 97 / 62 | yes |
| Hybrid Siamese 4×4 + 3×3 | 0.86 / 0.72, 0.85 / 0.67, 0.76 / 0.64 | 68 / 32, 41 / 14 | yes |
| Double Megaminx | 0.91 / 0.85, 0.86 / 0.82, 0.82 / 0.72, 0.81 / 0.69, 0.77 / 0.50 | 18 / 9, 12 / 6 | yes |
| Triple Megaminx | 0.72 / 0.41 | 46 / 6 | no |
| Double Pyraminx V1 | 0.91 / 0.80, 0.88 / 0.63 | 83 / 42, 28 / 9 | yes |
| Double Pyraminx V2 | 0.92 / 0.64, 0.88 / 0.66, 0.88 / 0.74 | 70 / 12, 44 / 10 | yes |
| Benjy Siamese Octagon I | 0.86 / 0.71, 0.85 / 0.67, 0.85 / 0.61, 0.85 / 0.60 | 61 / 23, 90 / 26 | yes |
| Siamese Octagon-Cube | 0.90 / 0.70, 0.87 / 0.70, 0.87 / 0.66, 0.85 / 0.69, 0.84 / 0.70 | 59 / 20, 66 / 19 | yes |
| Siamese Cube-Octagon-Cube | 0.89 / 0.65, 0.86 / 0.65, 0.83 / 0.62, 0.80 / 0.72 | 78 / 18, 67 / 18 | yes |
| Siamese Octagon-Cube-Octagon | 0.86 / 0.64, 0.85 / 0.57, 0.83 / 0.59, 0.79 / 0.64 | 73 / 22, 71 / 19 | yes |
| CubeTwist Siamese Mirror Cube I | 0.92 / 0.81, 0.90 / 0.82, 0.87 / 0.79 | 107 / 50, 88 / 43 | yes |
| CubeTwist Siamese Mirror Cube II | 0.92 / 0.79, 0.92 / 0.80, 0.85 / 0.80 | 100 / 44, 72 / 22 | yes |
| Tony Overlapping Cube | 0.90 / 0.87, 0.72 / 0.72 | 5 / 1, 0 / -1 | no |

**The goal was two photos at 0.85 or more. 19 of 23 meet it.** The other four:

- **Glubicle Double 2×2 and 3×3:** 0.95 and 0.93, but only one photo of each was found.
- **Tony Overlapping Cube:** 0.90 on the one bare cube of this shop, measured before its edges were rebuilt on 2026-12-29; a photo of another shop now gives 0.987 ([tony-overlapping.md](tony-overlapping.md#layover-on-the-photos)). The other cube in the same photo sits in its box, and the reflections make it unusable (0.72, and the wrong model does as well).
- **Triple Megaminx:** 0.72 on the only photo found. The outline agrees (0.99) and the wrong model is far off (0.41), but the photo is taken from close by with blurred outer faces and thin borders.

How far the scores can be trusted:

- On **stickerless** cubes (Double II, both Triples, 4×4, 5×5, Overlapping) the wrong model comes close, on one photo of Triple I to the same 0.87, because large plain faces look alike. There the cut lines decide, and they favour the right model every time.
- **Double Megaminx** meets the goal on the two photos of the stickerless version; its stickered photos score 0.77 to 0.82. On one of the two, yellow and orange plastic can hardly be told apart and count as one colour, and two layers of the real puzzle were allowed to sit askew (they came out at 2° to 3°).
- The shop's Siamese mirrors are gold, or gold and silver. The models are black with silver stickers, like all mirror cubes ([why](mirror-and-ghost-look.md)).
- Cameras, and for a few photos hand-traced outlines, are fitted; sizes are not fitted per photo.

## Limits

- There is no solver ladder for these puzzles.
- Logos are left out.
