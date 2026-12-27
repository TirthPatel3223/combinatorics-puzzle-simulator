# Ten 3×3 solids from TheCubicle

Nine 3×3s and 4×4s in the bodies of other solids, or with stickers of their own, and one Skewb. Nine run on the engine of the [N×N mods](gridmods.md), `src/gridmods`; their
numbers are in `solids.ts`. The QJ Tetrakaidecahedron runs on the Skewb engine, [`src/remold`](remold.md).

| Puzzle | `?puzzle=` | What it is | Pieces | Stickers | Shape |
|---|---|---|---|---|---|
| [Maru Octagonal Prism](https://www.thecubicle.com/products/maru-octagonal-prism) | `maru-octagonal-prism` | 3×3 with its upright edges cut away | 26 | 42, ten colours | changes |
| [FanXin 3×3 Octahedron](https://www.thecubicle.com/products/fanxin-3x3-octahedron) | `fanxin-3x3-octahedron` | 3×3 in an octahedron | 26 | 56, eight colours | stays |
| [LanLan 3×3 Diamond](https://www.thecubicle.com/products/lanlan-3x3-diamond) | `lanlan-3x3-diamond` | 3×3 in a rhombic dodecahedron | 26 | 60, six colours | stays |
| [YJ Diamond Cube](https://www.thecubicle.com/products/yj-diamond-cube) | `yj-diamond-cube` | plain 3×3, see-through, with cut stones | 26 | 54 | stays |
| [DianSheng UFO Cube](https://www.thecubicle.com/products/diansheng-ufo-cube) | `diansheng-ufo-cube` | 3×3 in a six-sided double pyramid without tips | 26 | 74, eight colours | changes |
| [QJ Tetrakaidecahedron](https://www.thecubicle.com/products/qj-tetrakaidecahedron) | `qj-tetrakaidecahedron` | Skewb in a truncated octahedron | 14 | 38, nine colours | stays |
| [LanLan Rhombic Dodecahedron](https://www.thecubicle.com/products/lanlan-rhombic-dodecahedron) | `lanlan-rhombic-dodecahedron` | 4×4 in a rhombic dodecahedron | 56 | 96, twelve colours | stays |
| [LanLan DDR Pillowed 3×3 Rhombohedron](https://www.thecubicle.com/products/lanlan-ddr-pillowed-3x3-rhombohedron) | `lanlan-ddr-pillowed-3x3-rhombohedron` | 3×3 in a rhombohedron with bulging sides | 26 | 48, six colours | changes |
| [Z Penrose 3×3](https://www.thecubicle.com/products/z-penrose-3x3) | `z-penrose-3x3` | 3×3 with three round edges | 26 | 45, three colours | changes |
| [Ghost Hand Phoenix 3×3](https://www.thecubicle.com/products/ghost-hand-phoenix-3x3) | `ghost-hand-phoenix-3x3` | plain 3×3, bowl-shaped stickers | 26 | 54 | stays |

Every layer takes quarter turns (the QJ's halves thirds), and nothing ever blocks one: the cuts lie equally deep on all three axes, whatever the body.
The tests check this along whole scrambles. The octahedron and the rhombic dodecahedra have all the symmetries of the cube, so turning a layer leaves them as they are.

## Geometry

The body reaches 1 along the axes or to a cube's side, and the cuts lie at ± the depth given.

| Puzzle | Body | Cuts | How measured |
|---|---|---|---|
| Maru | sides at 1, height 1.04, slanted sides that begin where the cuts come out | 0.34 | 1 photo, the second agrees |
| FanXin | regular octahedron, tips at 1 | 0.200 | 2 photos |
| Diamond | rhombic dodecahedron, sharp tips at 1 | 0.253 | 3 photos |
| Rhombic Dodecahedron | the same | 0 and 0.302 | 2 photos |
| UFO | the cube's six sides and the same six turned by 60° about a long diagonal, all at 1; the tips cut off at 1 | 1/3 | 3 photos gave 0.337, 1.01 and 1.00; with the round numbers the cuts meet in the solid's corners, as in the photos |
| DDR | six balls of radius 1.46, tops 0.55 from the middle, leaning 71.9° off the diagonal | 0.219 | 26 crossings of cuts on 3 photos at once, off by 1% of the picture |
| Penrose | cube, three edges that never meet rounded with radius 0.66 | 1/3 | 2 photos |
| YJ, Phoenix | cube | 1/3 | exact |
| QJ | regular truncated octahedron: hexagons at 1, squares at 2/√3 | through the middle | 2 cubes gave 1.149 and 1.147; 2/√3 is 1.155 |

- **Penrose** needed a new kind of side in `surface.ts`: `bend`, two flat sides joined by a round edge. It unrolls flat, so its stickers are drawn like any others.
- **DDR and Phoenix** have a wider black rim along the edges of the body than along the cuts (`rim`), as in the photos.
- **YJ's stones** have an eight-sided outline, slanted facets and a flat top (`gem`). **Phoenix's** edge stickers have two rounder corners and its centres four (`bowl`).
- **UFO:** two corners show three tiny triangles each. The photos show them with a sticker, so they have one here (`slivers`).

## Scrambles

40 random turns on the 3×3s, 60 on the 4×4 and 14 on the Skewb, listed and played one by one from solved. No layer ever blocks, so none of the ten needs algorithms to be mixed.
Undoing the list solves the puzzle (tested).

Share of neighbouring pieces still joined as they were (`mixing.gen.ts`, 200 scrambles; QJ 400):

| Puzzle | Scramble | Four times as long |
|---|---|---|
| the eight 3×3s | 3.8 to 4.1% | 3.6 to 4.0% |
| Rhombic Dodecahedron (4×4) | 4.2% | 4.2% |
| QJ Tetrakaidecahedron | 8.5% | 8.3% (ten times) |

## Layover

The app's meshes over the photos; only the camera is fitted. The wrong model has every cut 0.08 off. The three marked * have cuts 1.24 times as deep instead: a shifted model cannot play the pattern
in the photo, and on one flat face a shift looks like another camera. Pictures: `fit-out/gridmods/layover/<id>/`, `fit-out/qj-tetrakaidecahedron/`.

| Puzzle | Photo | Dice | Wrong model |
|---|---|---|---|
| Maru | TheCubicle, white cube | 0.933 | 0.846 |
| Maru | TheCubicle, black cube in its box, partly covered | 0.876 | 0.792* |
| FanXin | TheCubicle | 0.953 | 0.621 |
| FanXin | CubeIn | 0.922 | 0.628 |
| Diamond | TheCubicle | 0.926 | 0.720 |
| Diamond | CubeIn, black | 0.896 | 0.713 |
| Diamond | CubeIn, white | 0.902 | 0.718 |
| UFO | TheCubicle, black | 0.882 | 0.810 |
| UFO | TheCubicle, white | 0.872 | 0.797 |
| UFO | hras.cz | 0.871 | 0.796 |
| Rhombic Dodecahedron | TheCubicle, black | 0.874 | 0.721 |
| Rhombic Dodecahedron | TheCubicle, white | 0.868 | 0.694 |
| Rhombic Dodecahedron | CubeIn | 0.841 | 0.680 |
| DDR | CubeIn, three photos | 0.884, 0.878, 0.889 | 0.703, 0.696, 0.739 |
| DDR | TheCubicle | 0.843 | 0.676 |
| Penrose | TheCubicle | 0.929 | 0.883 |
| Penrose | SpeedCubeShop | 0.930 | 0.863 |
| QJ | TheCubicle, black | 0.909 | 0.816 |
| QJ | TheCubicle, white | 0.924 | 0.845 |
| YJ | TheCubicle | 0.953 | 0.854* |
| Phoenix | TheCubicle | 0.957 | 0.820* |

- **Two photos lie just under 0.85:** CubeIn's of the 4×4 dodecahedron (0.841) and TheCubicle's of the DDR (0.843). Neither other borders nor other cameras lift the first one above 0.843.
- **YJ and Phoenix have one photo each.** The searches found no second one.
- The two QJ cubes, the first two UFOs and the first two rhombic dodecahedra are different cubes side by side in one photo.

## What is a guess

- **Colours out of sight.** QJ: only yellow, white and the green squares are seen. UFO: the three sides at the back and the underside; the makers' colours also differ between the photos. Maru: six of its ten. Penrose: the third colour of the black
  version (the white one has black there). Rhombic Dodecahedron: four of twelve; the other eight agree on two photos.
- **Which layer height the Maru has.** The photo gives storeys of 0.338 and side cuts of 0.343. A layer that turned upright would not fit if they differed, so both are 0.34.
- The makers' logos are left out.

## Not done

No solver ladder (`?rungs=1`).

## Tools

In `tools/gridmods`; the photos are in `dev-assets/solids10` and not in the repository.

| File | What it does |
|---|---|
| `solids_seed.py` | first cameras from corners marked by eye, also for the QJ |
| `solids_pillow.py` | the DDR's sizes from the crossings of its cuts |
| `export.gen.ts` with `"two"`, `tune.py` | fits numbers with the final meshes |
