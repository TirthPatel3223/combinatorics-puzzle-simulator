# MF8 Quantum Cube V1, V2 and V3

Interactive 3D models of the first three **mf8 Quantum Cubes** (66 mm, shop names "Quantum Cube Air" = V1, "Quantum Cube V2", "Quantum Cube V3"). They are built inside `src/quantum4/` next to the [V4](mf8-quantum-cube-v4.md) as variants of the same engine: `?puzzle=mf8-quantum-cube-v1`, `-v2`, `-v3`.

## 1. What the four versions share and where they differ

Everything was read from one shop photo that puts V1, V2 and V3 side by side (`dev-assets/quantum-v123/photos/compare-v1-v2-v3.jpg`, labelled 1, 2, 3), then checked on separate photos (section 5).

All four use **the same 18 cut planes** (6 face planes and 12 edge planes at depth `CUT_D = 0.528`, as fitted on the V4). The 4 puzzles differ only in

1. **which of the cells those planes leave on the surface are glued into one piece** (bandaging), and
2. whether every face centre is cut by the two tilted **Central-X** planes.

| | outer pattern | face centre | pieces | outer pieces | stickers / face |
|---|---|---|---|---|---|
| **V1** | chiral: one diagonal per face | one piece (the logo rectangle) | 233 | 98 | 23 |
| **V2** | symmetric: X crossings (as V4) | one piece | 233 | 98 | 25 |
| **V3** | chiral (as V1) | Central X: 2 pentagons + 2 triangles | 263 | 116 | 26 |
| V4 | symmetric | Central X | 263 | 116 | 28 |

So **V2 is the V4 without its Central-X cut**, and **V3 is the V4 with the V1 outer pattern**. Twisty Puzzles (item 12974, section "Six-Sided: Cube (Shape Changing)", inventor Mr. Fok, 2025, 66 mm, 174 g) describes the V1 as "a bandaged Bagua Cube with split octagons combined with Mixup turns", with face turns in 45° steps, a 12-element symmetry group, and an outer pattern that "shares the symmetry group of the AI Cube". That matches the model: the 12 rotations of the tetrahedral group `T`.

### The chiral outer pattern (V1, V3)

On a face (lateral axis x to the right, row axis y up; `a = CUT_CROSS = 0.253`, `b = CUT_D = 0.528`, `e = EDGE_LINE = 0.747`) the pattern is unchanged by a half turn of the face, so it is given for the upper half and mirrored through the centre for the lower half:

- **X-edge row** (`y > b`): corner, a thin bar at `-b < x < -a`, the triangle under the diagonal `x + y = e`, and one big piece above it that also absorbs the right-hand bar. The other diagonal (`y - x = e`) and the seam `x = +a` are glued over.
- **Thin rows** (`a < y < b`): the thin bar at `x < -b` stays alone; the one at `x > b` is joined to the part of the side column above the diagonal. Trapezoid and two small triangles as on the V4.
- **Side columns** (`|y| < a`, `|x| > b`): the diagonal `x + y = e` splits each (mirrored on the left) into an upper piece and a lower triangle.
- **Centre cap** (`|x| < b`, `|y| < a`): one piece (V1), or the 4 Central-X pieces (V3).

The whole puzzle is the image of one face under the 12 rotations of `T`; a unit test maps the F face onto R, U and B and compares every sticker.

Source of every cell: `classifyChiralOuter` in `src/quantum4/pieces.ts`. A sticker is the union of the surface cells that share a label, so all stickers stay convex (tested: 0 non-convex).

## 2. Moves

Same 18 axes and notation as the V4 (6 faces in 45° steps, 12 edges at 90°, 180° and the 70.53° / 109.47° jumble stops), legality by straddling. What differs is only how heavily each version is bandaged, all measured on the engine:

| | solved | `R L` | `U F R` (quarter turns) |
|---|---|---|---|
| V2 | all 12 edges bandaged | frees UR UL DR DL | - |
| V1, V3 | all 12 edges bandaged | frees nothing | frees DR |

On V1 and V3 a 90° edge turn leaves only two faces turnable (four on V2 and V4). The Central-X pieces of the V3 split only after 45° twists and an edge lift (section 3); the 7-move centre-splitting conjugates of the V4 are blocked at their second move, so they are not used.

## 3. Scramble

`generateQuantumScramble(seed, variant)` is the V4 method (cube-shaped mixing of about 240 face and edge moves chosen to split joined neighbours, then a 16-36 move shape-shifting finish), applied per variant; the V3 replaces the finish with the centre-splitting phase below. All end with a [jumbling walk](jumbling-scrambles.md). It starts from solved, plays and lists every move, and replays and undoes exactly. Share of the 180 (V1, V2) or 228 (V3, V4) side-by-side surface pairs still sitting together as when solved, 12 seeds:

