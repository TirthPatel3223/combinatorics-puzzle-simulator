# Eleven 3×3 oddities from TheCubicle: walls, blades and a snail

Calvin's six wall cubes, DianSheng's Blade and Shield, Calvin's Bai-Niao-Chao-Feng Fisher Cube, the Lefun Centrosphere and the FanXin Nautilus. The first eight run on the engine of the
[N×N mods](gridmods.md) (`src/gridmods/walls.ts`), the last three on [`src/assorted`](assorted.md) (`families/birds.ts`, `cage.ts`, `shells.ts`).

| Puzzle | `?puzzle=` | Pieces | What it is |
|---|---|---|---|
| [Calvin's Fisher Wall Cube I](https://www.thecubicle.com/products/calvins-fisher-wall-cube-i) | `calvins-fisher-wall-cube-i` | 26 | top and bottom of a Fisher cube, plain middle |
| [Calvin's Fisher Wall Cube II](https://www.thecubicle.com/products/calvins-fisher-wall-cube-ii) | `calvins-fisher-wall-cube-ii` | 26 | plain top and bottom, middle of a Fisher cube |
| [Calvin's Fisher Wall Cube III](https://www.thecubicle.com/products/calvins-fisher-wall-cube-iii) | `calvins-fisher-wall-cube-iii` | 26 | Fisher top and bottom, windmill middle |
| [Calvin's Windmill Wall Cube I](https://www.thecubicle.com/products/calvins-windmill-wall-cube-i) | `calvins-windmill-wall-cube-i` | 26 | windmill top and bottom, plain middle |
| [Calvin's Windmill Wall Cube II](https://www.thecubicle.com/products/calvins-windmill-wall-cube-ii) | `calvins-windmill-wall-cube-ii` | 26 | plain top and bottom, windmill middle |
| [Calvin's Windmill Wall Cube III](https://www.thecubicle.com/products/calvins-windmill-wall-cube-iii) | `calvins-windmill-wall-cube-iii` | 26 | windmill top and bottom, Fisher middle |
| [Calvin's Bai-Niao-Chao-Feng Fisher Cube](https://www.thecubicle.com/products/calvins-bao-niao-chao-feng-fisher-cube) | `calvins-bao-niao-chao-feng-fisher-cube` | 26 | a Fisher cube whose six cuts are all bent |
| [Lefun Deformed 3x3 Centrosphere](https://www.thecubicle.com/products/lefun-deformed-3x3-centrosphere) | `lefun-deformed-3x3-centrosphere` | 26 | a ball in a cube-shaped frame |
| [DianSheng Blade Cube](https://www.thecubicle.com/products/diansheng-blade-cube) | `diansheng-blade-cube` | 26 | a 3×3 in a slanted body with two sharp tips |
| [DianSheng Shield Cube](https://www.thecubicle.com/products/diansheng-shield-cube) | `diansheng-shield-cube` | 26 | a 3×3 on its corner in a flat six-sided prism |
| [FanXin Nautilus Cube](https://www.thecubicle.com/products/fanxin-nautilus-cube) | `fanxin-nautilus-cube` | 21 + hub | a shell of three layers with seven wedges each |

## What turns

- **Wall cubes.** Solved, only the three level layers turn: the cuts of the outer and the middle layers stand at different angles, so nothing upright runs straight through. Once the middle layer has turned by that angle, the
  puzzle is a 3×3 all of whose nine layers turn, always. The solved shape is a position half-way through a turn.
- **Blade, Shield, Bai-Niao, Centrosphere.** A 3×3 inside, nine layers of 90°, nothing ever blocks. The first three change shape; the Centrosphere does not.
- **Nautilus.** Not a 3×3 but a relative of the Square-1. Each layer has wedges of 20, 30, 40, 50, 60, 70 and 90° and turns in steps of 10°. Where an edge runs straight across the axis in all three layers at once, half the
  shell turns over (`S`): the halves of the top and the bottom layer change places upside down, the half of the middle layer turns over where it is. Solved, there are two such lines, at 20/200° and at 90/270° from the mouth.
  `U3` is a turn by 30°. The hub is a small black hexagon; half of it goes with the slice.

## Scrambles

Every move is a real one from the solved puzzle, listed and played one by one; undoing them solves it.

- **Wall cubes:** first the part turn of the middle layer that frees the rest, then 40 random turns. Without that first turn only level layers would ever move.
- **Blade, Shield, Bai-Niao:** 40 random turns; **Centrosphere:** 25, as on a 3×3.
- **Nautilus:** turning at random is not enough here. Positions of the layers aside it has 1956 arrangements, the farthest 13 half turns away. After an even number of half turns the middle layer is always in its
  solved order, and a random walk is still 0.12 (total variation) off an even spread after 100 half turns. So the scramble draws one of the arrangements that are at least three half turns away, all alike, and plays a random
  way there of 12 or 13 half turns; at the end every layer gets a random turn (`families/coilwalk.ts`). In the middle layer 20–90, 30–40 and 50–60 can never be parted.

| | Neighbours still joined | Four times as long |
|---|---|---|
| Wall cubes | 2.2 to 3.1% | 2.1 to 2.9% |
| Blade, Shield | 3.7%, 4.0% | 4.1%, 4.4% |
| Bai-Niao, Centrosphere | 4%, 5% | |
| Nautilus | 10% (22% with a plain random walk) | |

60 scrambles each on the wall cubes, Blade and Shield, 100 on Bai-Niao and Centrosphere, 300 on the Nautilus.

## Geometry

Half the cube is 1.

| Puzzle | Numbers | From |
|---|---|---|
| Wall cubes | layers 2/3; Fisher cuts at 45°, windmill cuts at 30° | fitted |
| Blade | six planes 0.97 from the middle, square to six of the eight long diagonals; layers 2/3 | fitted |
| Shield | six sides √2 from a long diagonal, ends at ±0.975; layers 2/3 | fitted |
| Bai-Niao | one profile turned about each axis: 0.513 from the middle at 0.89, a ridge of 0.706 at 1.225, 0.57 outside | read off three flattened faces, then fitted (`tools/assorted/birdfit.py`) |
| Centrosphere | ball 0.92, windows 0.813, cuts through the ball at 0.254 | fitted to three photos one by one; they agree to 0.02 (`cagefit.py`) |
| Nautilus | the radius doubles in one full turn; 1.02 thick, middle layer 0.226 | four photos (`coilfit.py`); the museum's 60 × 95 mm |

On the Bai-Niao the ridge ends at the top edge: that is where the four leaves come to a point. On the Centrosphere the frame is cut in the middle, the ball at ±0.254; the edge pieces reach under the frame.

## Layover

The app's meshes over the photos; only the camera is fitted. "Moved" is the same model with its cuts in the wrong place. Pictures: `fit-out/gridmods/layover/<id>/` for the first eight, `fit-out/<id>/` for the last three.

| Puzzle | Dice, photo by photo | Moved |
|---|---|---|
| Fisher Wall I | 0.894, 0.897, 0.938, 0.920 | 0.816, 0.835, 0.859, 0.833 |
| Fisher Wall II | 0.906, 0.914, 0.960, 0.927, 0.944 | 0.843, 0.853, 0.883, 0.872, 0.883 |
| Fisher Wall III | 0.897, 0.914 | 0.812, 0.851 |
| Windmill Wall I | 0.880, 0.902 | 0.822, 0.855 |
| Windmill Wall II | 0.918, 0.928 | 0.853, 0.881 |
| Windmill Wall III | 0.897, 0.921 | 0.825, 0.867 |
| Bai-Niao | 0.902, 0.906, 0.888 | 0.841, 0.832, 0.818 |
| Centrosphere | 0.973, 0.968, 0.889, 0.940; copy 0.797 | 0.971, 0.966, 0.820, 0.937; 0.758 |
| Blade | 0.943, 0.920, 0.927 | 0.874, 0.875, 0.853 |
| Shield | 0.937, 0.954 | 0.832, 0.851 |
| Nautilus | 0.846, 0.899, 0.896, 0.898 | 0.615, 0.621, 0.675, 0.714 |

- **Fisher Wall III and all Windmill Walls** have one source each: the two cubes, black and white, in TheCubicle's picture. They are two objects seen by one camera.
- **Centrosphere.** It has no stickers, and on the solved puzzle a side is one colour, so the score hardly notices the cuts. The third photo, in a pattern (`M2 E2 S2`), does: 0.889 against 0.820. The dark lines agree on 0.50, 0.50, 0.50
  and 0.35 of their length (moved: 0.41, 0.38, 0.46, 0.29). The shop's photo was not used in the fit. The fifth is another maker's copy in the same pattern.
- **Nautilus.** Stickerless too, but every wedge has its colour. The first photo is just under 0.85. A fit without the shop's photo, the fourth, gives the same radii.

### Photos

- **Every puzzle:** TheCubicle's own photos.
- **The TwistyPuzzles museum:** [no. 3287](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=3287) (Fisher Wall I: "Fisher Cutter Cube", Miguel Monedero, 2012), [no. 2215](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=2215)
  (Fisher Wall II: "Cutter Cube", Rick Mazzante, 2006), [no. 7813](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=7813) (Bai-Niao, ShengShou 2019, stickered by Calvin's),
  [no. 8202](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=8202) (Centrosphere, LeFun 2018; the original, [no. 6132](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=6132), is by Guan Yang).
- **For facts only:** [no. 1643](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=1643) (Blade: "Trigonal Trapezohedron 3x3x3", Andreas Nortmann, 2009) and
  [no. 2041](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=2041) (Nautilus: "Rainbow Nautilus", Tim Selkirk, Meffert's 2009, with its size).
- **Blade:** CuberKart, and an older photo of TheCubicle's. **Shield:** Labyrinth. **Nautilus:** three photos by KewbzUK.

## What is a guess

- **Hidden colours.** Sides that no photo shows follow the usual pairs. The sixth side of the Shield, orange, is seen on no photo of this version.
- **Blade:** two colour orders are sold. The model has CuberKart's: yellow, grey and green round one tip, white, red and blue round the other. TheCubicle's main photo has grey where that has yellow.
- **Nautilus:** the back and the inside of the shell are drawn as the front; the hub's height is judged by eye.
- **Centrosphere:** the raised pattern on the real frame is drawn as plain panels, 0.018 deep.
- The makers' logos are left out.

## Not done

No solver ladder (`?rungs=1`).

## Tools

`tools/gridmods/walls.py` lists the photos of the first eight and sets the first cameras; the rest as told in [gridmods.md](gridmods.md). For the last three: `tools/assorted/layover.gen.ts`, then `lay.py`; cameras and photos are
in `tools/assorted/photos.json`. The photos are in `dev-assets/walls11` and not in the repository.
