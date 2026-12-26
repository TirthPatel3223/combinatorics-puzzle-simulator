# MF8 Son-Mum 3x3 V2 (Shallow Mixup Cube)

Interactive model at `?puzzle=mixup&mixup=son-mum-v2`. It reuses the Mixup engine (`src/mixup/`): new pieces in
`sonmumPieces.ts`, slices in `geometry.ts` (`buildSonMumSlices`), rigid piece groups in `state.ts`.

## 1. What puzzle this is (and which photos are V2)

- Twisty Puzzles pkey=3518 "Shallow Mixup Cube" (Mike Armbrust, 2012; museum text: mass-produced since 2019 as the
  **Son-Mum II Cube**, black or white body, 66 mm, 200 g; "122 parts on top of a 2x2x2, 98 visible"). Images 3518-01..03 are the
  mass-produced V2; 3518-04..07 are the 2012 prototype with different stickering. pkey=7900 "Son-Mum Cube" (2017) is V1.
- thecubicle.com `mf8-son-mum-cube-ii` = 3x3 V2 (added 2019-09-10, 67 mm, 203 g): "an updated, more difficult version", "more pieces
  to scramble".
- `cubicle-v2.jpg` is not a solved state (its wedge colours are the opposite face's). The colour scheme is the uniform
  per-face scheme of 3518-01.
- V1 photos (`cubicle-v1-*`, 7900-*) were not used for any fit.

## 2. Geometry (fitted to photos)

Rectified the solved face of 3518-01 (top) and the left face of `cubicle-v2.jpg` with homographies fitted jointly with the
pattern (`tools/sonmum/fit_joint.py`, 8 DOF per photo, started from hand-picked corner-sticker centres). Result on both
photos: ring cut **D = 0.556**, son cut **d = 0.281**, sticker margin 1.1 mm. The Mixup Plus constants (0.631, 0.261) fit clearly
worse (loss 0.208 against 0.125), so the V2 is not Plus-derived. The model uses the nearby exact values

- **D = 5/9, d = 5/18**, i.e. D = 2d (layer widths 8, 5, 10, 5, 8 in eighteenths of the half edge).

Per face (25 stickers, 150 in all):

| Piece | Count per face | Footprint on the face |
|---|---|---|
| corner | 4 | square [D, 1]² |
| bar (edge piece) | 4 | hexagon: 2(1−D)/√2 wide towards the son, ends slanted at 1/√2 up to the corner cut, then straight to the cube edge |
| wing triangle | 8 | right triangle with the right angle at (D, D), legs D − (1−D)/√2 = 0.241 (along the son) and (√2+1)D − 1 = 0.341 (along the corner) |
| son: centre, 4 edges, 4 corners | 9 | cells of the 3x3 grid at ±d, ±D (depth [D, 1]) |

Pieces: 8 corners + 12 bars + 24 wings + 6 centres + 24 son edges + 24 son corners = **98 pieces**, matching the museum's "98
visible". The pieces fill the shell [−1, 1]³ minus [−D, D]³ exactly (tested).

**Edge cell = bar + two wings, split by one plane each (from the QBAndo video, section 3).** In the edge's own frame (a, b = depth
along its two face normals, both in [D, 1]; m along the edge, in [−D, D]):

- wing (one per end) = the wedge **(a + b)/2 − |m|/√2 ≤ D**: a single convex piece, apex at the midpoint of the cell's inner edge,
  base on the face it shares with the corner, a triangle sticker on each of its two outer faces. From outside it is two
  small triangles; inside it is one slanted slab joining them.
- bar = the rest of the cell, (a + b)/2 − |m|/√2 ≥ D (two half-spaces, convex).

The plane is not fitted: it is exactly where the layer cut x = D runs through an edge cell that lies across an edge position after
the video's sequence. It replaced the earlier fitted shape (slanted ends from (±d, D) to (±D, 1), wings as two convex halves), and the
stickers it gives fit the photos better (table below; the earlier model scored 0.880 / 0.854 overall, bars 0.922 / 0.921, wings
about 0.5).

