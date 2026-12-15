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
| bar (edge piece) | 4 | trapezoid, 2D wide at the cube edge, 2d wide towards the son, slanted ends from (±d, D) to (±D, 1) |
| wing triangle | 8 | right triangle with the right angle at (D, D), legs D−d and 1−D |
| son: centre, 4 edges, 4 corners | 9 | cells of the 3x3 grid at ±d, ±D (depth [D, 1]) |

Pieces: 8 corners + 12 bars + 24 wings + 6 centres + 24 son edges + 24 son corners = **98 pieces**, matching the museum's "98
visible". Each wing is one rigid piece with a triangle sticker on each of its two faces; it is not convex (it wraps the bar's
tail), so it is built as two convex halves split on the plane a = b and moved as a group (122 convex parts, which is also the
museum's "122 parts"; this may be a coincidence). The pieces fill the shell [−1, 1]³ minus [−D, D]³ exactly (tested).

Layover (`tools/sonmum/layover.py`, 3D-mesh U-face stickers over the rectified photo, small similarity alignment):

| Photo | Overall sticker Dice | corner | bar | centre | son edge | son corner |
|---|---:|---:|---:|---:|---:|---:|
| 3518-01 top (solved) | 0.880 | 0.937 | 0.922 | 0.953 | 0.907 | 0.872 |
| cubicle-v2 left | 0.854 | 0.888 | 0.921 | 0.951 | 0.933 | 0.898 |

The wing triangles score low (0.43–0.55) because the real stickers are small slivers (about 1.9 mm margin all round,
modelled) and the seam along the slanted bar ends is wider than elsewhere.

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
axis-aligned again, hill-climbing on how far the son blocks are pulled apart. Typically 35–80 moves; the exact moves are listed and
played. Result: all six son blocks are split and about 45 of 54 son cells sit away from their block's orientation.

**Not done: wings do not separate from their bars.** With slab planes at ±D no turn sequence separates a wing from its bar in any
random walk (about 10⁴ walks, many constants and clearances tried). Geometrically the wing is the inner-corner part of the edge cell and
the bar the outer edge; no plane |x| = D, at any multiple-of-45° rotation, falls between them. The video says the triangles do separate, by
bringing an edge triple into a centre position with a 45° turn, turning it 90°, and putting it back into an edge slot. That implies a
mechanism the model does not have. `tests/mixup/sonmum.test.ts` pins this as a known gap (wings never leave their bar).

**Not modelled / unknown**

- Inner layers and the 24 hidden parts (+ 2x2x2 core); the model has only the shell cells (depth [D, 1]) over a core ball.
- How wings separate (above).
- The colour scheme of a few retail photos (opposite-colour bars).
- Whether the two triangles of a wing are one piece (98 pieces) rather than 48 single-sticker pieces (122 pieces) is inferred from
  the museum's counts. The wing is built as two convex halves moved as one group (122 convex parts); 122 may be a coincidence.

To pin these down: one slow video of an edge triple being split (which turn, in which position), and a photo of an open puzzle.

## 4. Verification

`tests/mixup/sonmum.test.ts`: constants, counts (98 pieces, 122 parts, 150 stickers, 25 per face and kind), exact face
footprints (trapezoid, triangle, corner, centre areas), shell volume, wing rigidity through scrambles, the owner's facts (nine turns
from solved, M and S free after a 45° turn, no single turn splits a son), son-splitting conjugate scramble (legal, replayable,
ends axis-aligned), the wing gap, exact periods, scramble inversion, notation, and manifold-3d solids (watertight, zero overlap < 0.01 mm³ at rest,
through 15–60° sweeps of E M S U R, and scrambled).
Tools: `tools/sonmum/` (`fit_params.py`, `fit_joint.py`, `layover.py`, `export_mesh.gen.ts`, `favicon.gen.ts`, `explore.gen.ts`).
