# MF8 Son-Mum 4x4 V1

3D model of the MF8 Son-Mum 4x4 V1 (Mixup Series, "4x4 I" on the box), built inside the Mixup app as `?puzzle=mixup&mixup=4x4-son-mum-v1`. It reuses the engine of the WitEden Mixup 4x4 (plane cuts, straddle and collision legality, orientation table) and the geometry constants of the Son-Mum 3x3 V1.

## What the puzzle is

A 4x4x4 whose four centre pieces per face are replaced by a 4x4 grid of small "son" cells. The outer layers turn 90 degrees; the two middle layers turn 90 or 45 degrees, singly (`Eu`, `Ed`, ...) or as one slab (`E`, ...). The shop text says it directly: turning one or both of the middle layers by 45 degrees produces new turns, and the puzzle changes shape.

## Face pattern and counts

Face half-width 1; layer planes at 0 and +-b with b = 2 / (1 + 2 sqrt 2) = 0.5224; son seams at 0 and +-a with a = b / 2 = 0.2612.

| part | region | pieces | stickers |
| --- | --- | --- | --- |
| corner | [b, 1]^3 | 8 | 3 |
| wing | [b, 1]^2 x [0, b] or [-b, 0] | 24 | 2 |
| son cell | [-b, b]^2 split into 4 x 4, z >= b | 6 x 16 = 96 | 1 |

That is 128 pieces and 12 + 16 = 28 stickers per face, 168 in all.

A son cell is the intersection of half-spaces: `z <= 1`, `z >= b`, and on each in-plane axis the slanted walls `s + z = k` (seam -a) and `z - s = k` (seam +a) with k = sqrt 2 b, plus the vertical seam `s = 0` and the outer closures `s = -+b`. On the face the walls fall on -+a because 1 - k = a. A 45 degree turn of a middle layer carries a seam onto a layer plane, since (1 - a) / sqrt 2 = b; that is why b = 2a (the same condition fixed the 3x3 V1).

## Evidence

- Shop photos: thecubicle.com `mf8-son-mum-4x4-v1` (one face-on-ish studio shot with the box) and eight cubein.cn photos (solved, mid-turn, white and black bodies). Stored in `dev-assets/son-mum-4x4/photos` (gitignored).
- The ring is 12 stickers and the centre a regular 4 x 4 mini grid, minis about half a ring cell; the box art shows the same.
- Render-over-photo layover (`tools/sonmum4/layover_face.py`, meshes from `tools/sonmum4/export_mesh.gen.ts`; the face-to-photo homography is re-fitted, the model constants are not): Dice 0.925 on the shop photo, 0.927 and 0.903 on two faces of one oblique cubein photo; 28 sticker components per face.
- A 45 degree `Eu` turn in the browser reproduces the protruding wings and mini grids of the cubein mid-turn photo.
- The designer of the 4x4 is not documented in the sources found, so the credit line says only MF8 (the 3x3 names Mike Armbrust).

## Moves

21 slices: outer `U D L R F B` (90 degrees), half-cube `Uw Dw Lw Rw Fw Bw` (90 degrees), middle `M E S` and inner `Mr Ml Eu Ed Sf Sb` (45 degree steps). All are legal from solved. After one odd 45 degree turn only 13 stay legal (the half-cube and inner turns about the other two axes are bandaged); after the 90 degree turn all 21 are legal again.

## Scramble

See the header of `src/mixup/sonmumScramble.ts`. The generic Mixup scramble left about 45% of neighbouring son cells still moving together; the dedicated scrambler plays separating algorithms and checks a separation report (centre blocks, 2x2 quarters, neighbouring cells, wing pairs, pieces at home) before it stops. The shape-shifting finale ends with a [jumbling walk](jumbling-scrambles.md).

## Files

`src/mixup/sonmum4.ts` (pieces), `src/mixup/sonmumScramble.ts` (scramble), `tests/mixup/sonmum4.test.ts`, `tools/sonmum4/` (mesh export + layover), `public/favicons/mixup/4x4-son-mum-v1.svg`.
