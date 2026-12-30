# Ten 3×3s from TheCubicle

A plain stickered cube, three with shifted layers, a slanted one, a wavy one, one of ridged balls and three see-through ones with pieces left out. They run on the
engine of the [N×N mods](gridmods.md), `src/gridmods`; their numbers are in `warps.ts`.

| Puzzle | `?puzzle=` | Outside | Changes shape |
|---|---|---|---|
| [QiYi Sail 3×3](https://www.thecubicle.com/products/qiyi-sail-3x3) | `qiyi-sail-3x3` | 54 stickers on black | – |
| [Z-Cube Wave 3×3](https://www.thecubicle.com/products/z-wave-3x3) | `z-wave-3x3` | stickerless | – |
| [DianSheng Spiral 3×3](https://www.thecubicle.com/products/diansheng-spiral-3x3) | `diansheng-spiral-3x3` | stickerless | – |
| [DianSheng Galaxy Squished 3×3](https://www.thecubicle.com/products/diansheng-galaxy-squished-3x3) | `diansheng-galaxy-squished-3x3` | stickerless | yes |
| [MFJS Asymmetric Cube](https://www.thecubicle.com/products/mfjs-asymmetric-cube) | `mfjs-asymmetric-cube` | stickerless | yes |
| [YJ Inequilateral 3×3](https://www.thecubicle.com/products/yj-inequilateral-3x3) | `yj-inequilateral-3x3` | 54 stickers in rainbow bands | yes |
| [Calvin's Irregular Cube](https://www.thecubicle.com/products/calvins-irregular-cube) | `calvins-irregular-cube` | 54 silver stickers | yes |
| [MFJS Geo Cube A](https://www.thecubicle.com/products/mfjs-geo-cube-a) | `mfjs-geo-cube-a` | see-through, 12 of 26 pieces | yes |
| [MFJS Geo Cube B](https://www.thecubicle.com/products/mfjs-geo-cube-b) | `mfjs-geo-cube-b` | see-through, 15 of 26 pieces | yes |
| [MFJS Geo Cube C](https://www.thecubicle.com/products/mfjs-geo-cube-c) | `mfjs-geo-cube-c` | see-through, 19 of 26 pieces | yes |

Photos: TheCubicle's pages above, [ZiiCube](https://www.ziicube.com/DS-Squished-3x3) (Squished), and
[La Tienda Cubera](https://latiendacubera.com/shop/modificaciones/cubos-raros/moyu-geo-cube-b/) and
[Verseny Kocka](https://versenykocka.hu/mofang-jiaoshi-geo-cube-a-transparent/) (Geo Cubes).

## Geometry

Half the cube is 1. Each has three pairs of flat cuts, square to each other, at ±u from a middle. Corners and grooves were marked on the photos by hand, and the cuts and
cameras were fitted to them together. On most photos half the marks lie within 0.5% of the picture; the Sail's photo of a pattern is the worst, 0.9%.

| Puzzle | u | What else was fitted |
|---|---|---|
| Sail | 1/3 | – |
| Irregular | 1/3 | middle 0.197 above the cube's; left to right and front to back it is not shifted |
| Inequilateral | 1/3 | middle 0.2175 above |
| Asymmetric | 0.34 | middle 0.2415 above; the second cube, seen through its box, gives 0.21 by itself |
| Squished | 0.341 | sides lean to (1, s, s), (s, 1, s) and (s, s, 1) with s = 0.2177: a cube pressed along a long diagonal |
| Wave | 1/3 | side height 1.023 − 0.09(x² + y²) − 0.289x²y² + 0.023(x⁴ + y⁴); corners cut off flat at 0.805 of a cube's, edges at 0.96 |
| Spiral | 1/3 | balls of radius 0.306 centred at 0.65; a cap of 26°, then a ring every 18° |
| Geo | 1/3 | feet cut from a ball of radius 0.716 |

- **Inequilateral.** The model is black and silver ([why](mirror-and-ghost-look.md)). In the shop its stickers are a rainbow: on each side the colour changes along lines at 45°, a sixth of its diagonal apart. The three sides at one red corner run red, orange, yellow, green, blue, purple; the three at the opposite
  corner run red, orange, yellow, purple, blue, green.
- **Geo A** keeps a closed ring of six corners and six edges. **B** lacks a 2×2×3 block, **C** a 2×2×2 one. The hidden feet of the missing pieces are real pieces of the engine, but look alike, so they need not go home.
- **Rounded crossings.** Where four painted pieces meet, their corners are rounded, down to a floor: pieces that touch further in, as the real ones do, keep the far side from showing through.

New in the engine: `wavy` and `ridged` surfaces, stickers of several colours (`split`), rounder corners where cuts cross (`look.inner`), see-through pieces drawn from back to front (`clear` as an opacity).

## Scrambles

40 random quarter and half turns of faces and slices, listed and played one by one; undoing them solves the puzzle. **None of the ten needs algorithms**: the cuts go
straight through and never move against each other, so all nine layers can turn in every position (tested along 10 scrambles of each).

Measured over 400 scrambles, 4.0 to 4.2% of neighbouring pieces are still joined as they were. Chance alone gives about 1 in 24, 4.2%, and scrambles four times as long do no better.

## Layover

The app's meshes over the photos; only the camera is fitted. "Wrong" is a model that is deliberately off: every cut shifted by 0.08, the Wave with flat sides, the Spiral with smaller balls further out.
Pictures: `fit-out/gridmods/layover/<id>/`.

| Puzzle | Dice, photo by photo | Wrong |
|---|---|---|
| Sail | 0.950, 0.956, 0.947 | 0.803, 0.887, 0.883 |
| Irregular | 0.949, 0.948, 0.946 | 0.923, 0.900, 0.924 |
| Inequilateral | 0.928, 0.938 | 0.812, 0.816 |
| Squished | 0.977, 0.955, 0.962 | 0.901, 0.916, 0.914 |
| Asymmetric | 0.961, 0.981 | 0.893, 0.947 |
| Wave | 0.901 | 0.812 |
| Spiral | 0.885 | 0.840 |

For the four stickerless ones every pixel goes to the nearest of all the colours ("free" in `layover.json`). The usual way, by the colour of the face it is on, gives 0.99 to right and wrong alike.

The Geo Cubes are see-through, so colours mix. The outline alone, the colours, and how far (in % of the picture) dark lines in the photo lie from the model's grooves:

| Photo | Outline | wrong | Colours | wrong | Grooves | wrong |
|---|---|---|---|---|---|---|
| A 1 | 0.962 | 0.944 | 0.801 | 0.656 | 0.98 | 1.34 |
| A 2 | 0.973 | 0.975 | 0.844 | 0.793 | 1.78 | 2.75 |
| B 1 | 0.978 | 0.979 | 0.855 | 0.840 | 2.00 | 3.12 |
| B 2 | 0.936 | 0.929 | 0.841 | 0.795 | 1.72 | 2.34 |
| C 1 | 0.991 | 0.978 | 0.836 | 0.829 | 1.25 | 1.69 |
| C 2 | 0.983 | 0.960 | 0.843 | 0.795 | 1.31 | 1.41 |
| C 3 | 0.982 | 0.977 | 0.905 | 0.898 | 1.44 | 1.87 |

The outline passes 0.85 on every photo, but shifted cuts hardly change an outline, so by itself it proves little. The strict colour score is always better for the right model and mostly just under 0.85: it counts a
yellow piece with an orange one behind it as wrong.

## What is a guess

- **The Wave and the Spiral have one photo each**; no other shop's could be found. Their other sides follow from the cube's symmetry.
- **Spiral:** white at the back, and the flat feet between the balls. The makers' rings may be a true spiral; the photo looks like closed rings.
- **Wave:** the photo shows a checkerboard pattern, which was played on the model for the comparison. Its corners look a little more hollow than the model's.
- **Geo:** the feet are plain; the real ones show screws and hollow plastic. How clear the plastic is was set by eye.
- **Irregular and Inequilateral** photos show three sides each; the Inequilateral's bottom comes from a photo of the scrambled cube.
- Logos are left out.

## Not done

No solver ladder (`?rungs=1`).

## Tools

`tools/gridmods/warps.py` holds the marks and fits cuts and cameras (`--store` writes the cameras, over better ones from `layover.py --save`). The photos are in `dev-assets/warps10` and not in the repository.
