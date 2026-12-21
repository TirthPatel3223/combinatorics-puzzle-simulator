# Pyraminx

A corner-turning tetrahedron: four corners that each turn a third of a revolution, each with a small tip that also turns on its own. The simulator lives in `src/pyraminx/`, the tab is `?puzzle=pyraminx`.

**Which puzzle.** Uwe Meffert's Pyraminx in its stickered black version, the one photographed by cubemeister.com with the Meffert's logo on a tip. It is *not* the Halpern-Meier Pyramid or Jing's Pyraminx (edge-turning), not the Master or Professor Pyraminx (more layers), and not the LimCube Discrete Pyraminx, which has its own tab. Modern speedcube Pyraminxes turn the same way; only their shapes and finish differ.

## Settled

| fact | source |
|---|---|
| Invented by Uwe Mèffert (about 1970–71), European patent EP 42695 granted 30 December 1981, introduced by Tomy in 1981 | [Jaap's Puzzle Page](https://www.jaapsch.net/puzzles/pyraminx.htm); [Wikipedia](https://en.wikipedia.org/wiki/Pyraminx) |
| 4 tips, 4 axial pieces, 6 edges; 36 stickers, 9 per face | Wikipedia; counted on the photos |
| 933,120 positions without the tips, at most 11 turns from solved, times 81 with the tips | Jaap's table, reproduced exactly by the engine (`tests/pyraminx/scramble.test.ts`) |
| WCA notation `U L R B` (layers), `u l r b` (tips), clockwise seen from the corner; colours F green, D yellow, L red, R blue; random-state scrambles with 11 layer turns plus tips, at least 6 turns from solved | [TNoodle `PyraminxPuzzle.java`](https://github.com/thewca/tnoodle-lib/blob/master/scrambles/src/main/java/org/worldcubeassociation/tnoodle/puzzle/PyraminxPuzzle.java) |
| Colour handedness | Two photos show the same logo tip with its yellow sticker beside blue in one and red in the other, which fixes the order round that corner as blue, red, yellow clockwise: the same handedness as the WCA scheme |

**Size.** About 98 mm along an edge. No source gives the original's edge in millimetres: Jim Storer's page gives 4 inches for the Tomy release, and Twisty Puzzles lists 96 mm and 98 mm for later versions. It only sets the millimetre scale of the margins below.

## Frame

y up, z to the front, x to the right. Vertex U is on top, L front left, R front right, B at the back; face D is underneath and F faces the viewer. The model's unit is the inradius: a face plane is `n·x = 1`, a vertex is 3 from the centre, the altitude is 4.

## Cuts

Two planes across each vertex's axis: the **tip cut** at a fraction of the altitude below the vertex, and the **layer cut** further down. The cells they leave are 4 tips, 4 axial pieces, 6 edges and a core, 15 in all; `tests/pyraminx/engine.test.ts` tries all 81 combinations.

**Fit.** Seven photos, each looking at an edge so that two faces show (14 faces).

1. `tools/pyraminx/rectify.py` fits a pinhole camera to the puzzle's outline only (the four silhouette lines) and flattens each face to an equilateral triangle. Corner residual 0.7–3.0 px on photos about 1800 px wide.
2. `tools/pyraminx/fit.py` fits six numbers (the two cut depths, the margin from a cut, the margin from the outer edge and two sticker corner radii) to the sticker masks of two photos; the other five are held out.

With both depths free they come out at **0.332 and 0.662** of the altitude, with a sharp peak (moving either by 0.02 costs 0.015–0.03 of mean Dice). The model uses exactly **1/3 and 2/3**: nine equal triangles on a face. Exact thirds score 0.938 against 0.945 free.

**The rounded edges matter.** The first pass fitted a sharp tetrahedron to the outline and got a tip depth of 0.318 and stickers that sat about 30 px in from the central edge but 8 px from the outline (of a 960 px face side). Rounded edges pull the outline inside the sharp one, so the fitted face planes sat too deep and parallax shifted every sticker outwards. Fitting the camera to the outline of a *rounded* tetrahedron, with the radius chosen so the margins match on all sides (`tools/pyraminx/rims.py`), removed the shift, and the tip depth moved to 1/3 by itself.

| constant (`config.ts`) | value | fitted |
|---|---|---|
| sticker margin from a cut | 1.6 mm | 1.54 mm |
| sticker margin from the solid's sharp edge | 2.9 mm | 2.7 mm |
| sticker corner radius | 1.6 mm (at a vertex 1.8) | 1.6 (1.8) mm |
| edge radius | 2 mm | about 2 mm, from the margin symmetry |
| vertex radius | 2.5 mm | about 2.6 mm, from the top vertex of one photo |

The outer margin is 0.2 mm over the fit so that stickers stay on the flat of the face, which ends 2.8 mm from the sharp edge. So the sticker stops where the edge starts to round, as on the real puzzle, and the rounded black plastic is the visible border there.

## Layover of the final meshes

`tools/pyraminx/export.gen.ts` writes the app's final meshes (rounded bodies and stickers); `tools/pyraminx/layover.py` fits the camera to the model's *own* outline so that it matches the photo's, renders through it, and compares sticker masks on each flattened face. Sheets (`photo | render | blend | outlines`) go to `fit-out/pyraminx/`.

| photo | left face Dice | right face Dice | used to fit |
|---|---|---|---|
| solved | 0.924 | 0.944 | yes |
| green_red | 0.933 | 0.924 | yes |
| blue_yellow | 0.923 | 0.932 | no |
| red_blue | 0.948 | 0.950 | no |
| yellow_red | 0.935 | 0.936 | no |
| scrambled | 0.946 | 0.935 | no |
| centres_oriented | 0.953 | 0.947 | no |

Mean **0.938**, worst **0.923**. Per family: tips 0.91–0.96, axial 0.94–0.97, edges 0.89–0.95. Every face has 9 separate stickers in model and photo, except one photo face where two photo stickers touch (8). Stickers shrunk by 7% score 0.906 on average, grown by 7% 0.917, so the measure does tell a wrong model apart, though not by a wide margin; the depth sweep above is the sharper test.

All seven photos are by one photographer of what looks like one puzzle (Wikimedia Commons, `Pyraminx <name> cubemeister com.jpg`, CC BY-SA 3.0). No second source with a usable face-on or edge-on photo was found: the other stickered photos on Commons are 200 px thumbnails. Photos are kept in the gitignored `dev-assets/pyraminx/photos/`.

## Moves

- **Layer turn** `U L R B`: the corner's tip, axial piece and three edges, a third of a turn, clockwise seen from that corner. `'` (or `2`) turns it back.
- **Tip turn** `u l r b`: only the tip.
- Brackets: `(…)n` repeats, `(…)'` inverts, `[X, Y]` is `X Y X' Y'`.
- There are no whole-puzzle turns. Nothing ever blocks: a turning cap stays on its side of a flat cut (`tests/pyraminx/mesh.test.ts` checks part-way turns of the real meshes).

State: each piece's rotation from its solved place, as an index into the 12 rotations of the tetrahedron. It is solved exactly when every piece has no rotation.

Panel examples (effects computed on the engine): the sledgehammer `R' L R L'` and `R U R' U'` each cycle three edges; `R' L R L' U L' U' L` flips two edges in place; `u l r b` twists the four tips.

## Scramble

Random-state, as TNoodle does it (`src/pyraminx/scramble.ts`): a random position among the 933,120, at least 6 turns from solved; 11 layer turns leading to it, never the same corner twice running; then a random twist of each tip. That is 11 to 15 moves (13.7 on average), all listed and played from solved.

The distance table (breadth-first over the whole space, about 0.23 s) is built in a Web Worker, which keeps the next scramble ready; without a worker it is built on the page's thread.

Over 2000 seeds: 70.0% of stickers off their face (a random position has 2/3 of the tip and axial stickers off and 3/4 of the edge stickers, about 69%), 84% of edges off their place, every piece touched (`tools/pyraminx/mixing.gen.ts`).

## Known limits

- One photo source (above), so maker-to-maker differences are not measured.
- The Meffert's logo on the yellow tip is not reproduced.
- The inner mechanism is not modelled: the faces seen mid-turn are flat black cuts.