| | pairs joined | outer pieces moved | pieces sticking out of the cube |
|---|---|---|---|
| V1 | 0.9 % | 98 % | 33 |
| V2 | 1.9 % | 98 % | 35 |
| V3 | see below | 98 % | see below |
| V4 | 2.1 % | 98 % | 37 |

### V3 centre splitting

The V3 centre is two pentagons and two small triangles (24 pentagon-triangle pairs over the six faces). They used to stay together in 98 % of scrambles, because the V4's 7-move cube-shaped conjugates fail on the V3 (its edges are bandaged, so `U D` frees none), and a first version that only counted split pairs left about half of the face centres completely whole (33 of 72 over 12 seeds).

**Source:** JordiDKubos, *QUANTUM CUBE V3 MF8: Unboxing and other NEW FEATURES* (youtube.com/watch?v=IydChFGNPCc, transcript and frames read 2026-12-15). From 13:22 he works out the mechanism: edges and centres can swap roles; the V1 edge cut allows the DeCeTH-style 90° edge turn on one side only, the V2 cut on both; on the V3 the centre cut does the same for centres, "isolate the centre" first (16:44-17:31) and the edge turn is then not blocked, whichever way the centre sits. The frames around 17:25 show it: a face layer is turned so the white centre sits at an edge position, then a green/yellow edge block turns 90° and the centre comes apart. The footage is handheld and the transcript gives no move list, so the moves below come from searching the model, not from the video.

**What the search found:**
- Turns of 90° and 180° with edge turns of 90° and 180° never separate a pair: no state within 8 moves of solved has a turn that cuts one.
- With **45° face turns** they appear. Every split has the same skeleton: a 45° twist of both faces of an opposite pair (`R1 L-1`, `F-1 B1`, `U-1 D-1` ...), a 90° lift of a turnable edge, then turns through the lifted centre. Two examples from solved in the app's notation (`R+`/`R-` is a 45° turn, `UBq` a 90° edge lift, the last move is the split; each is legal and separates 2 pairs): `D R- L- DBq' L' F` and `U R+ L- UBq R L2 R- UBq`.
- A split leaves the puzzle out of shape, and a long chain of splits cannot be walked back (a beam search 25 deep from its end states stays at 12-19 pieces sticking out; the blocking pieces straddle the cut by 6-17 mm, so it is not a tolerance matter). **But a short, clean excursion can:** when everything after the edge lift is a cube-shaped turn (90° or 180° face turns), the way back is the undo of the lift, the undo of the twists and a finished cut, e.g. `D R- L- DBq' L' F` returns with `DBq F R L` to 6 turnable faces and 4 pieces sticking out. Excursions with a 45° turn or a second edge turn after the lift almost never come back (5 % against 13 % of the clean ones).

**Implementation** (`scramble.ts`): after the 240-move cube-shaped mix, `splitRounds` repeats (up to 14 rounds): 3 cube-style face turns, a search over clean excursions (`walkToSplit`) for one that breaks up a face centre that is still whole (a face counts once a small triangle is cut loose from both pentagons, 2 pairs), then `returnToCube` (breadth-first over the undo moves, at most 800 states, ending in at most 6 pieces sticking out and 5 turnable faces without re-joining a pair). Several hundred excursions are tried, about 13 % come back. If a face is still whole afterwards, `splitCenters` makes one last, shape-shifting excursion, kept only if at least two faces still turn, so the scramble never ends stuck. Every move is listed and played. The scramble runs in a Web Worker (`scrambleWorker.ts`, `scrambler.ts`), since it takes about 2.4 s.

**Result, 12 seeds:** 11 of 12 scrambles break up all six face centres (1 whole centre out of 72, was 33), 156 of 288 pairs split, 306-344 moves per scramble. It is **not** checked on the physical puzzle.

## 4. Meshes

Same builder as the V4 (`LOOK` constants: 0.36 mm gaps, 0.52 mm outer bevel, uniform black sticker borders). `tests/quantum4/variants.test.ts` builds every body of V1, V2 and V3 as a watertight single-component solid and checks that no two overlap by more than 0.01 mm³ in the solved cube and in a scrambled pose.

## 5. Photo layover

`tools/quantum4/export_variants.gen.ts` exports the final rounded F-face stickers; `tools/quantum4/layover_variants.py` rectifies each real photo of a face onto the face from its four outer plastic corners (each corner may move 4 % of the face side to remove the by-eye pick error) and compares sticker masks. Every photo is also scored against the other versions' models and against the mirror image of its own, so a score only counts if its own model wins. Sheets (real | render | blend | outlines): `fit-out/quantum-v123/` (not in git).

