# The seven LanLan gear shapes

Engineering notes for `?puzzle=gear-3x3&gear=lanlan-gear-<shape>` (`src/gear3/render/lanlan.ts`, `lanlanShapes.ts`, `shellSolid.ts`; tests in `tests/gear3/lanlan*.test.ts`; photo tooling in `tools/gear-lanlan/`).

LanLan put one mechanism, the Gear Cube, into seven bodies. The app does the same: one engine (`src/gear3`), one set of piece outlines, seven shells.

| Puzzle | Body | Colours | Stickers | Size used |
| --- | --- | --- | --- | --- |
| [Gear Octahedron](https://www.thecubicle.com/products/lanlan-gear-octahedron) | octahedron | 8 | 104 | |
| [Gear Rhombic Dodecahedron](https://www.thecubicle.com/products/lanlan-gear-rhombic-dodecahedron) | rhombic dodecahedron | 12 | 84 | edge 42 mm |
| [Gear Hexadecahedron](https://www.thecubicle.com/products/lanlan-gear-hexadecahedron) | truncated octahedron (14 faces, despite the name) | 8 and tan | 86 | 66 mm |
| [Gear Tetrakaidecahedron](https://www.thecubicle.com/products/lanlan-gear-tetrakaidecahedron) | cuboctahedron | 6 and gold | 86 | edge 40 mm |
| [Gear Hexagonal Prism](https://www.thecubicle.com/products/lanlan-gear-hexagonal-prism) | prism that stands on a corner of the cube | 8 | 92 | edge 37 mm, 74 mm high |
| [Gear 3x3 Hexagonal Dipyramid](https://www.thecubicle.com/products/lanlan-gear-3x3-hexagonal-dipyramid) | dipyramid with its points on two opposite corners | 12 | 108 | |
| [Gear Tetra Pyramid](https://www.thecubicle.com/products/lanlan-gear-tetra-pyramid) | tetrahedron with 4 domed faces and 6 curved strips | 10 | 118 | 65 mm |

The photos come from the product pages above and from the shop pages of cubein.cn. They are not in the repository.

## Moves

As on the Gear Cube: each of the six sides makes half turns, the middle layer behind it follows by 90°, and the four gears in that layer spin 300°. There are no quarter turns.

## When it is solved

The mechanism has 1,327,104 states, but not all look different. The app calls the puzzle solved exactly when it looks solved; `lookAlike.test.ts` compares that with the stickers themselves, once for all states and in every test run for the first 25,000.

| Puzzle | States that look solved | States that look different | Why |
| --- | --- | --- | --- |
| Octahedron, Hexagonal Prism | 1 | 1,327,104 | |
| Hexagonal Dipyramid | 8 | 165,888 | a square centre looks the same after any turn |
| Tetra Pyramid | 8 | 165,888 | a strip centre looks the same after a half turn |
| Hexadecahedron | 32 | 41,472 | all centres and edge bases are tan |
| Tetrakaidecahedron | 32 | 41,472 | all corners are gold |
| Rhombic Dodecahedron | 108 | 12,288 | every gear lies flat on one face, so its spin does not show |

## Geometry

- **Outlines:** gear, corner plate, centre block and C bracket are cones from the centre. The numbers are in `LANLAN` in `lanlanShapes.ts` and are the same for all seven.
- **Shell:** flat faces, or polynomial domes for the pyramid, with softly rounded creases and exact normals.
- **Stickers:** what an outline leaves on one face, moved inwards by the black border (`rim` along the cuts, `crease` along the edges of the body), corners rounded. The border has the same width all round.
- **Bodies:** the outlines moved in by 0.018 rad, so that the gears turn freely. The smallest gap in a whole turn is 0.0074 rad, about 0.25 mm (gear against corner plate, `clearance.py`).
- **Overlap test:** no two parts of any of the seven share volume: solved, after R2, scrambled, and at seven moments within turns from the solved and the scrambled state.

## Photo check

Renders of the app's own meshes over the photos (`export_mesh.gen.ts`, then `layover.py`). Dice counts sticker pixels against black. The goal is 0.85 on two photos.

The real puzzles are loose. In most photos the layers stand up to 3° off and single gears lean. "With play" lets each layer and each gear of the photographed puzzle stand a little turned, which moves whole pieces but changes no shape. "Exactly solved" is the same render without that.

| Puzzle | With play | Exactly solved | Two photos over 0.85 |
| --- | --- | --- | --- |
| Octahedron | **0.875**, **0.863**, **0.883*** | 0.793, 0.787, 0.865 | yes |
| Rhombic Dodecahedron | **0.862**, **0.860**, **0.874**, **0.878*** | 0.790, 0.766, 0.827, 0.809 | yes |
| Hexadecahedron | **0.874**, 0.836, 0.842* | 0.840, 0.757, 0.733 | **no**, one |
| Tetrakaidecahedron | **0.862**, 0.822, **0.898**, 0.839, 0.812* | 0.815, 0.796, 0.855, 0.825, 0.811 | yes |
| Hexagonal Prism | **0.909***, **0.892** | 0.898, 0.869 | yes |
| Hexagonal Dipyramid | **0.872**, **0.853**, **0.865**, 0.850, 0.809* | 0.752, 0.734, 0.750, 0.726, 0.775 | yes |
| Tetra Pyramid | **0.864**, 0.818*, 0.843 | 0.751, 0.756, 0.815 | **no**, one |

\* Left out of the last rounds of the fit: only its camera and play were solved. Earlier rounds had seen these photos, so this is a strong check but not a blind one.

The silhouettes agree to 0.954 to 0.995.

## Guessed or left out

- **Colours that no photo settles:** on the Hexadecahedron which of white, green and purple is where; on the Dipyramid the two faces drawn grey and white; on the Tetra Pyramid the strip drawn light green. All other places were read from photos and agree with each other.
- The dipyramid's faces lean 54.74°, the exact angle at which every second face is square to a turning axis; the photos gave 55.2°.
- The logo on the yellow plates is left out.
- No source gives a year of release, so none is shown.
- Hidden parts (core, the dish under a gear, floors) are guesses.
- The model is drawn at the same scale for all seven (centre to face 33 mm; the real ones measure 32 to 34 mm where a size is known).
- There are no solver ladders for these seven yet.
