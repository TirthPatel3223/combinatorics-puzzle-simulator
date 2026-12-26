# LimCube Discrete Pyraminx: research notes

`?puzzle=limcube-discrete-pyraminx`. Fan model built from photos, reviews and the Twisty Puzzles entry; no physical puzzle in hand.

## Identity

| | |
|---|---|
| Designer / maker | Guan Yang / LimCube (FangShi), 2018 |
| Size | 108 x 108 x 95 mm, 101-122 g, stickerless (solid coloured plastic) |
| Museum entry | [Twisty Puzzles pkey 7003](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=7003): "Mechanism: Cross Cube (2x2x2)", a 2x2x2 core plus one extra layer on each side; an extended variant of the Framework Pyraminx |
| Retail text | [Puzzle Master](https://www.puzzlemaster.ca/browse/cubepuzzle/12376-2x2x2-discrete-pyraminx-4-solid-color/quicklook): "can do pyraminx edge turning and also 2x2x2 deep cut turning" |

## Mechanism (what the sources say)

- [Puzzlcrate](https://puzzlcrate.com/product/2x2-discrete-pyraminx/): the edges rotate; if you line up the 2x2 ball core by turning 4 edges straight up you can turn the puzzle through its centre; "a somewhat hidden move can be made in the pyramid form" (not identified anywhere; **not modelled**).
- [Cubemarket review, 2:50-8:30](https://www.youtube.com/watch?v=aYarZs4pVhg) (Russian, auto-translated): like a 4x4x4 with no outer layer and only centres, each split in halves; each edge is two halves and each half has three parts (one big, two small side ones); edges turn 180 degrees and also obliquely; to turn about an axis you first free that "longitudinal" axis (the transverse one locks); blade tips pass through each other and nothing strictly blocks; return to the pyramid shape and the pieces are scrambled.
- [Agus Cubes mini review](https://www.youtube.com/watch?v=Aa3yxYP_AR8): an "unlocked" Frame Pyraminx, a 2x2x2 covered in pieces that disguise it as a pyramid.

## Model

The tetrahedron is four alternate corners of the cube [-1,1]^3 (tips U, F, R, L), so the three 2x2x2 axes run through opposite edge midpoints (the Pyramorphix layout).

| Part | Count | Notes |
|---|---|---|
| Half edges | 12 | one blade (two coloured faces on the edge ridge) + a wing on each of the two faces; the two halves of an edge are different pieces (ordered colour pair 4 x 3 = 12) |
| Core cells | 8 | corners of the 2x2x2 ball: 4 carry a coloured cap (the tiny centre triangles), 4 are plain (under the tips) |

Each of the six cube faces carries one edge bar (two opposite half edges). A half edge sits in a slot (face, one of 8 directions, 45 degrees apart).

**Moves** (`src/discretepyraminx/state.ts`)

- *Edge turn*: all half edges on a face turn in the face plane by 45 degree steps. Always possible (tips are assumed to pass).
- *Core turn*: one half of the core turns 90/180 degrees about an axis. It carries the cells on that side, the two half edges of its own face and the half edges of the four side faces that point into it. It needs every half edge on the four side faces to point **along the axis**. In the pyramid they lie across it, so the puzzle is locked until you turn the four bars 45 degrees. This is an interpretation of Puzzlcrate and the review; the strictness of the rule (diagonal halves also blocked) is a guess.

**Notation**: edges UF, UR, UL, FR, FL, RL; `UF` 90 clockwise from outside, `'` back, `2` 180, `+`/`-` 45; `*UF` turns the core half holding UF.

## Scramble

No published scramble algorithm exists (searched forums, the museum, review pages, YouTube descriptions). The method used is the one the video describes: 9 rounds of *line the four side bars up along an axis, turn one core half (90/180), maybe turn a bar on an end face*, then turn bars until at most one still lies along a pyramid edge. Every move is listed and played. Typical length 50-70 moves.

## Pieces, core and how they move (second pass, from the video footage)

Frames of the [Cubemarket review](https://www.youtube.com/watch?v=aYarZs4pVhg) at 433-441 s and 466-488 s (bars turned 45 and 90 degrees) fixed these points:

- The wings travel with their blade: a swung bar is a flat star of two long blades with the four small wings attached at the roots, one pair on each of the blade's two faces. So a bar is one rigid body.
- The core is a small dark ball with the coloured centre cap (a small rounded triangle) on it. Gaps between pieces are black; the solid-coloured plastic of a swung blade's underside is shaded, not black.
- After a scramble a face can show a dark centre (the reviewer remarks that a centre has "vanished"): the cells under the tips carry no cap.

What the 3D model does with that (`src/discretepyraminx/`):

| Part | Model |
|---|---|
| Wings | Prism of depth 0.105 under the face (face plane is 0.577 from the centre). Outline: a triangle whose three corners are cut back and replaced by cubic Bezier curves (a piecewise polynomial, smooth where it meets the sides), fitted to the traced contours of two photos (`tools/discrete-pyraminx/extract_contours.py`, `fit_outlines.py`, numbers in `outlines.ts`). Three side lines come from measurements: a 0.043 channel across the tip axis, an edge-midpoint channel that tapers from 0.012 to 0.004 half-width, a hairline to the blade's base line. The top rim is rounded with a quarter circle and analytic normals, so it shades smoothly. |
| Cap | Same method: a rounded triangle (circumradius 0.1165, trim 0.05 of the face radius) on a short post. |
| Core | Eight cells in the colours of the faces they lie nearest to (dark on the real puzzle; since 2026-12-26 nothing black shows on stickerless puzzles), each an octant of a ball of radius 0.45 pushed out by 0.014 so the seams show; they turn with the core half. The wings' undersides lie outside the ball, and a rotation about an axis through the centre keeps every distance from the centre, so a wing can never touch the ball however the bars or the core turn. The old static dark tetrahedron (it stuck out through the wings and left sharp black slabs when a bar swung away) is gone. |
| Blades | Tetrahedra as before; the inner faces are shaded from near-black at the border to the piece colour at the centre (a cheap ambient occlusion), so hairline gaps stay dark and a swung blade shows its colour. |

Why the first version looked wrong: the wing prisms were 0.2 deep and rectangular, so near a tetrahedron edge they reached into the neighbouring face (the small coloured chips the user saw), and the static dark core filler cut through them.

### Checks (tests/discretepyraminx/solids.test.ts)

Analytic solids of every piece (`solids.ts`) are sampled and tested against all other pieces:

- every wing and post corner satisfies the four tetrahedron face half-spaces (nothing pokes out);
- no overlap between any two pieces in the solved pose;
- each of the six bars, turned either way in 15-degree steps from 15 to 180 degrees with everything else at home: no overlap;
- core half-turns (each side, 45 to 180 degrees either way) on the states of real scrambles: no overlap.

A deliberate mutation (wing depth 0.4) makes the first three fail, so the tests do detect poke-through. They sample 60 points per solid, so an overlap thinner than a few per cent of a piece's volume could slip through; they are a guard, not a proof.

## Face pattern and verification

Each face shows 13 pieces: 6 blades (two per tip), 6 wings in a pinwheel, 1 cap. Blade foot 0.38 of the face radius from the centre.

`tools/discrete-pyraminx/`: `raster.ts` (headless orthographic Z-buffer render of the real meshes in the canonical face frame), `render.gen.ts`, `layover.py` (rectify a photo from four picked points, refine them on the Dice score, write a five-panel sheet and per-family scores), `extract_contours.py` and `fit_outlines.py` (trace and fit the outlines), `favicon.gen.ts`.

Sticker-mask Dice of the 3D model against three independent photos (picked points hill-climbed by up to 10 px):

| Photo | Face | All | Blades | Wings | Cap |
|---|---|---|---|---|---|
| zcube.vip FS-222-Discrete-04 | green | 0.964 | 0.970 | 0.934 | 0.891 |
| Twisty Puzzles museum 07003-01 (350 px) | green | 0.954 | 0.957 | 0.931 | 0.912 |
| zcube.vip FS-222-Discrete-03 (very oblique) | blue | 0.968 | 0.971 | 0.945 | 0.918 |

The smooth rounded outlines cost about 0.01 of wing Dice against the earlier faceted fit (0.944 -> 0.934) but the sides now have the uniform hairlines the photos show. Side-by-side of the model at similar poses next to the video frames: `fit-out/discrete-pyraminx/midturn_compare.png` (poses only approximately matched, not registered).

Caveats: the pattern numbers were fitted to these same photos; the photo mask counts shaded gap pixels as plastic; the pieces' hidden insides are invented; chirality of the colours comes from two corner photos.

## Limits / open questions

- The pyramid-form "hidden move" is unidentified.
- Whether diagonal half edges really block a core turn, whether edge turns can ever be blocked, and the exact stops of an edge bar are estimates from the review text.
- How real wings clear each other while a bar turns is not documented anywhere I found; in the model they clear because they are shallow shells and the core is a ball (see the checks above), which may differ from the real internals.
- The wings are a faithful solid only to the depth of 0.105; the real inner structure (axles, springs, screws) is not modelled.
- Only the two videos by Cubemarket and Agus Cubes exist on YouTube for this puzzle.
- Colours: blue opposite tip U, green opposite F, orange opposite R, yellow opposite L (from the photos' cyclic order).
