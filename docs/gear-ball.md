# Meffert's Gear Ball

Engineering notes for `?puzzle=gear-3x3&gear=gear-ball` (`src/gear3/render/ball.ts`, `ballSketch.ts`, `ballSolid.ts`, `tests/gear3/ball.test.ts`, `ballMesh.test.ts`, photo tooling in `tools/gear-ball/`).

The model recreates the **real product** (Meffert's, Christmas 2012), not a generic "sphere around a Gear Cube". Every outline below was measured from photographs and every mechanism clearance was verified with overlap sweeps, following `puzzle-webapp-playbook.md`.

## Identity (from the TwistyPuzzles museum record and the retail/blog photos)

| Field | Value |
| --- | --- |
| Designer / producer | Oskar van Deventer / Meffert's (the boxes credit Uwe Meffert; QiYi has no part in this one) |
| Year · size · weight | 2012 · 80 mm sphere · about 200 g |
| Mechanism | The Gear Cube mechanism (all 12 edges geared, 180° outer turns, middle slice 90°, edge cogs 60° per half turn) |
| Colours | U yellow, D orange, F green, B blue, R purple, L red (no white) |
| Tiles | 13 per face, 78 total |
| States | **165,888** = 4 × 41,472: the Π edge bases carry colour, so their flips are visible (the engine's state-space BFS on the Gear Ball model reproduces exactly 165,888) |

Catalog entry: `gear-ball` in `src/gear3/catalog.ts` (`shape: 'ball'`, `stickeredEdgeBases: true`). The older synthetic "6 octahedral zones, 54 tiles, 41,472 states" sphere was wrong on every count and is gone.

## Anatomy of one face (13 tiles)

| Tile | Count | What it is |
| --- | --- | --- |
| Centre | 1 | Domed square with rounded corners and slightly hollow sides (half-width 0.225 on the face plane). The real tile carries an embossed Meffert's star logo (not modelled). |
| Π bracket | 4 | The coloured plate of the **edge base**: a bar along the edge with two legs toward the centre, wrapping the cog hub. Each edge base has one Π on each of its two faces. |
| Crown | 4 | Three teeth of the six-tooth edge **cog**; each cog has one crown on each of its two faces. |
| Corner cross | 4 | A cross-shaped plate on each corner piece (three per corner). |

Black parts: an apex ball on every corner with three tapered arms along the edges, a hub ball at every edge midpoint, a **bar through every edge gear's hub**, and the mechanism bodies underneath. In the studio photos this reads as one continuous black line along each edge: corner ball, arm, bar, hub ball, bar, arm, corner ball.

- **The bar belongs to the edge gear (cog).** It flares outwards from the hub ball in the black gap between the two crown halves and turns with the gear. It ends where the gear body ends (`BALL.bar.tip`, 0.207 on the edge plane) and does not reach over to the corner.
- **The corner arm belongs to the corner piece and runs on to its end**: a thick bar with a rounded back and a square-cut end, wider in the middle, its underside buried in the corner body. Arms, ball and body are one solid.

## Construction (rebuilt 2026-12-25)

The first model used outlines traced pixel by pixel from a photo on thin floating plates, which gave wobbly tile edges, and cone-shaped bodies cut by spheres. It was replaced completely; only the turning behaviour stayed.

- **Sketches** (`ballSketch.ts`): each tile is a few corners with a rounding radius, joined by straight lines or arcs. Outlines are therefore exact, smooth and symmetric at any zoom.
- **Solids** (`ballSolid.ts`): a sketch is raised radially from the ball's centre, with a rolled top edge (0.7 to 0.9 mm) and analytic normals. The black body under a tile is the same sketch grown by `BALL.rim`, so the black border is equally wide on every side.
- **One gear train:** the Π legs, cross lobes and corner arms are the teeth of a 20-tooth ring around each face, and the two crowns of an edge are the 6-tooth gear that runs in it.
- Because every part is a radial prism and every axis goes through the centre, two parts can only touch if their outlines on the sphere overlap. `mesh_check.py` uses this to check a whole turn in 2D.
- The inner plastic is drawn dull (`dullIndices` in `pieces.ts`), so the gaps look as deep as on the photos. Its tiles are real solids and skip the depth offset that the flat stickers of the other gear puzzles need: on thin triangles that offset let dark specks through.

### Sizes

1 unit = 30 mm. The corner balls reach 40 mm from the centre (80 mm ball).

| Part | Distance from the centre | Source |
| --- | --- | --- |
| Tile tops | centre 1.168, Π 1.158, cross 1.18, crown 1.17 | fitted |
| Black bodies | 1.115 | fitted |
| Hub ball / corner ball centres | 1.204 / 1.164 (radii 0.105 / 0.169) | fitted centres; radii read off the photos |
| Tops of arms and bars | 1.265 | silhouettes of both studio photos (0.0 and -0.12 mm off) |

The tile outlines are the fitted ones moved by at most about 0.4 mm (plus simplified side bulges) so that the gear train turns freely. Smallest gap over a whole half turn: 0.17 mm (centre to corner); the gear clears the corners by 0.22 mm and the Π tiles by 0.20 mm.

## Verification

- `ballMesh.test.ts`: every mesh is closed, outward-facing, in one piece and without holes, with normals that match its surface.
- `ball.test.ts`: catalog facts; 26 bodies, 12 gears, 78 tiles (13 per colour); every piece is one connected solid; bars and arms end where they should; no overlap between any two pieces, tiles included, solved, after R2, scrambled and in the middle of a turn (limit 1e-8 units³, about 0.0003 mm³).

### Layover on real photos

`layover.py` draws the app's own meshes through the photo cameras and compares the coloured areas (Dice, 1 = identical).

| Photo | By colour | Centre | Π | Cross | Crown |
| --- | --- | --- | --- | --- | --- |
| pm_main (studio) | green 0.91, yellow 0.92, red 0.89 | 0.98 | 0.92 | 0.89 | 0.86 |
| pm_9850 (studio, opposite corner) | blue 0.87, purple 0.88, orange 0.94 | 0.95 | 0.90 | 0.87 | 0.87 |
| blog_1 (face-on) | green 0.89, yellow 0.92 | 0.98 | 0.91 | 0.89 | 0.87 |
| **blog_2 (mid-turn, not used in the fit)** | yellow 0.93, green 0.85, red 0.90 | 0.86 | 0.91 | 0.89 | 0.91 |

- The first three photos were used to fit the shapes, so they show the quality of the fit. blog_2 is the independent check: only its camera and one turn angle (61.5° of the half turn) were solved, and the middle slice and gears then fall into place by the app's own gear ratio. Its green face is 0.848, a hair under the 0.85 bar.
- Control: raising the tiles by about 1.4 mm drops the colours to 0.79 to 0.84, so the layover does notice errors of that size.

## Not modelled / what would improve it

- The embossed Meffert's star on the six centres (a trademark).
- The lengthwise profile of arms and bars (how they taper and round) was matched by eye; only their height, length and width at the body are measured or fitted.
- A sharp side-on photo of a single edge gear and corner would settle the arm and bar profile.

## Favicon

`public/favicons/gears/gear-ball.svg` is the solved ball in the app's corner view, drawn from the app's own meshes: `npx vitest run --config tools/favicons/vitest.config.ts tools/favicons/gears.gen.ts`. The icon renderer reads one material per mesh, so the dull and the polished plastic are separate meshes.

## Reproducing the fit

```text
P0INV=0.12 ITER=5 python tools/gear-ball/sketch_fit.py     # shapes, heights and cameras from three photos (about 1 min)
python tools/gear-ball/clearance.py                        # smallest moves that let the gears turn (about 1 min)
python tools/gear-ball/mesh_check.py                       # gaps over one half turn
npx vitest run --config tools/gear-ball/vitest.config.ts tools/gear-ball/export_mesh.gen.ts
python tools/gear-ball/layover.py                          # table above, sheets in fit-out/gear-ball/
```

The numbers are copied by hand into `BALL` (`ball.ts`) and `FINAL` (`mesh_check.py`). The fit sets the cross height to 1.24; `layover.py` holds the factor (0.9533) to model units. Starting the fit from different perspectives gives the same result within a few hundredths of the sketch units. The rolled edge `F` in `sketch_fit.py` must stay well below the tile height: a value of 0.12 once put all tiles 2 mm too high.

Reference photos live in the gitignored `dev-assets/gear-ball/photos/` (sources in `SOURCES.txt`), results in the gitignored `fit-out/gear-ball/`.
