# Eight mirror cubes with a twist

Mirror cubes that are more than an N×N×N with layers of different thickness: glued into bricks, built on a bigger core, with twisted or rounded sides, or with circles.
Six run on [`src/gridmods`](../src/gridmods) (`twisted.ts`), the two crazy ones on [`src/assorted`](../src/assorted) (`families/crazy332.ts`).

| Puzzle | `?puzzle=` | Maker, size | Pieces | What it is |
|---|---|---|---|---|
| 4×4 Burr Mirror | `manqube-4x4-burr-mirror` | Manqube, 80 mm | 28 | a 4×4 mirror glued into 1×1×2 bricks |
| 5×5 Burr Mirror | `manqube-5x5-burr-mirror` | Manqube, 85 mm | 46 | a 5×5 mirror glued into bars of two and three and a few single pieces |
| 4×4 Curvy Mirror | `manqube-4x4-curvy-mirror` | Manqube, 90 mm | 56 | a 4×4 mirror with twisted sides |
| 4×4 Penrose Mirror | `manqube-4x4-penrose-mirror` | Manqube, 85 mm | 56 | a 4×4 mirror in three colours that run over round edges |
| Super Mirror 4×4 | `lee-super-mirror-4x4` | Lee (JuMo), 9 cm | 56 | a 7×7 with extensions, some of its cuts hidden |
| AI Bandaged Mirror 4×4 | `xu-ai-bandaged-mirror-4x4` | Xu, 80 mm | 32 | a 4×4 mirror with four corners grown to 2×2×2 |
| Mirror Crazy 3×3×2 | `lee-mirror-crazy-3x3x2` | Lee (JuMo), 7.1 × 7.1 × 5.75 cm by its shop | 34 | the Crazy 3×3×2 in one colour, its middle shifted |
| Ghost Crazy 3×3×2 | `lee-ghost-crazy-3x3x2` | Lee (JuMo), 80 mm | 34 | the Crazy 3×3×2 tilted inside a cube of six colours |

