# AJ Clover Mastermorphix Plus

Interactive 3D simulator at `?puzzle=aj-clover-mastermorphix-plus` (library category **Curvy Copter**,
group *Edge-Turning Cubes*). Code in `src/ajmorphix/`, tests in `tests/ajmorphix/`, fitting and
render tools in `tools/aj-clover-mastermorphix-plus/`.

**Status: playable and tested, but the cut geometry is only partly confirmed.** The layover did not
reach the playbook's Dice 0.85 gate (section 5). Read sections 3 and 6 before trusting the piece shapes.

## 1. The real puzzle

| Fact | Source |
| --- | --- |
| AJ, 3D printed in SLA resin, black body with a sticker set, 60 x 60 x 59 mm, 70 g (the original Clover Mastermorphix is 63 g). | [Cubezz listing](https://www.cubezz.com/Buy-7699-AJ+Clover+Mastermorphix+Plus.html), [original](https://cubezz.com/Buy-7561-AJ+Clover+Mastermorphix.html) |
| Box label "Clover Mastermorphix Plus", code 3D004, Chinese name 三葉草粽子加強版. | Product photo 6572 on the [Los Mundos de Rubik listing](https://www.losmundosderubik.es/es/otros/2089-aj-clover-mastermorphix-plus.html) |
| "Face turning triakis tetrahedron with 12 axes and additionally unbandaged pieces", released July 2024. | [Speedcube Shop](https://speedcubeshop.com/products/aj-clover-mastermorphix-plus) (search snippet; the page rate-limits scripts) |
| Cuts in the petals allow more scrambling; the central pieces can block adjacent turns. | Spanish shop listings (kubekings, losmundosderubik), via search snippets |
| Four colours (green, orange, blue, yellow). Solved, hand-scrambled and half-turned frames. | YouTube `odxXDtlAM-Y` (Vyacheslav Kuznetsov, "Collection of puzzles, part 73", 334 s, all of it this puzzle) |

Not this puzzle: the plain Mastermorphix (a 3x3 mechanism in a tetrahedron), the QiYi Clover Pyraminx,
the VeryPuzzle Clover Cube. Photos used are in the gitignored `dev-assets/aj-clover-mastermorphix-plus/`.

## 2. Model

- The tetrahedron has its vertices on four alternate corners of the cube `[-1, 1]^3`:
  `(1,1,1), (1,-1,-1), (-1,1,-1), (-1,-1,1)`. The 12 cube edges give the 12 turning axes, as on the
  Clover cubes. Each axis has two cut spheres centred on the edge midpoint (distance sqrt 2 from the centre).
- **Body** = intersection of four balls, one per face, each passing through its face's three vertices
  and rising `BODY_BULGE` above the flat face (a Reuleaux tetrahedron would be 0.519). Edges are rounded
  with the shared fillet pipeline.
- **Pieces** are the connected cells of the 24 spheres inside the body, outside the core
  (`tools/.../cells.gen.ts` writes `src/ajmorphix/cells.generated.ts`: 22 orbits under the 12 tetrahedron
  rotations, 144 stickers, 36 per face). The cell outside every sphere never moves; it is drawn as a
  fixed black core.
- **Turning** is the Master Clover engine: a turn is legal when no piece straddles the sphere; stops at
  180 degrees and at the jumble angles +-70.53 and +-109.47. New here: the body is not symmetric under a
  half turn of an edge axis, so **every 180 degree turn pushes pieces out of the body** (the puzzle
  shape-shifts). The status line counts pieces out of shape. `isSolved` needs the tetrahedron shape.

Notation is the Master Clover one: `UF` outer 180, `UFw` wide, `UF+`/`UF-` jumble stops.

## 3. Fitted values and how

All in `src/ajmorphix/config.ts`.

| Constant | Value | How |
| --- | --- | --- |
| `SMALL_RADIUS` | 0.83 | Pose fit (below) to one video frame. |
| `BIG_RADIUS` | 1.165 | Same. |
| `BODY_BULGE` | 0.455 | Same; a silhouette-only fit gave 0.49, groove-only fits 0.26 to 0.30. |
| `EDGE_MM` | 60 | Shop listing (bounding width). |
| `CORE_RADIUS` | 0.2 | Inside the closest approach of the deep spheres (sqrt 2 - 1.165). |

**Pose fit** (`fit_pose.py`): a camera (rotation, translation, focal length), the two radii and the bulge,
fitted by differential evolution to the 1 s frame of `odxXDtlAM-Y` (solved, on a box). Terms: the four
tetrahedron vertices projected onto hand-read landmarks (the nearest vertex is the Y junction of three
diamonds), the silhouette IoU of the intersection-of-balls body (0.977 at best), and a two-way chamfer
between the predicted cut arcs and the photo's dark grooves.

Checks that decide something:

- Refitting the pose for each fixed radius pair, `(0.83, 1.165)` scored 1.39 against 1.56 to 1.70 for
  `(0.7, 0.99)` (the Master Clover radii), single families at 0.92 and 1.10, `(0.5, 0.9)` and `(0.4, 1.05)`.
  So two radii near these values are supported, with a clear margin.
- The sphere-centre distance (sqrt 2) is **not** tested: the objective is flat from 1.1 to 1.8.
- The sticker-mask Dice cannot tell radius sets apart (about 0.6 for all of them).

## 4. Scramble

`scramble.ts`: 70 random legal turns from solved (any cut, any stop, either direction), never the same
cut twice running, leaving at least 10 of the 24 cuts turnable where possible, then a [jumbling walk](jumbling-scrambles.md)
that keeps at least 4 turnable. Every turn is played and listed.
Real owners' methods are not documented for this puzzle, so this is not an
algorithm-based scramble. Tests: seeded and deterministic, text replays to the same state, undo returns to
solved, over half of the pieces end off their home slot, never locked.

## 5. Verification

- `npm test` and `npm run build` pass (engine tests: `tests/ajmorphix/engine.test.ts`, 20 tests).
- Browser (dev server, desktop width): panel, library entry and favicon, scramble plays and shape-shifts,
  reset, typed algorithm, undo/redo, the three views. The overflow script finds only the switcher title's
  designed ellipsis. A 390 px check could not be made (the browser window would not resize), but the panel
  and CSS are the Master Clover ones.
- **Layover** (`render.gen.ts` + `layover.py`, sheets under `fit-out/aj-clover-mastermorphix-plus/`): the
  app's own meshes through the fitted camera over the 1 s frame.

  | Photo | Overall sticker Dice | Median per-piece IoU | Note |
  | --- | --- | --- | --- |
  | `odxXDtlAM-Y` at 1 s (the photo the pose was fitted to) | 0.60 | 0.34 (80 pieces; 59 below 0.5) | **Below the 0.85 gate.** The photo mask misses the teal-shaded stickers at the bottom edge. |

  No second, independent photo was scored, and no perturbed-model control was run. The central diamond,
  the big arms and the central lens line up; the model has about 36 stickers per face where the photo's
  green face has about 21 blobs, i.e. **some cut arcs of the model have no groove in the real puzzle**.
- Not done: mesh overlap checks (mid-turn and at rest), sticker margin measurements per sticker.

## 6. Known gaps and guesses

- **Which cuts the Plus really has** is unsettled. The model uses all 24 spheres of the Master Clover
  layout. The photo's green face looks like a subset, and the Plus is described as the base puzzle with extra
  cuts. The base puzzle's own cut set was not found.
- The **vertex piece** (three faces, 4 copies) is too small here: its plateau vanishes under the edge
  rounding, so it has **no stickers** and shows as a black wedge where the photo has three diamonds.
- Whether 180 degree turns really swing a cap through the body on the real puzzle is inferred from the
  half-turned product photos and the shop wording, not from a video of the move.
- Colour layout comes from one frame (around the vertex `(-1,-1,1)`: green at the bottom, orange left, blue
  right; yellow hidden). Handedness of the real puzzle's colour scheme is unchecked.
- Geometry builds in about 8 s on the main thread of the page (22 shapes); the first load shows
  "Building rounded 3D geometry".
- Questions for an owner: a straight-on photo of each face, one video of a single 180 degree turn and one
  jumble turn, and whether the base Clover Mastermorphix has the small cut family.
