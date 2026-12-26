# Gear Mastermorphix

Engineering notes for `?puzzle=gear-3x3&gear=gear-mastermorphix` (`src/gear3/render/morphix.ts`, `morphixSolid.ts`, `tests/gear3/morphix.test.ts`, photo tooling in `tools/gear-mastermorphix/`).

The first model cut a generic rounded tetrahedron into Gear Cube pieces and was wrong nearly everywhere. This one is fitted to photos of the real product, following `puzzle-webapp-playbook.md`.

## The puzzle

| Field | Value |
| --- | --- |
| Designer / producer | Oskar van Deventer / Meffert's (2012), also LanLan |
| Size | 82.55 mm high (3.25 in, [Storer](https://www.cs.brandeis.edu/~storer/JimPuzzles/ZPAGES/zzzGearPyraminx2.html)) |
| Mechanism | Gear Cube: 180° outer turns, the slice follows by 90°, each of its gears spins 300° |
| Colours | yellow UFL, red DFR, blue UBR, green DBL; yellow, red, blue run counter-clockwise around the UFR tip |
| Stickers | 16 per face, 64 in all |
| States | **1,327,104** ([Jaap](https://www.jaapsch.net/puzzles/gearcube.htm)); a search with this engine finds the same number, and one solved state |

| Per face | Count | Part |
| --- | --- | --- |
| Plate with nine teeth | 1 | the cube corner under the face |
| Gear with six teeth | 3 | lies whole on one face |
| C bracket | 6 | edge bases, two per gear, both on the gear's face |
| Triangle | 3 | cube centres: square blocks across the edges, one triangle on each side |
| Tip sticker with three teeth | 3 | the four big rounded tips, three stickers each |

Meffert's prints a black "Oskar" signature on the plates. It is left out.

## Geometry

- **Surface:** one formula, `pillowRadius`: four spherical caps blended together, times a smooth correction with five numbers.
- **Outlines:** lines and arcs on tangent planes, then radial prisms (`pillowPrism`) with a rolled edge and exact normals. No mesh boolean touches a visible surface.
- **Vinyl:** raised stickers with the same black border (0.02 rad, about 0.7 mm) all round.
- **Clearance:** every turn is about an axis through the centre, so two parts can only touch if their outlines on the sphere do. `clearance.py` checks that through a whole turn: at least 0.31 mm (gear against tip).

## How it was fitted

Order: `landmarks.py`, `shell.py`, `fit.py`, `polish.py`, then `run.sh` (tune, write the numbers into the source, export, layover). `HOLD=<photo>` leaves a photo out, `CAMONLY=<photo>` solves only a camera.

Three things in the photos looked like errors of the model and were not:

- In two shop photos one layer stands about 5° off (`stand` in `fit.py`), in Storer's about 1°.
- `move` is not a finished turn. It shows the layer at 99°.
- `mixed` is six half turns, not two. Only then are the gears upright again.

## Photo check

Renders of the app's own meshes over the photos (`layover.py`), Dice over the sticker colours. The goal is 0.85 on two photos.

| Photo | Dice | Notes |
| --- | --- | --- |
| Storer, solved | **0.867** | |
| Storer, mid-turn (99°) | **0.866** | **0.864** when the photo is left out of the fit |
| Storer, after six half turns | 0.849 | just under |
| TheCubicle 1 | 0.831 | one layer 5° off |
| TheCubicle 2, turned | 0.822 | one layer 12° off |
| HK Now Store | 0.791 | one layer 5° off |
| Control: same outlines, surface correction set to zero | 0.51 to 0.59 | three Storer photos |

For the turned photos only the layer that stands still was fitted. The turned layer, the slice and the gears follow from one angle, so they test the mechanism. The colour order is confirmed by three photos. For the left-out photo the fit started from shapes that had seen it, so it is a strong check but not a blind one.

## Adjusted or guessed

- Gears and tip teeth were moved by up to about 1 mm from the photo fit, so that the train turns freely.
- Storer also gives 3.75 in for an edge. The photos do not allow that together with 3.25 in height, so the scale comes from the height alone; the model's edges are about 85 mm.
- The hidden parts (core, the dish under a gear, posts, floors) are guesses.
- The solver ladder (`public/rungs/gear-mastermorphix.json`) is older. It counts 331,776 states because it does not see the edge bases flip.
