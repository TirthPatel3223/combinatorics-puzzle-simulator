# Eleven odd 3×3s from TheCubicle

Cubes with curved cuts, cubes with several colours on a sticker, two mirror cubes, a cube in a cube, and two that are not cubes: a Skewb as a pyramid and a
1×2×3 as a Christmas tree. Nine run on [`src/assorted`](../src/assorted) (`families/oddities.ts`), the mirrors on [`src/gridmods`](../src/gridmods) (`mirrors.ts`).

| Puzzle | `?puzzle=` | What it is | Pieces | Changes shape |
|---|---|---|---|---|
| [MFJS Pandora Cube](https://www.thecubicle.com/products/mfjs-pandora-cube) | `mfjs-pandora-cube` | 3×3 with slanting cuts | 26 | – |
| [Super Triangle Cube 3×3](https://www.thecubicle.com/products/super-triangle-cube-3x3) | `super-triangle-cube-3x3` | 3×3, two shades on a sticker; centres count | 26 | – |
| [Ziina Mirror Illusion 3×3](https://www.thecubicle.com/products/ziina-mirror-illusion-3x3) | `ziina-mirror-illusion-3x3` | mirror cube with a block growing out of it | 26 | yes |
| [VK 3×3 Sloping Frame Cube](https://www.thecubicle.com/products/vk-3x3-sloping-frame-cube-2-solutions) | `vk-3x3-sloping-frame-cube-2-solutions` | 3×3 with two solutions | 26 | – |
| [Grey Matter 3×3 Bastinazo Cube](https://www.thecubicle.com/products/grey-matter-3x3-bastinazo-cube) | `grey-matter-3x3-bastinazo-cube` | 3×3 with coloured plastic, frames and symbols | 26 | – |
| [Lee Pyramid Pentahedron Tower](https://www.thecubicle.com/products/lee-pyramid-pentahedron-tower-3x3) | `lee-pyramid-pentahedron-tower-3x3` | Skewb | 14 | yes |
| [Z Christmas Tree 3×2×1](https://www.thecubicle.com/products/z-christmas-tree-3x2x1) | `z-christmas-tree-3x2x1` | 1×2×3 | 6 | yes |
| [ShengShou Phoenix Cube](https://www.thecubicle.com/products/shengshou-phoenix-cube) | `shengshou-phoenix-cube` | Fisher Cube with curved cuts, three colours | 26 | yes |
| [Calvin's Horror Mirror 3×3](https://www.thecubicle.com/products/calvins-horror-mirror-3x3x3-cube) | `calvins-horror-mirror-3x3x3-cube` | mirror cube, its middle shifted (the shop's also has six colours that do not agree with its shape) | 26 | yes |
| [LimCube Hollow XO Cube](https://www.thecubicle.com/products/limcube-hollow-xo-cube) | `limcube-hollow-xo-cube` | Dino Cube inside a cube that stays | 12 + shell | – |
| [Meffert's Venus Cube](https://www.thecubicle.com/products/mefferts-venus-cube) | `mefferts-venus-cube` | puffed-up 3×3 with wavy cuts | 26 | – |

Sources: TheCubicle's pages above; the Twisty Puzzles Museum for the Bastinazo ([8981](https://www.twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=8981)), the tree
([6259](https://www.twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=6259)), the Phoenix (7813), the Hollow XO (9598), the pyramid (10441) and the Venus Cube
([2121](https://www.twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=2121)); SpeedCubeShop and [Puzzle Master](https://www.puzzlemaster.ca/browse/cubepuzzle/15789-gray-matter-3x3x3-bastinazo-cube-with-tiles-advance).

## Geometry

Half the cube is 1 and the middle layers lie between ±1/3, unless something else is said. The numbers come from points marked on photos, fitted together with the cameras.

- **Pandora.** On a side the cuts are the straight lines x + y = 1, from the middle of one edge to that of the next, and a square at ±0.5. A cut that a layer can turn on has to look the same all round
  its axis, and one that is a straight line on the side has the height 1 − √(r² − 1) at the distance r.
- **Phoenix.** The mechanism stands at 45°. All six cuts are one curve turned round their axes (distance from the axis : height): 0.93:0.507, 1.02:0.53, 1.27:0.72, 1.33:0.62, 1.42:0.60. The upright layers' lenses
  on top and the wings of the top layer come out of the same curve. A piece has one colour, by its layer.
- **Venus.** Each side is part of a ball of radius 5.63. The curve and the ball were fitted to every pixel of three pictures: 0.94:0.33, 1.02:0.398, 1.06:0.45, 1.18:0.233, 1.23:0.278, 1.36:0.535.
- **Super Triangle.** The two shades meet without a border. The way they lie differs from side to side.
- **Sloping Frame.** The frame is a square turned by 9.9°, half 0.723 outside and 0.598 inside.
- **Bastinazo.** Stickers 0.434 wide with a disc (radius 0.123), a square (half 0.115) or a diamond (0.107 to its sides).
- **Mirror Illusion.** The cube from the mechanism's centre: right 1.211, left 0.789, up 0.649, down 1.351, front 0.930, back 1.070. Eight pieces (seven that show, and the core) stand out to left 1.211, up 1.070, front 1.351.
- **Horror Mirror.** Layers of 9, 19 and 29 mm, 13, 19 and 25, and 17, 19 and 21. The shop's cube can also be solved by colour; turns alone lead from one solution to the other.
- **Hollow XO.** The hollow is a ball of radius 1.268, which opens as a round hole of 0.78 in each side; the parts inside are rounded to 1.256 and their petals lie level with the sides.
- **Pyramid.** Half a base edge is 1, the height 2.235 (95 mm to 85 mm). The four cuts stand at the angles of a cube's diagonals and meet √2/3 above the base.
- **Tree.** Half as wide as its lowest branches is 1. Tiers from the top, half widths: 0.113 to 0.440, 0.324 to 0.681, 0.548 to 1. Half as thick: 0.4.

New in the engine: stickers on stickers (`InkCell.level`), stickers cropped without a border (`crop`), parts of the body that do not hold its centre, and parts that stickers need not keep away from (`loose`).

## Scrambles

Real turns only, each listed and played. **None of the eleven needs algorithms**: no layer is ever in another's way, so all of them can turn in every position, also when the shape is gone (tested over
random walks of 60 turns), and random turns reach every state that turns can reach.

| | Turns | Pieces at home | Neighbours still together |
|---|---|---|---|
| the 3×3s | 30, Phoenix and mirrors 40 | 9% | 4% |
| Pyramid | 22 | 9% | 8% |
| Hollow XO | 30 | 16% | 9% |
| Tree | 24 | 27% | 28% |

Those are the values of chance for puzzles of so many pieces (40 scrambles each). The tree has only 192 states, 4 of which are solved up to how it is held; a scramble that ends in its shape is thrown away and made anew.

## Layover

The app's meshes over the photos (`tools/gridmods/layover.py`): only the camera is fitted, every pixel near the puzzle goes to the nearest of all the colours, plastic included, and Dice compares that with the model.
"Wrong" is the same model with its cuts shifted by 0.08. Pictures: `fit-out/gridmods/layover/<id>/`.

| Puzzle | Dice, photo by photo | Wrong |
|---|---|---|
| Pandora | 0.932, 0.931, 0.911 | 0.443, 0.551, 0.151 |
| Super Triangle | 0.873, 0.867, 0.807 | 0.686, 0.131, 0.797 |
| Mirror Illusion | 0.929, 0.898 | 0.867, 0.865 |
| Sloping Frame | 0.853, 0.896 | 0.763, 0.741 |
| Bastinazo | 0.894, 0.883 | 0.602, 0.540 |
| Pyramid | 0.951, 0.956 | 0.448, 0.506 |
| Tree | 0.928, 0.940 | 0.853, 0.798 |
| Phoenix | 0.973, 0.970 | 0.923, 0.918 |
| Horror Mirror | 0.939, 0.911 | 0.843, 0.817 |
| Hollow XO | 0.884, 0.915 | 0.478, 0.639 |
| Venus | 0.919, 0.908, 0.907 | 0.321, 0.410, 0.200 |

- **Phoenix:** colours change only from layer to layer, so its grooves count as well: the photo's dark lines lie 0.47% and 0.34% of the picture from the model's, against 1.22% and 1.0% from the wrong one's.
- **Horror Mirror:** the model had the six colours too, until all mirror and ghost puzzles became black and silver ([look](mirror-and-ghost-look.md)). The second photo shows the cube solved by colour, posed that way for the comparison.
- **Sloping Frame:** the photos show scrambled cubes, so only sticker against plastic counts. The second one is of the version with coloured frames (three solutions); its frames are left out.
- **Super Triangle:** the second number is the green side of the cube in its box, seen through plastic. The third is a sister cube in other colours whose black stickers can hardly be told from the plastic; its right side runs
  the other way and is left out.

## What is a guess

- **Sloping Frame:** no photo shows it solved. The outer colours follow from its two solutions; some of the inner ones are only the most likely that fit the photos.
- **Super Triangle:** which way the red and the white side's halves lie.
- **Pyramid:** which side is green and which red. Red is seen left of yellow, orange right of it.
- **Venus:** the ball of its sides (the fits give 4.6 to 6.4) and the colours of the sides no photo shows together.
- **Hollow XO:** the size of the holes in its parts, and how thick the shell is inside.
- **Tree:** where exactly the ring sits.
- Logos are left out.

## Not done

No solver ladder (`?rungs=1`).
