# Duo cubes

Five shape mods of a cubic 3×3×5 from HKNowStore's list: four by Wu Zhe (sold as Zhecube) and one by A J Lu. They run on `src/gridmods`.

Code: `src/gridmods/duos.ts` (shapes), `src/gridmods/reopen.ts` (scrambles). Tests: `tests/gridmods/duos.test.ts`. Tools: `tools/duo/`.
The older [MF8 Duo Axis Cube](duo-axis-cube.md) has its own engine: there all twelve edges are cut, here eight.

## Sources

| Puzzle | What it established | Source |
| --- | --- | --- |
| Duo Axis Cube II | photos, 60 mm | [CubeIn](https://cubein.cn/products/zhecube-duo-axis-ii-wu-zhe-3d-printed-twisty-puzzle) |
| Duo Trapezoid Edge Cube | photos | [CubeIn](https://cubein.cn/products/zhecube-duo-trapezoid-edge-cube-3d-printed-puzzle) |
| Duo Slice Cube | photos, 60 mm | [CubeIn](https://cubein.cn/products/zhecube-duo-slice-cube) |
| Duo Hexagonal Cylinder | photos, 57 × 57 × 60 mm, cube4you 3×3×5 core | [CubeIn](https://cubein.cn/products/duo-hexagonal-cylinder) |
| Duo Ghost Cube | one photo; "a cubic 3x3x5 scrambled and transformed back into cubic shape", solved in mid-turn | [TwistyPuzzles museum, item 5316](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=5316) |
| all | how to scramble and open a Duo Axis | [twistypuzzling's tutorial](https://www.youtube.com/watch?v=I5yzV5Qe3UY) |

The photos are other people's and are not in the repository; they lie in `dev-assets/duo/photos/` (gitignored).

## Geometry

Half the cube is 1; red = +x, white = +y, green = +z. The core is cut 10.3 mm from the middle (3×3×3) and 20.5 mm (half layers). Those two numbers, read off all photos, fit the 60 mm cubes and the 57 mm cylinder alike.

| Puzzle | Core's axes | Half layers across | Layers askew |
| --- | --- | --- | --- |
| Axis II | (1,−2,2)/3, (2,2,1)/3, (−2,1,2)/3 | the third | none |
| Slice | (½,√½,½), (√½,0,−√½), (−½,√½,−½) | the second | none |
| Trapezoid Edge | outer layers (0,1,0), (√½,0,√½), (√½,0,−√½) | the first | the middle one by 45° about the second |
| Cylinder | 54.7° from upright, at 0°, 120°, 240° round it | the third | none |
| Ghost | tilt fitted to the photo | the main axis (a guess) | the outer ones, by −33.9° and 30.8° |

- Every corner and eight edges are cut in halves. On Axis II and the Cylinder all halves lie flat when solved, so the half layers turn at once. On Slice all eight cut edges lie the wrong way round, on Trapezoid Edge six of them.
- On the Cylinder both halves of a piece have the same colour: the two tips on the axis, all middles and the ring of six edges are red, the rest blue.

How it was measured: cameras from the cube's outline or marked corners, then the tilt, the cut and the resting angles fitted to all sides at once (`fit.py`), then for every cell the axis along which the photo shows a cut (`splits.py`), then everything together (`refine.py`). `cylinder.py` and `cylinder2.py` do the same for the cylinder.

## Guesses

1. **Two grooves.** On Wu's puzzles two more edges look cut. A cube4you 3×3×5 has eight cut edges and four solid ones, so these are built as solid pieces with a groove. The photos do not settle it: the white puzzles show the same rounded rims at real cuts, and in no photo have the two halves of such an edge come apart. One thing speaks for real cuts: on the MF8 Duo Axis all twelve edges do come apart. If Wu's puzzles are like that, they have two more loose halves than these models, and the middle layer can part them.
2. **Half of the Ghost.** Only three sides were photographed. The cuts of three corners and five edges on the other sides are filled in, so that turns can reach the state. Of the 27 ways to cut the three corners exactly nine can be reached, as the 3×3×3's corner law says. Which axis has the half layers cannot be seen either.
3. The back of the Ghost has the front's red.

## Turns

- `U D R L F B` and `M E S` turn whole layers; small letters line up a layer that stands askew.
- `1F` is the outer half of the front layer and `2F` the inner one (other letters where the core lies differently).
- A half layer turns only while no half and no solid edge lies across its cut. The core decides that, not only the outside: on a mod a corner can be so short that it would seem to pass (`Piece.reach`).

## Scrambles

Whole layers alone never part two halves, and the first quarter turn of a side shuts the half layers. So a scramble goes in four rounds, all of it real turns, listed and played one by one:

1. Line up what stands askew.
2. Five turns of whole layers, then the shortest way to lay everything flat again. That way is searched each time: the first half of the two-phase method for the 3×3×3, with the four solid edges in the place of the middle layer's (126,720 edge and 2,187 corner arrangements).
3. Twelve turns of half layers and half turns of the sides, which part the halves and keep them flat.
4. After the last round 18 turns of whole layers, which shut the half layers again.

Over 200 scrambles of each puzzle (`npx vite-node tools/duo/mixing.gen.ts`): between 11.6% and 12.6% of the halves are beside their old partner (12.5% by chance), a scramble has 76 to 85 turns on average and 101 at most, and it takes a few milliseconds after about 0.1 s for the search tables.

## Layover check

The app's own meshes over the photos, as Dice of the sticker areas. "Wrong" has every cut moved by 0.08 (2.4 mm) and its own best camera.

| Photo | Right | Wrong |
| --- | --- | --- |
| Axis II 01 | 0.91 | 0.80 |
| Axis II 02 | 0.94 | 0.80 |
| Axis II 03 | 0.92 | 0.80 |
| Axis II 07 | 0.87 | 0.81 |
| Axis II 08 | 0.87 | 0.80 |
| Slice 05 | 0.85 | 0.77 |
| Slice 07 | 0.89 | 0.76 |
| Slice 10 | 0.85 | 0.80 |
| Slice 09 | 0.89 | 0.77 |
| Trapezoid Edge 00 | 0.94 | 0.80 |
| Trapezoid Edge 03 | 0.95 | 0.82 |
| Ghost 01 | 0.94 | 0.80 |
| Cylinder 00 | 0.90 | 0.77 |
| Cylinder 01 | 0.93 | 0.85 |
| Cylinder 02 | 0.92 | 0.81 |

The Ghost has only one photo. `python tools/gridmods/layover.py <id>` repeats this once `tools/gridmods/export.gen.ts` has written the meshes.