Sticker-mask Dice of the final model against each photo (corners refined; "raw" = my corner picks only), the same photo scored against every version's model, and the mirror image of the own model:

| version | photo | raw | **Dice** | own model best? | V1 / V2 / V3 / V4 model | mirror |
|---|---|---|---|---|---|---|
| V1 | shop comparison photo (label 1) | 0.857 | **0.940** | yes | 0.940 / 0.900 / 0.923 / 0.887 | 0.867 |
| V1 | TheCubicle V1 photo, white body, yellow face | 0.877 | **0.951** | yes | 0.951 / 0.897 / 0.924 / 0.883 | 0.864 |
| V1 | TheCubicle V1 black, logo face (330 px, oblique) | 0.690 | 0.779 | no | 0.779 / 0.791 / 0.775 / 0.774 | 0.748 |
| V1 | Twisty Puzzles item 12974 photo 1 (350 px, 45° view) | 0.743 | 0.808 | yes | 0.808 / 0.794 / 0.789 / 0.770 | 0.775 |
| V2 | shop comparison photo (label 2) | 0.718 | **0.888** | yes | 0.852 / 0.888 / 0.838 / 0.873 | 0.887 |
| V2 | TheCubicle V2 photo, yellow face, front on | 0.903 | **0.959** | yes | 0.919 / 0.959 / 0.904 / 0.947 | 0.960 |
| V3 | TheCubicle V3 black, top face (3/4 view) | 0.819 | **0.897** | yes | 0.889 / 0.854 / 0.897 / 0.860 | 0.822 |
| V3 | TheCubicle V3 black, logo face (3/4 view) | 0.723 | **0.852** | no (V1 0.855) | 0.855 / 0.829 / 0.852 / 0.827 | 0.839 |

Per family (best photo of each): V1 centre 0.97, corner 0.96, thin bar 0.94, X-edge pieces 0.94-0.97, trapezoid 0.95, small triangle 0.86, side-column pieces 0.89-0.96. V2 centre 0.97, corners 0.97, mid bar 0.97, X wings 0.97, small triangle 0.88. V3 corners 0.92, X-edge pieces 0.87-0.95, centre pentagons 0.96 but **centre triangles only 0.59-0.78**.

Reading it honestly:

- V1 (0.940, 0.951) and V2 (0.888, 0.959) reach the 0.85 target on two independent photos each, and V1 clearly prefers its own model over every other and over its mirror image (so the chirality is real). The two small V1 photos are 330-350 px and oblique; their stickers are a few pixels wide, so they are listed but not counted.
- V2 vs V4 differ only in the face centre, so they score close together (0.959 vs 0.947); the photo prefers V2 where the centre is plain.
- V3 reaches 0.897 and 0.852. Its outer pattern is clearly separated from V2 and V4 (0.897 vs 0.854 / 0.860; 0.852 vs 0.829 / 0.827), but against the V1 model (same outer pattern, plain centre) the V3 wins by only 0.008 on one photo and loses by 0.003 on the other: the photos are 3/4 views, and the four small Central-X stickers are the weakest family. The Central-X geometry itself is the V4's fitted one; the V3 comparison photo (white body, not scored) shows the same crossing at `y = +0.06`.
- Not independent: the V1/V2/V3 comparison photo was also used to read the glue pattern (it fixes which cells are joined, not shapes or depths).


## 6. Settled, guessed, open

**Settled:** the shared cut arrangement and depth (all photos lock onto the V4 lines); the glue pattern of every cell on one face of each version (23 / 25 / 26 stickers, matching the photos cell by cell); the Central-X offset toward the row that carries the one-sided thin bar (V3 photo: crossing at `y = +0.06`).

**Guessed:**

- How heavily the interior is bandaged. Only surface seams are visible; the model glues exactly the cells that share a sticker (as the V4 does), so a V1/V3 edge needs three face turns to come free. Worth one physical check by an owner: on a V1 or V3, do `U F R` (quarter turns) free the DR edge, and does `R L` leave all edges locked?
- Piece names and the designer (Mr. Fok is the museum's inventor for the V1; V2 and V3 credits not found).
- The handedness of the face assembly (which way the 3-cycle of face frames runs) cannot be read from one face; the chiral pattern itself is fixed by the photos (a mirrored model scores 0.07-0.09 lower on the two good V1 photos).

**Known limits:** V3 centres are broken up by the search of section 3, not by a verified algorithm; about 4 of 10 pentagon-triangle pairs stay together, and the scramble is 300+ moves. The V4's R and L faces use a row sign opposite to the tetrahedral image of its F face (`FACES` in `geometry.ts`); it only moves the Central-X offset on those two faces and was left as confirmed. V1 and V3 use right-handed frames (`faceFrame`).
