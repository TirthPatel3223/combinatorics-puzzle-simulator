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

1. 14 algorithms from random sides (48 symmetries), forwards or backwards. All seven return to the octahedron with pieces
   moved: tips, edge tips, lenses, leaves and saddles. They were found on the engine (`search.gen.ts`), as no published
   ones turned up.
2. The shared jumbling walk (`src/puzzle/jumble.ts`), at least 60 turns, until all eight sides are broken up.

Over 48 scrambles: 228 to 288 turns; the largest chunk still in one frame is 25 to 31 % of the pieces; on the calmest side at
least 45 % of the stickers are on pieces out of shape. It takes 40 to 610 ms and runs in a worker.

The search found no algorithm that returns to the octahedron with petals, slivers, kites or horns in other places. Whether one exists
is open. The walk does move them: about 15 % of petals, slivers and kites and half of the horns are still in their own place at the end.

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
`cover`, `explore`, `search` (with `kinds.py`), `mixing`, `build`, `render` and `favicon` `.gen.ts`, run with
`npx vitest run --disable-console-intercept -c tools/cloveroct/vitest.config.ts <name>`.
