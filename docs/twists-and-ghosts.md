# Twisted cubes, DNA cubes, ghosts and the Pineapple

Nine puzzles from TheCubicle. The six shape mods with twisted sides or round cuts run on [`src/assorted`](../src/assorted) (`families/twists.ts`), the two ghosts and the Pineapple on
[`src/gridmods`](../src/gridmods) (`specs.ts`).

| Puzzle | `?puzzle=` | What it is | Pieces |
|---|---|---|---|
| [Eitan's Twist Cube](https://www.thecubicle.com/products/eitans-twist-cube) | `eitans-twist-cube` | A 3×3×3 twisted by a quarter turn between top and bottom | 26 |
| [Eitan's FisherTwist Cube](https://www.thecubicle.com/products/eitans-fishertwist-cube) | `eitans-fishertwist-cube` | The same body with its upright cuts at 45° | 26 |
| [LanLan Curvy Windmill Cube](https://www.thecubicle.com/products/lanlan-curvy-windmill-cube) | `lanlan-curvy-windmill-cube` | An Axis Cube whose cuts are parts of balls | 26 |
| [Ninja Ghost Cube](https://www.thecubicle.com/products/ninja-ghost-cube) | `ninja-ghost-cube` | A clear 3×3×3 whose layers stand askew | 26 |
| [Meffert's Ghost Hedgehog](https://www.thecubicle.com/products/mefferts-ghost-hedgehog) | `mefferts-ghost-hedgehog` | The same idea in a barrel, in one colour | 26 |
| [Tony Pineapple Cube](https://www.thecubicle.com/products/tony-pineapple-cube) | `tony-pineapple-cube` | A 5×5×5 ball with a 3×3 block standing out of every side | 98 |
| [MFJS DNA 3x3](https://www.thecubicle.com/products/mfjs-dna-3x3) | `mfjs-dna-3x3` | A metal-coated twisted 3×3×3 with layers of three thicknesses | 26 |
| [MFJS Fisher DNA Cube](https://www.thecubicle.com/products/mfjs-fisher-dna-cube) | `mfjs-fisher-dna-cube` | The same with its upright cuts at 45° | 26 |
| [MFJS Windmill DNA Cube](https://www.thecubicle.com/products/mfjs-windmill-dna-cube) | `mfjs-windmill-dna-cube` | The same with its upright cuts at 30° | 26 |

## Who made them, and where the photos come from

TheCubicle's product photos, and the museum of twistypuzzles.com for more sides:

- **Twist Cube** ([1850](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=1850)) and **FisherTwist** ([1851](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=1851)): Adam G. Cowan's
  Twister design of 2008, Eitan Cher's versions of 2009, mass-produced by Calvin's Puzzle.
- **Curvy Windmill** ([6429](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=6429)): the Spax Cube by Troy Robinson with Michael Beach, made by LanLan. Only one of the museum's photos shows LanLan's.
- **Ghost Cube** ([1946](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=1946)): Adam G. Cowan, 2008. Meffert's cube and Ninja's have the same cuts: the shape fitted to Meffert's lies exactly on
  the shop's photo of the Ninja.
- **Ghost Hedgehog** ([5086](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=5086)): Benjy Oliver's Ghost Barrel 2. 59 mm across, 60 mm high.
- **Pineapple** ([7134](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=7134)): Tony Fisher, made by Calvin's Puzzle in 2018.
- **DNA cubes** ([8134](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=8134), [7765](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=7765),
  [7796](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=7796)): MoYu's classroom series MFJS. All are 56 mm.

## Shape

Lengths are in halves of the body's height or width. Every number stands in one place: `TWISTS` and `CURVY` in `twists.ts`, `GHOSTS` and `PINEAPPLE` in `specs.ts`.

- **Twisted sides.** Every level is a square, turned by 90° from the bottom to the top; the sides are the surface through all of them. The level cuts are flat, the upright ones too, so the lines on the
  sides bend.
- **Eitan's cubes** have cuts 0.34 and 0.35 from the middle.
- **The DNA cubes** have cuts 0.335 from the mechanism's centre, which stands 0.21 to 0.22 above the body's middle: a thin layer on top, a thick one below. So no two kinds of pieces are alike.
- **Curvy Windmill.** The mechanism is turned by 60° about a diagonal, as in an Axis Cube. Each cut is a part of a ball of radius 2.4, 0.3 from the middle where it is nearest.
- **Ghosts.** The mechanism is tilted freely in the body, and its three layers are turned against each other: by 26.7° and 27.7° in the cube, by 26.0° and 31.4° in the barrel. The cuts are 0.34 and 0.329 from the
  middle. The fit found the mechanism's centre within 0.02 of the body's middle, so it is put exactly there. For the barrel photos of both ends were needed: from one side a layer's angle stays open.
- **Pineapple.** Layers of 0.327 and a ball of radius 0.991. The centre pieces are blocks, all others a part of the ball. Ball pieces between two sides have both colours.

## Turns and scrambles

- `U D F B R L` and the middle layers `M E S`; on the Pineapple also the second layers `2U`, `2R` and so on.
- `U`, `D` and `E` alone change nothing to see on the solved DNA cubes: they are square on every level and have no stickers. The app still says "Solved" then, and rightly so.
- On the ghosts nothing but the three askew layers turns at first. `u` and `e` line two of them up with the third (`u' e'`); every scramble begins with these turns, and they are listed with the others.
- **No algorithms are needed.** Once lined up, no turn of these nine puzzles ever blocks another, so random turns reach everything that the puzzle can reach. Measured over many scrambles, as the share
  of neighbouring pieces that still sit together:

| Puzzle | Turns | Still together | After four times the turns |
|---|---|---|---|
| Six on `src/assorted` | 25 | 5% | |
| Ninja Ghost Cube | 42 | 2.4% | 2.2% |
| Ghost Hedgehog | 42 | 2.6% | 2.4% |
| Pineapple | 80 | 4.0% | 4.2% |

## Layover

The app's final meshes over the photos; only the camera is fitted. "Moved" is the same model with every cut in a wrong place, with a camera of its own.

| Puzzle | Photo | Dice | Moved |
|---|---|---|---|
| Twist Cube | TheCubicle, left cube | 0.884 | 0.849 |
| | TheCubicle, blue plastic | 0.879 | 0.845 |
| FisherTwist | TheCubicle, left cube | 0.887 | 0.832 |
| | museum 1851, photo 5 | 0.860 | 0.798 |
| | TheCubicle, blue plastic | 0.911 | 0.822 |
| Curvy Windmill | museum 6429, photo 13 | 0.910 | 0.877 |
| | TheCubicle | 0.906 | 0.877 |
| Ninja Ghost Cube | TheCubicle | 0.884 | 0.848 |
| | museum 1946, photo 3 (Meffert's) | 0.884 | 0.814 |
| | museum 1946, photo 5 (Meffert's, other corner) | 0.875 | 0.827 |
| Ghost Hedgehog | museum 5086, photo 1 | 0.927 | 0.850 |
| | museum 5086, photo 2 (other end) | 0.944 | 0.865 |
| | museum 5086, photo 5 (gold) | 0.877 | 0.879 |
| Pineapple | museum 7134, photo 1 | 0.997 | 0.993 |
| | museum 7134, photo 2 (other side) | 0.993 | 0.986 |
| DNA 3x3 | museum 8134, photo 1 | 0.952 | 0.908 |
| | TheCubicle | 0.893 | 0.843 |
| Fisher DNA | museum 7765, photo 1 | 0.925 | 0.874 |
| | TheCubicle | 0.908 | 0.862 |
| Windmill DNA | museum 7796, photo 1 | 0.917 | 0.883 |
| | TheCubicle | 0.960 | 0.865 |

- The DNA cubes have no stickers and one colour. Their Dice is per piece: the photo is divided along its dark and bright lines (`tools/assorted/pieces.py`), the same way for the right and the moved model.
- The Pineapple's Dice compares colours, which say little about the cuts. Its seams do: the photos' dark lines lie 0.69% and 0.50% of the picture from the model's, against 1.72% and 0.78% for the moved one.
- The gold Hedgehog's thin grooves mirror the room, so that photo does not tell the two models apart; the other two do.
- A third, dark photo of the Twist Cube (museum 1850, photo 5) reaches only 0.695: its stickers can hardly be told from the plastic. The drawn lines lie right.

## Guesses

- **Ninja Ghost Cube:** the shop shows three sides. The stickers on the other three are coloured so that neighbours differ. The museum's photo of Meffert's fixes their shapes.
- **Curvy Windmill:** the colours of the three sides out of sight (orange, white, green) follow the usual scheme.
- **Ghost Hedgehog:** the shop sold several colours; the model is the yellow one on black.
- **DNA 3x3:** the run of colours is matched by eye.

## Limits

- The models show the clear plastic of the Ninja without the mechanism inside.
- None of the nine has a solver ladder yet.

## Tools

`tools/assorted/layover.gen.ts`, `lay.py` and `pieces.py` for the first six, `tools/gridmods/export.gen.ts` and `layover.py` for the other three. Overlays are written to `fit-out/`.