Layover (`tools/sonmum/layover.py`, 3D-mesh U-face stickers over the rectified photo, small similarity alignment):

| Photo | Overall sticker Dice | corner | bar | centre | son edge | son corner |
|---|---:|---:|---:|---:|---:|---:|
| 3518-01 top (solved) | 0.913 | 0.941 | 0.940 | 0.957 | 0.909 | 0.872 |
| cubicle-v2 left | 0.881 | 0.888 | 0.932 | 0.951 | 0.933 | 0.898 |

The wing triangles score 0.64 / 0.60: they are small slivers with about 1.9 mm of plastic round them, so a sub-millimetre
misalignment costs a lot of their area.

## 3. Moves and scramble (partly a hypothesis)

From solved the only planes no piece straddles are x = ±D (the four bars parallel to each axis straddle ±d), so the puzzle has
nine turns, as the owner confirmed (no extra layers from solved):

- outer layers `U D R L F B`, 90° steps;
- thick middle slices `E M S` (|x| ≤ D), 45° steps.

**Confirmed by the owner (2026-12-14):** after a 45° equator turn the other middle slices (M, S) can turn too; no single turn from
solved splits a son block (it needs a longer sequence). **From sources, not confirmed by the owner:** the outer layers also turn after a
45° middle turn (fan2cube macros `h0 A2 h'0`, `(AD)° = h0 .dHd'. h'0`; MrUK's video). The model therefore leaves all nine turns free after
any 45° turn.

**Hypothesis (mechanism only, never drawn).** A son cell carried 45° round an axis by a middle turn pokes about 0.05 through the next
slab plane if it is a plain prism, so M after E would be blocked. Each son cell therefore has a hidden mechanism body used only by the
straddle test (`PieceDef.mech`): its walls lean inward at 45° below the sticker edge (a 45° wall turned 45° lies flat on the slab
plane), and the centre column is narrower than its sticker by 0.064 so its outer edge also clears. The drawn solids are the
photo-fitted prisms. Consequence: after a 45° turn, an M or F turn makes the drawn prisms interpenetrate (measured 500–1270 mm³ of
overlap during the sweep), so the animation of those turns shows pieces passing through each other. The real hidden shapes are unknown.

**Scramble.** MrUK's tutorial (Son Mum II cube TUTORIAL PL, 2019) says edges are three pieces, and that son cells (centres) only come
apart after 45° middle turns. The scramble (`src/mixup/sonmumScramble.ts`) is built the same way: random conjugates
`[45° middle turn] [turns of the shifted pieces] [the 45° turns undone]`, each accepted only if every move is legal and the cube is
axis-aligned again, hill-climbing on how far the son blocks are pulled apart, alternating with the wing swaps described below. The exact moves are
listed and played.

**Wings come off their bars (QBAndo, "Unboxing mf8 Son Mum 2 | Una Gran Decepción", youtube 6pc7FaiRnUM, 6:03–7:20).** The video
shows the "giro extra" step by step; frames in `dev-assets/son-mum/video-qbando/`:

1. `E R U' R' E'` ("ponemos una arista en el medio de un centro... subo, recojo la arista y bajo"): E45 sets the F son block flat
   towards the camera, R takes it up, U' picks up the UF edge, R' brings it down, E' turns back. The whole UF edge (bar and both
   wings) now sits in the F centre as a 45° ridge between the two outer columns of the F son block (6:28). The model reproduces
   every visible sticker of that frame.
