# VeryPuzzle Clover Octahedron Fragmentation

Interactive 3D simulator at `?puzzle=clover-octahedron-fragmentation` (library group *Edge-Turning Octahedra*). Code in
`src/cloveroct/`, tests in `tests/cloveroct/`, fitting, search and layover tools in `tools/cloveroct/`.

## 1. The real puzzle

| Fact | Source |
| --- | --- |
| VeryPuzzle; black with stickers, or transparent without; two turning places on each edge; the extra cuts let it shape-shift and jumble | [TheCubicle](https://www.thecubicle.com/products/verypuzzle-clover-octahedron-fragmentation), listed since October 2018 |
| 八面体三叶草碎片, 120 x 120 x 100 mm, 335 g; photos solved, turned and jumbled | [ZiiCube](https://www.ziicube.com/VP-Clover-Octahedron-Fragmentation) |
| Edge 120 mm (the plain Clover Octahedron) | [Cubezz](https://cubezz.com/Buy-5399-VeryPuzzle+Clover+Octahedron+Twisty+Puzzle+Toy.html) |
| Every disc moves 20 pieces instead of 8. On the plain puzzle the angle between the two turns of an edge equals the one between turns opposite each other round a corner | TwistyPuzzles museum, entry 8117 (read only as a search result: the site refuses automated visits) |
| Turned on video | [tutorial](https://www.youtube.com/watch?v=J6qCNIchLio), [unboxing](https://www.youtube.com/watch?v=I3H2TiXX9PU) |

Not this puzzle: VeryPuzzle's plain Clover Octahedron and LanLan's Clover Octahedron Cube. Photos are in the gitignored
`dev-assets/cloveroct/photos/`.

## 2. Model

Units: the octahedron `|x| + |y| + |z| <= 1`. All constants are in `src/cloveroct/config.ts`.

- **24 axes**, two per edge, each 22.5° from the direction of its vertex. That makes eight evenly spaced axes round each of
  the three equators, which is the museum's statement about equal angles. Left free in the fit it came out at 22.51°.
- **One cone per axis** (half angle 0.583 rad = 33.4°, tip 0.14 out from the centre). A disc is what lies inside. Spheres fit worse.
- A disc overlaps four others: two at 45° on its equator, and two at 31.4° at its own vertex.
- **The extra cuts** are not free parameters. Each is the cone a neighbouring disc cuts by after some disc was turned 94.5°,
  132.7° or 180°. Together they explain every groove on the photographed faces.
- **290 pieces, 416 stickers, 52 on each face**, listed in `pieces.ts`: 6 tips, 24 edge tips, 24 petals, 48 slivers, 24 kites,
  24 horns, 24 saddles, 24 leaf bars, 48 leaf tips, 12 lens bars, 24 lens tips and 8 face centres. A disc carries 20
  of them, the published number, which was not used to build the model.
- The centres are in no disc and never move.

## 3. Turning

- Every turn except a full one leaves the octahedron. A disc can turn when no piece crosses its cone.
- From solved a disc stops at 94.5°, 132.7° and 180° either way. 180° keeps both neighbours on the equator free; the
  others free one neighbour beside it, which the plain puzzle could not do. More stops appear once it is jumbled.
- **Notation:** `UF` is the disc on the edge from U to F, near U; `FU` is near F. `UF` = half a turn, `UF+`/`UF-` = to the next stop
  clockwise/anticlockwise, `UF2+` = to the second.
- The simulator turns from stop to stop. It does not let you leave a disc at an angle in between.

## 4. Scramble

**Where pieces can go** (`reach.gen.ts`: one piece at a time, under every stop angle the puzzle offers)

| Pieces | Can change places? |
| --- | --- |
| 8 centres | never, they are in no disc |
| 24 horns | never: only their own disc ever carries them, so they turn on the spot. At most 12 can be turned at once, two of the four round a vertex (`horns.gen.ts`) |
| petals, saddles | with the one straight across their vertex |
| tips, edge tips, slivers, kites, leaves, lenses | with many others |

**Steps** (`src/cloveroct/scramble.ts`)

1. Every vertex gets one algorithm that sends its petals, slivers and kites across (28 or 29 turns) and one for its
   saddles and leaves (16 to 22), in random order.
2. Those carry whole groups along. More algorithms follow, each chosen with the side it is played from to part the most
   neighbours still together and to take the most pieces from home for its length. They stop when every kind of pair is down to its limit (`PAIRS`).
3. The shared jumbling walk (`src/puzzle/jumble.ts`), 60 to 160 turns, until the shape is broken up on all eight sides, 12
   horns are turned and hardly any piece has wandered home.

All 24 algorithms start and end in the octahedron. They were found on the engine (`search.gen.ts`, and `deep.gen.ts` for the longer ones), as
no published ones turned up.

**Leaves and lenses** are the ovals on the ridges: a bar with a tip on either side. They hold together stubbornly. Turning at random first
took a tip off a leaf after 123 turns and off a lens after 50 (`bonds.gen.ts`), and the second version of this scramble never did: its one average
over all neighbours hid that. The leaf split takes 29 turns for two tips, the best any search found, so it makes up a good third of the scramble.

| | First version (12 scrambles) | Now (60) |
| --- | --- | --- |
| Turns | 228 to 285 | 1335 to 1564 |
| Before the walk: pieces that can move but are in place | about 70 % | 5 % |
| Before the walk: stickers on their own face (chance alone: 12.5 %) | 67 % | 18 % |
| At the end, still in place: petals, slivers, kites, saddles | 14 % (saddles 31 %) | under 1 % |
| At the end, still in place: leaves | 31 % | 2 to 8 % |
| Calmest side: stickers on pieces out of shape | 45 to 56 % | 50 to 64 % |

Solved neighbours still together at the end, of each kind:

| Leaf bar and tip | Lens bar and tip | Kite and sliver | Petal and sliver | Petal and kite | Saddle and leaf bar | Tip and edge tip |
| --- | --- | --- | --- | --- | --- | --- |
| 25 % | 2 % | 12 % | 18 % | 6 % | 48 % | 3 % |

The largest chunk still in one frame is 25 to 31 % of the pieces, as before. It cannot get much smaller: the centres and the 12 horns that
cannot be turned are always in it. A scramble took 0.3 to 4.1 s with six being made at once, and runs in a worker.

## 5. Photo layover

`python tools/cloveroct/layover.py` renders the app's own meshes through a camera fitted to each photo and compares sticker areas.

| Photo | Used for the fit | Dice | Stickers, model / photo |
| --- | --- | --- | --- |
| ZiiCube 01 | yes | 0.900 | 208 / 192 |
| ZiiCube 02 | yes | 0.871 | 208 / 172 |
| ZiiCube 03 | yes | 0.903 | 208 / 206 |
| ZiiCube 05 | yes | 0.900 | 208 / 184 |
| ZiiCube 11, two discs turned | no | 0.878 | 203 / 183 |
| TheCubicle, black | no | 0.853 | 149 / 138 |

For the last two only the camera was fitted. The photo counts are lower where small stickers on steep sides run together.

By family, lowest to highest over the six photos: centre 0.94 to 0.98, petal 0.93 to 0.95, saddle 0.86 to 0.93, horn 0.78 to 0.87,
kite 0.76 to 0.85, sliver 0.75 to 0.82, leaf bar 0.74 to 0.85, leaf tip 0.75 to 0.85, edge tip 0.72 to 0.83, tip 0.72 to 0.86,
lens tip 0.70 to 0.80, lens bar 0.71 to 0.78. The smallest stickers are a few pixels wide, so one pixel costs them most.

Controls (`controls.py`), same cameras with a wrong model:

| Model | ZiiCube 03 | TheCubicle | ZiiCube 11 |
| --- | --- | --- | --- |
| fitted | 0.903 | 0.853 | 0.878 |
| cone 3 % narrower | 0.819 | 0.797 | 0.817 |
| tip of the cone 11 % further out | 0.839 | 0.811 | 0.833 |

A cone 3 % wider, or a tip 14 % nearer the centre, cuts the horn's sticker in two, which no photo shows.

## 6. Guesses

- The depth of the inside: no photo shows where the pieces end, so they end at a ball of radius 0.45.
- The border is 1.05 mm everywhere. The photos give 0.97 mm at cuts and 1.22 mm at ridges.
- The year 2018 is that of the shop listing.

## 7. Tools

`cams.py` (corner picks and cameras), `border_fit.py` (the final fit, on sticker borders; it builds on `final_fit.py`, `full.py`, `ex.py`, `scan.py`,
`joint.py`, `ov.py` and `fit_main.py`), `turned.py` and `part.py` (which turns ZiiCube 11 shows), `layover.py`, `controls.py`. On the engine:
`cover`, `explore`, `reach`, `horns`, `orbits`, `search` (with `kinds.py`), `deep`, `shrink`, `bonds`, `mixing`, `build`, `render` and `favicon` `.gen.ts`, run with
`npx vitest run --disable-console-intercept -c tools/cloveroct/vitest.config.ts <name>`.
