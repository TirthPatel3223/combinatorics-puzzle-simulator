# MF8 Son-Mum 3x3 V1 — research, geometry and verification

Mike Armbrust's Son-Mum Cube (MF8, 2017; Twisty Puzzles pkey=7900; 66 mm, 200 g). A Mixup cube whose
face centres each carry a 3x3 "son". Built as the `son-mum` family of the Mixup app:
`?puzzle=mixup&mixup=3x3-son-mum-v1`. (The V2 is a different puzzle, see the V2 notes; pkey=3518 is the
Shallow Mixup / Son-Mum II, pkey=7757 the LimCube 30° Son-Mum.)

## Sources
- Museum text: "A Mixup cube with different cut depths, adding additional piece types ... these new cuts split
  up the face pieces into nine pieces."
- Shop text (TheCubicle): outer 3x3 with a smaller 3x3 on each centre; bandages; the inner 3x3 can be
  scrambled along with the outer 3x3 at irregular points.
- fan2cube.fr/sonmum1.php and sonmum2.php: notation (outer faces H,B,A,P,G,D = 90°; inner-layer turns
  h,b,a,p,g,d = 90°, h0 = 45°) and the solve (return to cube form, form the centres with `h0 A² h'0`,
  solve as a 3x3x3, fix parity and orientation). Its drawings (`sonmum-H/-ph/-h0.jpg`) show that `H` is the
  thin outer top layer and `h` is the whole middle band, i.e. the stock 3-layer Mixup slice set.
- Photos (no owner photos; shop and museum shots only): museum 7900-01/-02, TheCubicle black/primary/stickerless.

## Geometry (half-edge = 1)
- Face = 4 corners `[b,1]²`, 4 bars `[-b,b]×[b,1]`, and the centre region `[-b,b]²` split by seams at ±a
  into a 3x3 of nine son pieces: 17 stickers per face, 102 in all. Pieces: 8 corners + 12 edges + 54 son = 74.
- **b = 2a = 2/(1+2√2) = 0.5224, a = 1/(1+2√2) = 0.2612** (the same constant as Mixup Plus's `D_IN_PLUS`).
  - Photo fit of the top face of museum 7900-02 (forward model of the 17 stickers + 8-DOF homography,
    calibrated on the outer cube edge): free fit b = 0.527, a = 0.264; b = 2a costs 0.033, b = 0.5 costs
    0.062, b = 0.6 costs 0.14.
  - It is also fixed by the 45° realignment condition `b = (1-a)/√2`: after a 45° slab turn the son seam
    `u = ∓a` of a face lies exactly on the layer plane `x = b`, so the nine pieces of a centre can be split
    between layers. With the seams at `a = b/2` this gives `b = 1/(√2 + 1/2)`.
- Son cells are convex: in the face frame `(u, v, z)` with `k = √2·b`, each in-plane axis has a class
  (low / middle / high column) picking the slanted walls `s + z = k` and `z - s = k`; every cell has
  `b ≤ z ≤ 1` and `|s| ≤ b`. At the face the walls fall on `s = ±a` because `1 - k = a`. The middle column of
  the middle row is a square pyramid with its apex at `z = k`.
- Turns: outer layers `z > b` etc. 90°; middle slabs `|s| ≤ b` in 45° steps (`E`, `M`, `S` in the app;
  fan2cube's `h0`, clockwise seen from above, is one step of `E'`, because `E` follows `D` and so turns counter-clockwise from above).
- **Guessed**: the interiors of the pieces (stems to the core are not modelled; the dark ball core is only
  decoration) and exact sticker margins. Corner/edge pieces keep full stickers, so a slab turned 45° bulges
  past the cube, as in the fan2cube `h0` drawing.

## Engine facts
- It is a plane-cut puzzle: the moving and stationary sets are separated by the slice planes, so legality is
  the straddle test only; the Mixup engine is reused unchanged (`src/mixup/sonmum.ts` only builds pieces).
- All nine slices are legal from solved. fan2cube's `h0 A² h'0` is `E' F2 E` here, and its mirror is `E F2 E'`; the first swaps F with R (fan2cube: "(A)<->(D)"), the mirror F with L. Each changes exactly the four front corners, the
  front edges `UF`, `DF` and the neighbouring edge, six son pieces of the front block and six of the left
  (right) block: the fan2cube centre-swapping macro.

## Scramble (separating algorithms)
The first scramble was only random legal turns and left 21–33% of same-block son pairs still moving
together, with each face holding pieces from about three home blocks. It was rebuilt the way the Curvy Copter
Plus one is: find algorithms, then chain them.
- **Search** (`tools/sonmum1/find_algs.gen.ts`): every `X Y X'`, `X Y1 Y2 X'` and `X1 X2 Y X2' X1'` with `X` a
  45° slab turn (odd steps ±1, ±3) and `Y` outer turns. 699 distinct sequences return to cube form. In cube
  form every turn is legal and a piece only ever sits in a slot of its own shape class (centre pyramid,
  edge cell, corner cell), so they work from any cube-form state and can be chained.
- **Families found** (pieces moved, son pieces moved, same-block pairs split out of 216):
  - slab around opposite half-turns, `E L2 R2 E'`: 38, 24, 72 (strongest; 12 sequences by symmetry);
  - slab around adjacent half-turns, `E L2 F2 E'`: 33, 21, 63;
  - single conjugates, `E' F2 E` (= fan2cube `h0 A² h'0`, F↔R) and `E3 F2 E3'`: 36 pairs.
- **Random chains are too slow** (24 rounds still leave 12% fused); **choosing the best of 14 candidates per
  round** reaches 6.5% after 8 rounds and about 4% after 10 (`tools/sonmum1/mix_experiment.gen.ts`).
- **Recipe** (`src/mixup/sonmumScramble.ts`): 8 plain face turns; 10 rounds of a face turn plus the candidate
  algorithm that splits the most still-fused pairs (each must return to cube form); then 3 shape-shifting
  rounds (an unfinished 45° slab turn and outer turns) that leave the cube out of shape and bandaged, as
  fan2cube's first solving step ("return to cube form") implies, and a [jumbling walk](jumbling-scrambles.md). About 65 moves, ~0.27 s, every move listed
  and played. Over 40 seeds: 4.7% of same-block pairs still fused on average (worst 9.7%), 72 of 74 pieces
  moved, ~41 pieces off cube shape.

## Verification
- `tests/mixup/sonmum.test.ts` (9 tests): constants, 74/102 counts, 17 stickers per face, face rectangles on
  the cut lines, one sticker polygon per sticker, legal slices from solved, the macro's exact changed set,
  rigid blocks under outer turns, the three algorithm families with their exact effects, and the scramble
  (separation, shape-shift, exact undo). The shared mesh test also checks
  watertightness and `< 0.01 mm³` overlap (solved, mid-turn sweeps, scrambled).
- Render over photo (`tools/sonmum1/export_mesh.gen.ts`, `layover_face.py`): the real final meshes,
  homography re-fitted on the render, sticker-mask Dice: museum 7900-02 top face 0.939 (corners 0.905, bars
  0.954, son block 0.932); TheCubicle black.jpg front face 0.929 (0.920 / 0.960 / 0.927).
- Browser check: renders, `E` gives the 45° bulged slab, Scramble lists its moves, no console errors.

## Not done
- A perspective layover of the 45° turn against a real photo (only the fan2cube drawing exists), and an
  independent check of the son-piece interiors; both need a real photo or video of the move.
