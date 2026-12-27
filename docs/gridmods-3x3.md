# Nine 3×3 mods from TheCubicle

A mirror cube, Fisher, axis and windmill cubes, a flat Mastermorphix, a barrel, a cylinder and two stars. The first eight run on the engine of the
[N×N mods](gridmods.md), `src/gridmods`; their numbers are in `threes.ts`. The Star Barrel is no 3×3 inside. It is a pentagonal prism and runs on the engine of the
[prisms](prisms.md), `src/prisms`; its numbers are under `yj-star-barrel` in `specs.ts`.

| Puzzle | `?puzzle=` | Colours | Pieces |
|---|---|---|---|
| [Z 3×3 Mirror Blocks](https://www.thecubicle.com/products/z-3x3-mirror-blocks) | `z-3x3-mirror-blocks` | one | 26 |
| [YJ Fisher Cube](https://www.thecubicle.com/products/yj-fisher-cube) | `yj-fisher-cube` | six | 26 |
| [Z Axis Cube](https://www.thecubicle.com/products/z-axis-cube) | `z-axis-cube` | one | 26 |
| [YJ Windmill Cube](https://www.thecubicle.com/products/yj-windmill-cube) | `yj-windmill-cube` | six | 26 |
| [YJ Mastermorphix](https://www.thecubicle.com/products/yj-mastermorphix) | `yj-mastermorphix` | four | 26 |
| [Z Barrel Cube](https://www.thecubicle.com/products/z-barrel-cube) | `z-barrel-cube` | six, stickerless | 26 |
| [Z 3×3 Cylinder](https://www.thecubicle.com/products/z-3x3-cylinder) | `z-3x3-cylinder` | six, stickerless | 26 |
| [YJ Star Cube](https://www.thecubicle.com/products/yj-star-cube) | `yj-star-cube` | one, stickerless | 26 |
| [YJ Star Barrel](https://www.thecubicle.com/products/yj-star-barrel) | `yj-star-barrel` | seven, stickerless | 27, and 5 hidden |

Photos: the shop's own, Cube Nation's of the barrel, Cuberkart's of the Star Barrel, and other shops' of the Star Cube.

## Geometry

Half the cube is 1; for the barrel, the distance to a flat side; for the cylinder and the Star Barrel, the radius; for the tetrahedron, the distance to a face.

| Puzzle | Middle layer from −u to u, u = | Shape |
|---|---|---|
| Mirror | 0.333 | cuts at −0.274, 0.393 / 0.012, 0.679 / −0.124, 0.54 |
| Fisher | 0.345 | upright cuts at 45° |
| Axis | 0.341 | turned 60° about a long diagonal |
| Windmill | 0.335 | upright cuts turned by 30° |
| Mastermorphix | 0.401 | flat sides |
| Barrel | 0.341 | eight sides, half height 0.98 |
| Cylinder | 0.285 | half height 0.853 |
| Star Cube | 0.303 | tips at 1.65, notches at 0.945, sloping sides; mechanism turned by 9° |
| Star Barrel | – | upright cuts at cos 72° = 0.309, level cuts at ±0.355, half height 1.005 |

- **The middle layer is equally thick in all three directions.** Fitted freely, the Fisher, barrel, cylinder and star came out up to 0.022 different upright. With such numbers
  the model blocks itself after one side turn, which the real puzzles do not. The table has the mean.
- **The Star Barrel's cuts are the lines of a five-pointed star** whose tips lie on the rim. Fitted freely the distance is 0.314; 0.309 is where the lines meet on the rim.
- Twelve pieces of the Windmill and six of the Axis Cube show narrow slivers too thin for a sticker. They are bare on the photos as well. Each cube has 42 stickers.
- The barrel and the cylinder have large round corners where four pieces meet (`Look.cross`), as on the photos; the holes show the neighbours' colours.

## Turns and scrambles

- **The eight 3×3s:** every layer always turns (tested along random turns), so 40 random turns are a proper scramble and no algorithm is needed. Over 100 scrambles 3.5 to 3.8 % of
  neighbouring pieces stay joined; scrambles four times as long leave 4.1 to 4.5 %, so nothing is gained by more.
- **The Star Barrel:** three level layers turn by 72°, five sides by 180°. A side also stops at 90°. That leaves the shape and blocks the level layers and the two sides beside it; one more side can
  do the same, as a photo shows. A scramble is 34 random turns that keep the shape, then two sides by 90°. 20 % of the pieces are still in place after the first part, and 14 % of the
  touching pairs are together.

Every move is listed and played from solved, and undoing the list solves the puzzle. On the Star Barrel's page a switch sets whether a click turns a side by 180° or by 90°.

## Layover

The app's meshes over the photos; only the camera is fitted. *Wrong* is the same model with every cut 0.08 off (Star Barrel: level cuts at 0.42, upright ones at 0.36). Pictures: `fit-out/gridmods/layover/<id>/`.

| Stickered puzzle | Dice, view by view | Wrong |
|---|---|---|
| Mirror Blocks (one photo, three cubes) | 0.952, 0.963, 0.971 | 0.896, 0.812, 0.867 |
| Fisher Cube | 0.899, 0.902, 0.930 | 0.829, 0.849, 0.837 |
| Axis Cube (one photo, three cubes) | 0.875, 0.872, 0.896 | 0.772, 0.781, 0.795 |
| Windmill Cube | 0.945, 0.937, 0.871 | 0.809, 0.858, 0.836 |
| Mastermorphix | 0.910, 0.934 | 0.877, – |

In the second photo of the Mastermorphix only one side was bright enough to score, and none with the wrong model, so that photo has no control.

On the stickerless ones the colour Dice counts every pixel under the model as a hit: it is 0.985 to 1.0 for the right model and the wrong one alike. So the outline is compared by itself, and *grooves* says how far, in %
of the picture, the photo's dark lines are from the model's (`silhouette.py`). The outline does not depend on the cuts, only the grooves test them.

| Stickerless puzzle | Outline Dice | Grooves | Grooves, wrong |
|---|---|---|---|
| Barrel Cube | 0.963, 0.975, 0.922 | 0.75, 0.55, 0.35 | 2.00, 2.00, 2.75 |
| Cylinder | 0.979 | 0.50 | 1.60 |
| Star Cube | 0.967, 0.966, 0.952, 0.959, 0.965 | 0.25, 0.25, 0.25, 0.35, 2.95 | 1.90, 2.00, 2.20, 1.90, 3.50 |
| Star Barrel | 0.983, 0.987, 0.967 | 0.25, 0.35, 0.25 | 1.00, 1.25, 0.35 |

- The barrel's third photo and the Star Barrel's third show turned pieces; the model was turned the same way. For the wrong barrel there the middle is 0.42 thick.
- Two more photos of the Star Barrel have no usable outline: in one the box stands behind the puzzle, in the other the white top runs into the background. Their colour Dice is 0.990 and 0.996.
- The fifth photo of the Star Cube is a dark one, where reflections count as lines.
- Sizes and cameras were fitted on these same photos, so the scores measure fit, not prediction.

## What is a guess

- **The cylinder has one photo of this very puzzle.** Other shops sell a cylinder of another mould under a similar name. Its back is hidden: red is a guess.
- **The Mastermorphix' two hidden sides**: which is blue and which yellow.
- The Star Barrel's plastic lets some light through; the model is solid. Its five hidden pieces are the middles of the sides, and nothing shows what they look like.
- Fisher, Windmill and Mastermorphix are sold in several plastics; the model has the black one.
- The makers' logos and the tile texture of the Mirror Blocks' stickers are left out.

## Not done

No solver ladder (`?rungs=1`).

## Tools

In `tools/gridmods` unless named; the photos are in `dev-assets/three9` and not in the repository.

| File | What it does |
|---|---|
| `three_marks.py`, `../prisms/starbarrel.py` | sizes and cameras from points marked on the photos |
| `three_seed.py` | first cameras for the layover |
| `three_tune.py` | fits numbers with the final meshes, by outline and grooves |
| `layover.py`, `silhouette.py` | the scores above |
| `export.gen.ts`, `../prisms/gridmesh.gen.ts` | write the final meshes, right and wrong |