Sources:
- Burr Mirrors: [Manqube 4×4](https://manqube.com/puzzles/4x4x4-burr-mirror-cube/), [Manqube 5×5](https://manqube.com/puzzles/5x5x5-burr-mirror/) (2023), [The Designer Puzzles 4×4](https://thedesignerpuzzles.com/product/4x4-burr-mirror-cube/) and [5×5](https://thedesignerpuzzles.com/product/5x5x5-burr-mirror-cube/); films [4×4](https://www.youtube.com/watch?v=5_HZonvBnBQ), [5×5](https://www.youtube.com/watch?v=dJud8MDEdlc).
- [Curvy Mirror](https://thedesignerpuzzles.com/product/4x4x4-curvy-mirror-cube/), [Penrose Mirror](https://thedesignerpuzzles.com/product/4x4x4-penrose-mirror-cube/) ([film](https://www.youtube.com/watch?v=8y5bhBp0Rj4)).
- Super Mirror: [TheCubicle](https://www.thecubicle.com/products/lee-super-mirror-4x4x4), which says it is a 7×7 with 3D-printed extensions, bandaged out of the box; [CubeIn](https://cubein.cn/products/jumo-super-4x4-mirror-cube-3d-printed-custom-puzzle).
- AI Bandaged Mirror: [CubeIn](https://cubein.cn/products/xucube-ai-bandaged-mirror-4x4x4). The Crazy 3×3×2s: CubeIn, [mirror](https://cubein.cn/products/jumo-3d-printed-crazy-2x3x3), [ghost](https://cubein.cn/products/jumo-crazy-2x3x3-ghost-cube).

None of the eight was in the app: a mirror version has the same mechanism as a plain one, but its layers differ, so every turn changes the shape.

## Geometry

All sizes are in halves of the body's width and seen from the body's middle. They are free parameters in one constant each: `SIZES` in `twisted.ts`, `CRAZY_332` in `families/crazy332.ts`.

| Puzzle | Middle of the mechanism (x, y, z) | Inner layer | More |
|---|---|---|---|
| 4×4 Burr | 0.043, 0.198, 0.126 | 0.363 | bricks in `BURR4` |
| 5×5 Burr | −0.068, 0.163, −0.127 | 0.24 | bricks in `BURR5` |
| AI Bandaged | −0.162, −0.1, −0.047 | 0.373 | four corners of 2×2×2 |
| Super | 0.172, 0.032, −0.099 | 0.202 (two of them to a visible layer) | hidden middle layer 0.18 |
| Curvy | −0.2, −0.063, −0.135 | 0.331 | hollow strips along the edges: radius 2.47, dent 0.78 |
| Penrose | −0.219, 0.074, 0.152 | 0.351 | round edges along x, y, z: radius 0.81, 0.45, 0.82 |
| Mirror Crazy | 0.119, −0.09, −0.055 | half 0.263 | circle 0.596; half the body 1 × 0.663 × 1.01 |
| Ghost Crazy | 0.06, −0.08, 0.029 | half 0.247 | circle 0.578; tilt (0.254, 0.017, −0.402) rad; lower layer askew by 21° |

How they were fitted (`tools/twisted`):
- Burrs, AI, Super, Curvy: a camera for every photo and the sizes at once, on the edges of the stickers (`edgefit.py`, `fit_*.py`).
- Penrose and Mirror Crazy: on crossings read off the photos by hand, with the lens's middle free as well (`points2.py`, `turned.py`). A finer fit on the edges (`refine.py`) ran off to wrong lines on both and was thrown away.
- Ghost Crazy: the crossings read by hand (`points.py`) and the finer fit on the edges agree within 0.015, but for the height of its middle (−0.05 and −0.11). The model takes the mean.

The Mirror Crazy is flatter in its photos than its shop says: 7.1 × 7.1 × 4.7 cm if the width is right, against 5.75 cm in the text. A solved photo and one with a layer turned give the same height, so the model follows them.

## Scrambles

Every scramble is played from solved with real turns, each listed.

- **Glued and bandaged ones** (both Burrs, AI, Super): from solved most layers are held up, and random turns only wander among a few states. A search on the engine (`tools/gridmods/search.gen.ts`) found short commutators that part what plain turns leave together. The recipes are in `src/gridmods/algorithms.ts`.
- **Curvy, Penrose**: every layer always turns, random turns are enough.
- **The Crazy pair**: the circles go with one layer, so plain turns never part them. With a middle slice on end a big layer still makes half a turn (`M U2 M'`): that parts the two circles, and these phrases are strewn into the scramble. The Ghost's first turn lines up its cuts (`d`, 21°).

Neighbours still together after a scramble, over 60 seeds (Curvy and Penrose 30):

| Puzzle | Mean | Worst pair | Turns |
|---|---|---|---|
| 4×4 Burr | 1.1 % | 8 % | 146 |
| 5×5 Burr | 2.9 % | 20 % | 137 |
| AI Bandaged | 0.3 % | 2 % | 123 |
| Super | 9.4 % | 45 % | 124 |
| Curvy | 4.3 % | 13 % | 60 |
| Penrose | 4.4 % | 20 % | 60 |
| Mirror Crazy | 22 % | 33 % | 54 |
| Ghost Crazy | 17 % | 35 % | 55 |

Of the Crazy pair the glued corner and the piece of the circle it holds are left out of the worst pair: they are one block. More turns do not lower the rest (82 turns: 22 % and 16 %), so they are as mixed as they get.

## Layover

The meshes of the app over photos that were taken from different sides, by `tools/gridmods/layover.py`: Dice of the stickers with their colours, in brackets for a wrong model (every upright cut 0.08 off). The cameras are in `tools/gridmods/layover.json`, the sheets land in `fit-out/gridmods/layover/<id>/`.

| Puzzle | Photos | Right | Wrong |
|---|---|---|---|
| 4×4 Burr | 3 | 0.935, 0.940, 0.929 | 0.862, 0.877, 0.765 |
| 5×5 Burr | 4 | 0.918, 0.938, 0.937, 0.929 | 0.840, 0.910, 0.854, 0.833 |
| AI Bandaged | 2 | 0.947, 0.936 | 0.866, 0.914 |
| Super | 6 | 0.940, 0.919, 0.943, 0.945, 0.941, 0.907 | 0.856, 0.832, 0.822, 0.870, 0.815, 0.818 |
| Curvy | 4 | 0.861, 0.858, 0.885, 0.898 | 0.618, 0.743, 0.736, 0.725 |
| Penrose | 2 | 0.940, 0.912 | 0.871, 0.864 |
| Mirror Crazy | 2 | 0.947, 0.940 | 0.842, 0.837 |
| Ghost Crazy | 4 | 0.923, 0.925, 0.937, 0.919 | 0.853, 0.844, 0.837, 0.845 |

- Curvy: black on yellow, so only dark and light are told apart, with one threshold for the right model and the wrong one. Its row is from `--quick` (the saved cameras, only touched up), after the strips and their stickers were redone for the 3×5×7 Curvy Mirror ([notes](hknowstore-357-mods.md)); before that 0.847, 0.836, 0.869, 0.879. The full fit leaves these cameras for worse ones.
- Mirror Crazy: the second photo shows a layer turned by 26°; the mesh is turned with it.

## Guesses and limits

- **4×4 and 5×5 Burr**: the bricks of the back and the left side are not read off photos. Each repeats the side opposite to it, as seen from outside.
- **Curvy**: small black triangles beside the corners are there on five pieces in the photos. Two more pieces, (0, 1, 0) and (1, 3, 0), are in no photo: left bare.
- **Mirror Crazy, Ghost Crazy**: which corner is glued to the circles. The photos show with which layer the circles go, not the corner.
- **Ghost Crazy**: the 21° are rounded to a whole degree (fits: 20.8° and 21.3°).
- **Super**: which hidden cuts of the 7×7 are open is taken from TheCubicle's text and the photos of turned layers. One pair of neighbours still stays together in 45 % of the scrambles.
