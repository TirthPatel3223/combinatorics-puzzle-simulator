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

No published scramble algorithm exists (searched forums, the museum, review pages, YouTube descriptions). The method used is the one the video describes: 9 rounds of *line the four side bars up along an axis, turn one core half (90/180), maybe turn a bar on an end face*, then turn every bar back into the pyramid. Every move is listed and played. Typical length 50-70 moves.

## Face pattern and verification

Each face shows 13 pieces: 6 blades (two per tip), 6 wings in a pinwheel, 1 cap. Measured on a rectified near-face-on photo: blade foot 0.38 of the face radius from the centre; each wing is the 60 degree sector between a tip axis and an edge-midpoint line, cut off at 0.096; gaps 0.043 across a tip axis and a hairline elsewhere; cap circumradius 0.10 (core cell half-size 0.41 cut flush with the face).

`tools/discrete-pyraminx/`: `raster.ts` (headless orthographic Z-buffer render of the real meshes in the canonical face frame), `render.gen.ts`, `layover.py` (rectify a photo from four picked points, refine them on the Dice score, write a five-panel sheet and per-family scores), `fit.gen.ts` (coordinate-descent fit of the pattern numbers), `favicon.gen.ts`.

Sticker-mask Dice of the 3D model against three independent photos (picked points hill-climbed by up to 10 px):

| Photo | Face | All | Blades | Wings | Cap |
|---|---|---|---|---|---|
| zcube.vip FS-222-Discrete-04 | green | 0.965 | 0.974 | 0.950 | 0.901 |
| Twisty Puzzles museum 07003-01 (350 px) | green | 0.956 | 0.963 | 0.948 | 0.921 |
| zcube.vip FS-222-Discrete-03 (very oblique) | blue | 0.965 | 0.975 | 0.950 | 0.922 |

Caveats: the pattern numbers were fitted to these same photos; the photo mask counts shaded gap pixels as plastic, so the hairline gaps are kept at a physical minimum rather than the (thinner) value the fit wanted; pieces' hidden insides are invented; chirality of the colours comes from two corner photos.

## Limits / open questions

- The pyramid-form "hidden move" is unidentified.
- Whether diagonal half edges really block a core turn, whether edge turns can ever be blocked, and the exact stops of an edge bar are estimates from the review text.
- Colours: blue opposite tip U, green opposite F, orange opposite R, yellow opposite L (from the photos' cyclic order).