2. `F` turns the ridge on its side (6:34). `E` carries it to the front-right edge position, lying across ("a posición de arista
   pero girada", 6:45).
3. Now the R cut x = D runs exactly along the edge's extra cut, and `R` ("este giro") takes the bar and one wing away while the
   other wing stays (7:01, "hemos separado esta pieza... la arista se nos ha quedado cortada"). M, F or S at that moment also split
   it. `R'` joins it again.

Tested (`tests/mixup/sonmum.test.ts`): the sequence, that exactly `Wing-UF-` comes off, and that no two turns from solved ever
split a wing. In 1500 random 40-move walks a wing leaves its bar 192 times (0 with the old shape).

**Scrambling the wings: a commutator of two edge-in-centre setups.** A lone split wing never gets back to cube shape: random walks
saw 8818 split-wing states, none cube-shaped, and no single conjugate `S [45° conjugate] S'` around the video setup ends cube-shaped
(beam and random searches, `tools/sonmum/wing_macro.gen.ts`, `wing_conj.gen.ts`). It can only come back inside another bar, so two
edges trade wings:

    E R U' R' E' F        UF edge into the F centre, turned
    E B U' B' E' R        UR edge into the R centre, turned (the same setup, a quarter turn round y)
    E R2 E'               both lie across in E; the half turn swaps their outer parts, the two inner wings stay
    R' E B U B' E'        second setup undone
    F' E R U R' E'        first setup undone

27 moves, cube-shaped, 2 wings traded (`tools/sonmum/wing_swap.gen.ts` lists 18 variants: F2, L2 or M4 as the half turn, other sign
choices). The scramble (`src/mixup/sonmumScramble.ts`) uses 8 of them in all 4 turns about y (32 algorithms), each after 0-2 random
outer turns so it reaches every edge, on alternate rounds with the son-block conjugates, until at least 16 of the 24 wings are off
their original bar. It then ends with an 18-move **shape-shifting finale**: mostly odd 45° middle turns with outer turns between
them, each the best of 10 legal candidates for pieces out of line and pieces sitting in another orbit's place (an edge in a centre,
a son cell in an edge slot...; `sonMumOrbitMix`) and a [jumbling walk](jumbling-scrambles.md). Typical Scramble button result: about 300-350 moves, about 190 ms to compute,
16 wings apart, all 6 son blocks split, about 46 son cells out of their block, and in the final shape 40-80 of the 98 pieces out
of line with 30-45 in other orbits. Scrambles with a fixed move count (`scrambleMixup(state, n)`) skip the wing swaps and the
finale and stay cube-shaped.

Open: after a setup the F son middle column (centre + two son edges) sits tilted in the UB edge slot, partly inside the core; the
real puzzle must hold it somewhere else (not visible in the video).

**Not modelled / unknown**

- Inner layers and the 24 hidden parts (+ 2x2x2 core); the model has only the shell cells (depth [D, 1]) over a core ball.
- Where the F son middle column sits while an edge is in its centre (model: tilted in the UB slot, partly inside the core).
- The colour scheme of a few retail photos (opposite-colour bars).
- The museum's "122 parts on top of a 2x2x2" (24 hidden parts) is not modelled.

To pin these down: a photo of an open puzzle, or a video of the puzzle in the edge-in-centre state seen from the back.

## 4. Verification

`tests/mixup/sonmum.test.ts`: constants, counts (98 convex pieces, 150 stickers, 25 per face and kind), exact face
footprints (bar, triangle, corner, centre areas), shell volume, the wing plane, the owner's facts (nine turns
from solved, M and S free after a 45° turn, no single turn splits a son), son-splitting conjugate scramble (legal, replayable,
ends axis-aligned), the video's wing split and no split within two turns, exact periods, scramble inversion, notation, and manifold-3d solids (watertight, zero overlap < 0.01 mm³ at rest,
through 15–60° sweeps of E M S U R, and scrambled).
Tools: `tools/sonmum/` (`fit_params.py`, `fit_joint.py`, `layover.py`, `export_mesh.gen.ts`, `favicon.gen.ts`, `explore.gen.ts`, `video_split.gen.ts` (which turn after the video setup splits a wing), `wing_macro.gen.ts` (beam search back to cube shape), `wing_conj.gen.ts`, `wing_walk.gen.ts`, `wing_swap.gen.ts` (the two-edge
commutator search), `scramble_check.gen.ts`).
