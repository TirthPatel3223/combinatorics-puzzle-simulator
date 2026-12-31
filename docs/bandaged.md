# Bandaged, constrained and fused cubes (52 puzzles)

All 52 run on one engine, `src/bandaged/`. A puzzle is a list of cuts, the parts that turn about them, and what holds pieces together
(tiles, blocks, a shackle, a printed arrow). Everything else (which turns are blocked, jumbling stops, undo, scrambles, the panel) follows from that.

| Part | File |
| --- | --- |
| Definitions | `src/bandaged/specs/` (`rules` for arrows, limits and buttons, `tiled` and `big` for bandaged grids, `fused`, `boxes`, `shapes`) |
| Turns, blocking, stops, undo | `state.ts`, `model.ts`, `grids.ts`, `geom.ts` |
| Notation | `notation.ts` |
| Scrambles | `scramble.ts`, `specs/scrambles.ts` |
| Drawing and clicks | `render/`, `app.ts`, `ui/panel.ts` |
| Search, measuring, layovers | `tools/bandaged/` |

## How the engine works

- **Blocking.** A layer turns when no piece lies across its cut. A bar that sticks out of a layer blocks it. Nothing is hard-coded per position.
- **Limits.** Constrained cubes keep the standing of every face; a turn that would pass the stop is refused, and `R R` is not the same as `R'`.
- **Arrows and signs** travel with their edges. A face turns only the way its arrows point, or not at all under a no-entry sign.
- **Odd angles.** TriCube's edges also stop where another cut opens: at arccos(1/3) = 70.53° and its complements. Click mode "Next stop" goes from one to the next, and only to angles at which the turned pieces come clear of a cut that they lie across just beside it (`landsWell` in `state.ts`), so clicks in a row end where they began.
- **Fused cubes** have a separate axis for each cube in them.
- Refused moves say so, buttons of blocked parts are marked, and the status line counts what can turn.

## Sources

Shop texts and photos of each product, read on 2026-12-24 and 25, plus:
[Jaap's Latch Cube page](https://www.jaapsch.net/puzzles/latchcube.htm) (rule, and the 1,886,816 arrangements of the arrows),
[Jaap's Quarter-Turn page](https://www.jaapsch.net/puzzles/quarter.htm),
[Jaap's bandaged cube page](https://www.jaapsch.net/puzzles/bandage.htm),
[Jim Storer's Latch Cube page](https://www.cs.brandeis.edu/~storer/JimPuzzles/ZPAGES/zzzRubik3x3x3Latch.html),
[a write-up of the Constrained Cube 90](https://cyaeghauk.blogspot.com/2020/10/tomz-constrained-cube-90.html) and
[a review of the X2 Cube](https://www.sahmreviews.com/2017/03/moving-parts-x2-cube.html).
The twistypuzzles.com museum refuses automated visits, so it was not used.

| Product | Tab id |
| --- | --- |
| [TomZ Constrained Cube 90](https://www.thecubicle.com/products/tomz-constrained-cube-90) | `tomz-constrained-cube-90` |
| [TomZ Constrained Cube 180](https://www.thecubicle.com/products/tomz-constrained-cube-180) | `tomz-constrained-cube-180` |
| [TomZ Constrained Cube 270](https://www.thecubicle.com/products/tomz-constrained-3x3-cube-270) | `tomz-constrained-cube-270` |
| [TomZ Constrained Cube Ultimate](https://www.thecubicle.com/products/tomz-constrained-cube-ultimate) | `tomz-constrained-cube-ultimate` |
| [Okamoto Quarter-Turn Cube](https://www.thecubicle.com/products/okamoto-quarter-turn-cube) | `okamoto-quarter-turn-cube` |
| [Okamoto Latch Cube](https://www.thecubicle.com/products/okamoto-official-latch-cube) | `okamoto-latch-cube` |
| [Okamoto Latch Cube II (2 Latch Faces)](https://www.thecubicle.com/products/okamoto-latch-cube-ii-2-latches) | `okamoto-latch-cube-2` |
| [Evgeniy Cross-Road Bandage Cube](https://www.thecubicle.com/products/evgeniy-cross-road-bandage-cube) | `evgeniy-cross-road-cube` |
| [Tim Button Cube (1 Hole, 1/2)](https://www.thecubicle.com/products/tim-button-cube-1-hole-1-2) | `tim-button-cube` |
| [CubeStyle Constrained 3×3×2](https://www.thecubicle.com/products/cubestyle-constrained-3x3x2) | `cubestyle-constrained-3x3x2` |
| [VeryPuzzle Slip 3×3](https://www.thecubicle.com/products/verypuzzle-slip-3x3) | `verypuzzle-slip-3x3` |
| [David Tricky Cube V1](https://www.thecubicle.com/products/david-3x3-tricky-cube-v1) | `david-tricky-cube` |
| [Calvin's Padlock Bandaged 3×3](https://www.thecubicle.com/products/calvins-padlock-bandaged-3x3) | `calvins-padlock-cube` |
| [Calvin's Bandaged 2×2 (AI Asymmetric)](https://www.thecubicle.com/products/calvins-bandaged-2x2-ai-asymmetric) | `calvins-bandaged-2x2-asymmetric` |
| [Calvin's Bandaged 2×2 (AI Latch)](https://www.thecubicle.com/products/calvins-bandaged-2x2-ai-latch) | `calvins-bandaged-2x2-latch` |
| [Calvin's Bandaged 2×2 (AI Symmetric)](https://www.thecubicle.com/products/calvins-bandaged-2x2-ai-symmetric) | `calvins-bandaged-2x2-symmetric` |
| [Calvin's Maze-300 Cube](https://www.thecubicle.com/products/calvins-bandaged-3x3-maze-300-cube) | `calvins-maze-300-cube` |
| [Evgeniy Spiral Cube 3×3](https://www.thecubicle.com/products/evgeniy-bandaged-3x3-spiral-cube) | `evgeniy-spiral-3x3` |
| [CubeTwist Bandaged 3×3 DIY Kit](https://www.thecubicle.com/products/cubetwist-bandaged-3x3-diy-kit) | `cubetwist-bandaged-kit` |
| [Z Bandaged Cube 3×3 A](https://www.thecubicle.com/products/z-bandage-cube-3x3-a) | `z-bandaged-cube-a` |
| [Z Bandaged Cube 3×3 B](https://www.thecubicle.com/products/z-bandage-cube-3x3-b) | `z-bandaged-cube-b` |
| [Z Bandaged Cube 3×3 C](https://www.thecubicle.com/products/z-bandage-cube-3x3-c) | `z-bandaged-cube-c` |
| [Calvin's Bandaged 4×4 Challenger](https://www.thecubicle.com/products/calvins-bandaged-4x4-challenger) | `calvins-4x4-challenger` |
| [Evgeniy Bricks Cube 4×4](https://www.thecubicle.com/products/evgeniy-bandaged-4x4-bricks-cube) | `evgeniy-bricks-4x4` |
| [Evgeniy Fence Cube 4×4](https://www.thecubicle.com/products/evgeniy-fence-cube-bandaged-4x4) | `evgeniy-fence-4x4` |
| [Evgeniy Spiral Cube 4×4](https://www.thecubicle.com/products/evgeniy-bandaged-4x4-spiral-cube) | `evgeniy-spiral-4x4` |
| [WitEden AI Bandaged Cube](https://www.thecubicle.com/products/witeden-ai-bandaged-cube) | `witeden-ai-bandaged-cube` |
| [Evgeniy Spiral Cube 5×5](https://www.thecubicle.com/products/evgeniy-bandaged-5x5-spiral-cube) | `evgeniy-spiral-5x5` |
| [Chimera Bandaged 5×5 (Asymmetric)](https://www.thecubicle.com/products/chimera-bandaged-5x5-asymmetric) | `chimera-5x5-asymmetric` |
| [Harley Jammed 512 Cube](https://www.thecubicle.com/products/harley-jammed-512-cube) | `harley-jammed-512` |
| [Justin Pocket Change 5×5](https://www.thecubicle.com/products/justin-bandaged-5x5-pocket-change) | `justin-pocket-change` |
| [CubeTwist Bandaged Pyraminx](https://www.thecubicle.com/products/cubetwist-bandaged-pyraminx) | `cubetwist-bandaged-pyraminx` |
| [Okamoto & Greg Lattice Cube](https://www.thecubicle.com/products/okamoto-greg-lattice-cube) | `okamoto-lattice-cube` |
| [Eitan's TriCube](https://www.thecubicle.com/products/eitans-tricube) | `eitans-tricube` |
| [Calvin's Evil Twin 4×4](https://www.thecubicle.com/products/calvins-evil-twin-4x4) | `calvins-evil-twin-4x4` |
| [Devil Twin 5×5](https://www.thecubicle.com/products/devil-twin-5x5) | `devil-twin-5x5` |
| [Muscle Man 3×3-4×4-3×3](https://www.thecubicle.com/products/muscle-man-fused-3x3-4x4-3x3-puzzle) | `muscle-man` |
| [X-Cube Master](https://www.thecubicle.com/products/x-cube-master) | `x-cube-master` |
| [WitEden Camouflage 3×3×3](https://www.thecubicle.com/products/witeden-camouflage-3x3x3) | `witeden-camouflage-3x3x3` |
| [WitEden Roadblock I](https://www.thecubicle.com/products/witeden-roadblock-i) | `witeden-roadblock-1` |
| [WitEden Roadblock II](https://www.thecubicle.com/products/witeden-roadblock-ii) | `witeden-roadblock-2` |
| [Troy 3D-Star](https://www.thecubicle.com/products/troy-3d-star) | `troy-3d-star` |
| [Troy Truncated 3D-Star](https://www.thecubicle.com/products/calvins-troy-truncated-3d-star) | `troy-truncated-3d-star` |

## Nine big cubes from HKNowStore

The bandaged 4×4×4 to 6×6×6 of chunk 15 in [the missing list](hknowstore-missing-puzzles.md), in `specs/big.ts`. Ten were listed and
nine are built: **CT 4×4 Burr is the Wall Cube** with its bricks in another position
([Twisty Puzzles on the Wall Cube](https://twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=612)), and on the engine the Wall Cube reaches the
top face of the photo of the Burr Cube. CubeTwist's B234, which looks a likely second copy, is not one: it has 2×2 blocks, and no two
bricks of the Wall Cube stay together (`tools/bandaged/same.gen.ts`).

The photos come from the Twisty Puzzles museum (read on 2026-12-29), PuzzleMaster and SpeedCubeShop. hknowstore.com was not opened.

| Puzzle | Tab id | Photos | Faces read |
| --- | --- | --- | --- |
| CubeTwist Wall Cube 4×4 | `cubetwist-4x4-wall-cube` | [museum 612](https://twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=612) | all six |
| CubeTwist Bandaged 4×4 B234 | `cubetwist-4x4-b234` | [museum 538](https://twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=538) | all six |
| CubeTwist Bandaged 4×4 B334 | `cubetwist-4x4-b334` | [museum 530](https://twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=530) | all six |
| CubeTwist Bandaged 4×4 B443A | `cubetwist-4x4-b443a` | [museum 550](https://twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=550) | all six |
| CubeTwist Bandaged 4×4 B244 | `cubetwist-4x4-b244` | [museum 600](https://twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=600) | all six |
| CubeTwist Bandaged Revenge #3 | `cubetwist-bandaged-revenge-3` | [museum 599](https://twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=599) | all six |
| Calvin's Dia-Cube 4×4 | `calvins-dia-cube-4x4` | [museum 4682](https://twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=4682) | all six |
| Calvin's Burr-Cube-5 | `calvins-burr-cube-5` | [PuzzleMaster](https://www.puzzlemaster.ca/browse/cubepuzzle/otherrubiks/16087-burr-cube-5-bandaged-5x5x5-black-body) | all six |
| Calvin's Master 6×6×6 AI Bandage | `calvins-master-6x6-ai-bandage` | [SpeedCubeShop](https://speedcubeshop.com/collections/bandaged), black and white bodies | five |

Turns: face turns, inner layers and two layers together, on the 6×6×6 also the third layer and three layers together. Blocking is the
engine's: a layer turns when no piece lies across its cut. All are quarter turns, also on the four B-cubes, whose blocks stand like the
cubies of a cuboid.

**Guesses and assumptions**

- The 6×6×6: the hidden sixth face and the far corner follow from the symmetry of the four blocks.
- The colours are those of the specimen on the photos.

**Look.** These cubes and the ones in `specs/tiled.ts` are deliberately not drawn as they are made. The real ones mostly have thick
tiles on rounded single cubies, whose grid shows under the tiles. Here every piece is one solid with flat stickers, one on each side,
little rounding and a narrow gap (`bandagedLook` in `specs/common.ts`, `whole` in `grids.ts`). A solid is drawn as the largest boxes
that fit into its cubies; hidden cubies that can never leave a piece are drawn as a part of it. The turns go by the cubies as before.
The stickerless Z cubes and the metallized Padlock Cube stay without stickers and are only less rounded.

**Outer layers.** On the real 5×5×5 and 6×6×6 the corners and edges are thicker than the inner layers, and so they are drawn (`outer`
in `specs/big.ts`, an inner layer being 1): 1.12 on the Burr-Cube-5, as on the app's own 5×5×5 (the flattened faces of its photos give
about 1.11 to 1.15), and 1.2 on the 6×6×6 (about 1.17 to 1.26; the app's plain 6×6×6 has 1.33). The cuts stay one cubie apart, so
the turns do not change. The 4×4×4s have equal layers.

## What the photos settle, and what is a guess

A shop photo shows three faces, sometimes four with the cube in its box. Whatever sits on the hidden faces has to be worked out.

| Puzzle | Settled | Guess or assumption |
| --- | --- | --- |
| Constrained 90, 180, 270 | limits from the names and texts, same on all faces | - |
| Constrained Ultimate | white locked, yellow free, orange and red 90°, blue and green 180° (the museum's photos show all six centres) | - |
| Quarter-Turn Cube | a quarter clockwise from home, then only back; slit in each centre | - |
| Latch Cube | all twelve arrows (two old photos show the six faces) | - |
| Latch Cube II | two clockwise arrows on the blue face, on its white and yellow sides | the green face has the same two |
| Cross-Road Cube | the signs in the left column of the yellow face | all the other signs |
| Button Cube | three buttons | the other three, by symmetry |
| 3×3×2 | the two big layers never turn (so they have no buttons); a buyer calls it "essentially a 3x3x1 that looks like a 3x3x2" | - |
| X-Cube Master | the end layer of an arm turns alone only while the arm is whole; otherwise its pieces would stand over a gap | inferred: reviews say that it bandages, not where |
| Slip 3×3 | every piece spins in place | the shop sells it bare, the colours are ours |
| Tricky Cube | five faces | the picture on the bottom face |
| Padlock Cube | colours, shackle, the locked faces | - |
| Bandaged 2×2 (all three) | the bar that can be seen | where the second bar lies, from the names and what is left |
| Maze-300 | top, front, right, left | back and bottom |
| Spirals 3×3, 4×4, 5×5 | the visible faces | the hidden faces are single cubies |
| Bricks Cube | the visible faces | the hidden ones, from a search for a brick pattern that fits (`tools/bandaged/bricks.gen.ts`) |
| Fence Cube | all six faces | - |
| Challenger, Chimera, Pocket Change | the visible faces | back and bottom |
| Harley Jammed 512 | five faces | the bottom face |
| Z Cubes A, B, C | the visible faces | A and C have single cubies behind; B repeats three times round its corner axis |
| WitEden AI Cube | four corner blocks | the hidden corners, by symmetry of the tetrahedron |
| Bandaged Pyraminx | the tile on the yellow face | no other tile |
| Evil Twin | the mechanism, from a photo part-way through a turn | - |
| Devil Twin | outside, and the 4×4×4 + 3×3×3 | which layers turn, by analogy with the Evil Twin |
| Lattice Cube | Dino and Skewb cuts together | - |
| Camouflage 3×3×3 | a 4×4×4 with one cut glued | - |
| DIY Kit | block and one-bar patterns are on the shop's photo | the other ready patterns are ours |

Sizes were measured on the photos: the thin and thick layers of the Camouflage (0.6 and 1.2), the stars' middle layer (0.42) and the round cut of the Constrained cubes (0.61).

## Scrambles

A scramble is a list of real moves from the solved puzzle. The panel lists every one and plays every one, and undo goes back to solved.

Random turns alone are poor on many of these: a bandaged cube shuffles the same few pieces for a long time, because the way to the others leads through narrow places.
So a scramble first plays **algorithms**, each forwards or backwards, in random order, and then free turns. Of several walks the one that separates the most neighbours is kept.

**All the algorithms were found by searching this engine (`tools/bandaged/algs.gen.ts`). None is published.** Each one puts every bar, block, arrow and button back where one lay
and moves the colours on, so any of them can follow any other. Seven puzzles that hardly block themselves use free turns only.

Measured over 60 scrambles per puzzle (`bash tools/bandaged/mix.sh`), beside walks of 3000 free turns in brackets. *Away* is the share of pieces not in their own place (fixed centres count, so 1 is out of reach).
*Together* is the share of touching neighbours that still sit together; lower is better. No scramble came out solved.

| Puzzle | Algorithms | Moves (least/mean/most) | Away | Together |
| --- | --- | --- | --- | --- |
| TomZ Constrained Cube 90 | 6 | 95/95/95 | 0.82 (0.79) | 0.00 (0.05) |
| TomZ Constrained Cube 180 | 6 | 95/95/95 | 0.85 (0.86) | 0.00 (0.04) |
| TomZ Constrained Cube 270 | 6 | 93/95/97 | 0.86 (0.87) | 0.00 (0.03) |
| TomZ Constrained Cube Ultimate | 8 | 94/97/99 | 0.80 (0.78) | 0.00 (0.05) |
| Okamoto Quarter-Turn Cube | 6 | 95/95/95 | 0.82 (0.79) | 0.00 (0.05) |
| Okamoto Latch Cube | 6 | 94/95/96 | 0.72 (0.71) | 0.00 (0.04) |
| Okamoto Latch Cube II (2 Latch Faces) | 5 | 97/97/97 | 0.71 (0.69) | 0.00 (0.03) |
| Evgeniy Cross-Road Bandage Cube | 4 | 80/84/95 | 0.58 (0.54) | 0.25 (0.30) |
| Tim Button Cube (1 Hole, 1/2) | 6 | 87/103/109 | 0.78 (0.79) | 0.04 (0.08) |
| CubeStyle Constrained 3×3×2 | random turns only | 35/35/35 | 0.83 (0.74) | 0.30 (0.47) |
| VeryPuzzle Slip 3×3 | random turns only | 50/50/50 | 0.70 (0.68) | 0.00 (0.04) |
| David Tricky Cube V1 | random turns only | 35/35/35 | 0.70 (0.69) | 0.00 (0.05) |
| Calvin's Padlock Bandaged 3×3 | 6 | 79/85/96 | 0.89 (0.89) | 0.02 (0.07) |
| Calvin's Bandaged 2×2 (AI Asymmetric) | 3 | 35/65/85 | 0.91 (0.90) | 0.00 (0.11) |
| Calvin's Bandaged 2×2 (AI Latch) | 1 | 95/95/95 | 0.88 (0.91) | 0.00 (0.14) |
| Calvin's Bandaged 2×2 (AI Symmetric) | 3 | 35/68/85 | 0.90 (0.89) | 0.00 (0.15) |
| Calvin's Maze-300 Cube | 4 | 58/82/103 | 0.67 (0.65) | 0.02 (0.08) |
| Evgeniy Spiral Cube 3×3 | 3 | 73/92/101 | 0.73 (0.71) | 0.01 (0.05) |
| CubeTwist Bandaged 3×3 DIY Kit | random turns only | 35/35/35 | 0.70 (0.70) | 0.01 (0.07) |
| Z Bandaged Cube 3×3 A | random turns only | 35/35/35 | 0.71 (0.70) | 0.01 (0.07) |
| Z Bandaged Cube 3×3 B | 2 | 40/81/106 | 0.84 (0.78) | 0.03 (0.11) |
| Z Bandaged Cube 3×3 C | 5 | 77/84/94 | 0.68 (0.66) | 0.01 (0.06) |
| Calvin's Bandaged 4×4 Challenger | 5 | 121/126/130 | 0.94 (0.93) | 0.11 (0.06) |
| Evgeniy Bricks Cube 4×4 | 5 | 96/106/111 | 0.91 (0.89) | 0.11 (0.16) |
| Evgeniy Fence Cube 4×4 | 4 | 104/131/140 | 0.92 (0.90) | 0.12 (0.12) |
| Evgeniy Spiral Cube 4×4 | 9 | 123/137/150 | 0.96 (0.95) | 0.05 (0.05) |
| WitEden AI Bandaged Cube | 7 | 114/114/122 | 0.94 (0.94) | 0.09 (0.07) |
| Evgeniy Spiral Cube 5×5 | 9 | 186/201/211 | 0.90 (0.95) | 0.05 (0.05) |
| Chimera Bandaged 5×5 (Asymmetric) | 9 | 117/126/136 | 0.88 (0.87) | 0.03 (0.06) |
| Harley Jammed 512 Cube | 10 | 188/195/196 | 0.93 (0.94) | 0.28 (0.17) |
| Justin Pocket Change 5×5 | 7 | 120/128/141 | 0.91 (0.89) | 0.03 (0.06) |
| CubeTwist Bandaged Pyraminx | 2 | 78/78/78 | 0.39 (0.33) | 0.04 (0.13) |
| Okamoto & Greg Lattice Cube | random turns only | 45/45/45 | 0.91 (0.92) | 0.05 (0.09) |
| Eitan's TriCube (since then only the last two turns stop part-way) | 6 | 109/112/113 | 0.92 (0.89) | 0.01 (0.06) |
| Calvin's Evil Twin 4×4 | 8 | 118/127/130 | 0.78 (0.77) | 0.01 (0.04) |
| Devil Twin 5×5 | 12 | 145/161/173 | 0.88 (0.89) | 0.09 (0.06) |
| Muscle Man 3×3-4×4-3×3 | 11 | 112/116/126 | 0.97 (0.97) | 0.03 (0.04) |
| X-Cube Master | 10 | 88/106/110 | 0.88 (0.88) | 0.02 (0.04) |
| WitEden Camouflage 3×3×3 | 6 | 99/109/118 | 0.96 (0.95) | 0.17 (0.16) |
| WitEden Roadblock I | 12 | 105/112/122 | 0.94 (0.94) | 0.02 (0.04) |
| WitEden Roadblock II | 10 | 104/114/123 | 0.89 (0.89) | 0.11 (0.15) |
| Troy 3D-Star | random turns only | 35/35/35 | 0.70 (0.69) | 0.00 (0.05) |
| Troy Truncated 3D-Star | 6 | 77/84/93 | 0.70 (0.69) | 0.00 (0.05) |
| CubeTwist Wall Cube 4×4 | 6 | 105/112/123 | 0.95 (0.95) | 0.01 (0.04) |
| CubeTwist Bandaged 4×4 B234 | 6 | 81/88/96 | 0.95 (0.95) | 0.05 (0.10) |
| CubeTwist Bandaged 4×4 B334 | 8 | 81/86/91 | 0.87 (0.84) | 0.01 (0.10) |
| CubeTwist Bandaged 4×4 B443A | 10 | 91/98/102 | 0.94 (0.95) | 0.01 (0.05) |
| CubeTwist Bandaged 4×4 B244 | 7 | 92/101/104 | 0.96 (0.96) | 0.02 (0.06) |
| CubeTwist Bandaged Revenge #3 | random turns only | 40/40/40 | 0.87 (0.89) | 0.01 (0.16) |
| Calvin's Dia-Cube 4×4 | 6 | 165/172/179 | 0.94 (0.94) | 0.15 (0.14) |
| Calvin's Burr-Cube-5 | 9 | 154/165/184 | 0.94 (0.95) | 0.01 (0.04) |
| Calvin's Master 6×6×6 AI Bandage | 11 | 134/141/148 | 0.94 (0.95) | 0.11 (0.07) |

- **Harley Jammed 512** mixes slowest of all: 0.28 together, against 0.17 for a very long walk. More rounds or a longer walk (up to 300 moves) brought it to 0.22 at best.
- **Cross-Road Cube** keeps about a quarter of its neighbours together however long it is turned: the signs leave few roads open.
- **3×3×2** has few places for its pieces, and half turns hardly part them.
- **The nine big cubes** were also checked for reach over 40 scrambles each (`tools/bandaged/bigreach.gen.ts`; the B234 and Burr-Cube-5 over
  150): every piece that a walk of 20,000 free turns moves is moved by the scrambles, and every turn the walk uses is played.

## Photo layovers

`python tools/bandaged/layover.py` draws the final meshes over the photos, fits only the camera, and scores the colours (Dice, 1 = the same).
Each score stands beside that of a **wrong model** with all cuts pushed 5% outwards. Sheets (`real | model | blend | outlines`) go to `fit-out/bandaged/layover/`.

"In its box" is the second cube in the same shop photo, seen through the plastic, a gold seal and a printed card. It shows the left face as well, but reflections and the card cost score.

| Puzzle | Loose photos (right / wrong) | In its box (right / wrong) | Two photos at 0.85 |
| --- | --- | --- | --- |
| TomZ Constrained Cube 90 | 0.94 / 0.93, 0.84 / 0.82 | - | no |
| TomZ Constrained Cube 180 | 0.94 / 0.93, 0.84 / 0.82 | - | no |
| TomZ Constrained Cube 270 | 0.93 / 0.92 | 0.86 / 0.85 | yes |
| TomZ Constrained Cube Ultimate | 0.94 / 0.93 | 0.90 / 0.90 | yes |
| Okamoto Quarter-Turn Cube | 0.93 / 0.87 | - | no |
| Okamoto Latch Cube | 0.81 / 0.77, 0.79 / 0.74, 0.78 / 0.73 | - | no |
| Okamoto Latch Cube II (2 Latch Faces) | 0.83 / 0.80 | 0.68 / 0.65 | no |
| Evgeniy Cross-Road Bandage Cube | no photo fitted | - | no |
| Tim Button Cube (1 Hole, 1/2) | 0.88 / 0.83 | - | no |
| CubeStyle Constrained 3×3×2 | 0.89 / 0.86 | - | no |
| VeryPuzzle Slip 3×3 | no photo fitted | - | no |
| David Tricky Cube V1 | 0.88 / 0.81 | 0.69 / 0.64 | no |
| Calvin's Padlock Bandaged 3×3 | 0.85 / 0.83, 0.86 / 0.85, 0.85 / 0.85, 0.86 / 0.85 | - | yes |
| Calvin's Bandaged 2×2 (AI Asymmetric) | 0.92 / 0.88 | 0.82 / 0.76 | no |
| Calvin's Bandaged 2×2 (AI Latch) | 0.91 / 0.88 | 0.86 / 0.80 | yes |
| Calvin's Bandaged 2×2 (AI Symmetric) | 0.90 / 0.87 | 0.84 / 0.81 | no |
| Calvin's Maze-300 Cube | 0.87 / 0.81 | 0.81 / 0.79 | no |
| Evgeniy Spiral Cube 3×3 | 0.88 / 0.84 | 0.76 / 0.74 | no |
| CubeTwist Bandaged 3×3 DIY Kit | 0.90 / 0.84, 0.91 / 0.88 | - | yes |
| Z Bandaged Cube 3×3 A | 0.96 / 0.96 | - | no |
| Z Bandaged Cube 3×3 B | 0.96 / 0.96 | - | no |
| Z Bandaged Cube 3×3 C | 0.95 / 0.95 | - | no |
| Calvin's Bandaged 4×4 Challenger | 0.84 / 0.79 | - | no |
| Evgeniy Bricks Cube 4×4 | 0.90 / 0.83 | 0.78 / 0.75 | no |
| Evgeniy Fence Cube 4×4 | 0.86 / 0.79 | 0.85 / 0.80 | yes |
| Evgeniy Spiral Cube 4×4 | 0.85 / 0.78 | 0.77 / 0.72 | no |
| WitEden AI Bandaged Cube | 0.93 / 0.89, 0.92 / 0.89 | - | yes |
| Evgeniy Spiral Cube 5×5 | 0.80 / 0.75 | 0.78 / 0.71 | no |
| Chimera Bandaged 5×5 (Asymmetric) | 0.85 / 0.83 | 0.83 / 0.78 | no |
| Harley Jammed 512 Cube | 0.84 / 0.75, 0.83 / 0.77 | 0.73 / 0.70 | no |
| Justin Pocket Change 5×5 | 0.85 / 0.78 | 0.89 / 0.84 | no |
| CubeTwist Bandaged Pyraminx | 0.87 / 0.88 | - | no |
| Okamoto & Greg Lattice Cube | no photo fitted | - | no |
| Eitan's TriCube | 0.87 / 0.82 | - | no |
| Calvin's Evil Twin 4×4 | 0.90 / 0.81, 0.88 / 0.79 | - | yes |
| Devil Twin 5×5 | 0.84 / 0.75 | 0.82 / 0.73 | no |
| Muscle Man 3×3-4×4-3×3 | 0.75 / 0.69 | - | no |
| X-Cube Master | 0.92 / 0.87, 0.81 / 0.76 | - | no |
| WitEden Camouflage 3×3×3 | 0.94 / 0.90, 0.92 / 0.90, 0.92 / 0.89 | - | yes |
| WitEden Roadblock I | 0.80 / 0.73 | 0.42 / 0.54 | no |
| WitEden Roadblock II | 0.87 / 0.79, 0.89 / 0.79 | - | yes |
| Troy 3D-Star | 0.85 / 0.82, 0.79 / 0.76 | - | no |
| Troy Truncated 3D-Star | 0.76 / 0.70, 0.68 / 0.68 | - | no |

**The goal was two photos at 0.85 or more.**

- **Met by 10:** TomZ Constrained Cube 270, TomZ Constrained Cube Ultimate, Calvin's Padlock Bandaged 3×3, Calvin's Bandaged 2×2 (AI Latch), CubeTwist Bandaged 3×3 DIY Kit, Evgeniy Fence Cube 4×4, WitEden AI Bandaged Cube, Calvin's Evil Twin 4×4, WitEden Camouflage 3×3×3, WitEden Roadblock II.
- **One photo at 0.85 (19):** TomZ Constrained Cube 90, TomZ Constrained Cube 180, Okamoto Quarter-Turn Cube, Tim Button Cube (1 Hole, 1/2), CubeStyle Constrained 3×3×2, David Tricky Cube V1, Calvin's Bandaged 2×2 (AI Asymmetric), Calvin's Bandaged 2×2 (AI Symmetric), Calvin's Maze-300 Cube, Evgeniy Spiral Cube 3×3, Z Bandaged Cube 3×3 A, Z Bandaged Cube 3×3 B, Z Bandaged Cube 3×3 C, Evgeniy Bricks Cube 4×4, Evgeniy Spiral Cube 4×4, Justin Pocket Change 5×5, CubeTwist Bandaged Pyraminx, Eitan's TriCube, X-Cube Master. Mostly there is only one usable photo.
- **None at 0.85 (11):** Okamoto Latch Cube, Okamoto Latch Cube II (2 Latch Faces), Calvin's Bandaged 4×4 Challenger, Evgeniy Spiral Cube 5×5, Chimera Bandaged 5×5 (Asymmetric), Harley Jammed 512 Cube, Devil Twin 5×5, Muscle Man 3×3-4×4-3×3, WitEden Roadblock I, Troy 3D-Star, Troy Truncated 3D-Star. Outlines and cut lines agree (outline Dice 0.95 to 0.99), but thin stickers, shading and loose real layers cost colour score. Muscle Man's shoulders lean outwards on the photo, for example.
- **No photo fitted (3):** Evgeniy Cross-Road Bandage Cube, VeryPuzzle Slip 3×3, Okamoto & Greg Lattice Cube.

How far the scores can be trusted:

- The wrong model scores lower on nearly every photo, but on **stickerless cubes** (Constrained, Z Cubes) by only 0.01, because large plain faces look alike. There the darkness of the photo along the cut lines tells more, and it favours the right model.
- On the **Bandaged Pyraminx** the wrong model scores 0.01 higher, so its photo does not settle the depth of the cuts.
- **Roadblock I in its box** could not be fitted (0.42) and proves nothing.
- The **Evil Twin** mid-turn photo separates the two directions clearly: 0.88 for `U'`, 0.31 for `U`.

### The nine big cubes

`python tools/bandaged/layover_big.py` (after `layover.gen.ts`) does the same for these, one photo after another; sheets go to
`fit-out/bandaged-big/layover/`, the photos are in `dev-assets/bandaged-big/photos/` (not in the repository). Its camera starts from the
cube's corners as marked on each photo. A shop photo may be cropped off centre, so the camera's axis need not pass through the middle of
the cube. The second Burr-Cube-5 photo is cut off at two edges, and there the camera starts from the marked middles of twenty plates.

| Puzzle | Photo 1 (right / wrong) | Photo 2 (right / wrong) |
| --- | --- | --- |
| CubeTwist Wall Cube 4×4 | 0.88 / 0.83 | 0.89 / 0.86 |
| CubeTwist Bandaged 4×4 B234 | 0.93 / 0.90 | 0.93 / 0.89 |
| CubeTwist Bandaged 4×4 B334 | 0.93 / 0.87 | 0.89 / 0.85 |
| CubeTwist Bandaged 4×4 B443A | 0.92 / 0.87 | 0.91 / 0.86 |
| CubeTwist Bandaged 4×4 B244 | 0.91 / 0.88 | 0.93 / 0.89 |
| CubeTwist Bandaged Revenge #3 | 0.90 / 0.88 | 0.90 / 0.87 |
| Calvin's Dia-Cube 4×4 | 0.85 / 0.78 | 0.87 / 0.81 |
| Calvin's Burr-Cube-5 | 0.879 / 0.848 | 0.849 / 0.828 |
| Calvin's Master 6×6×6 AI Bandage | 0.88 / 0.86 | 0.91 / 0.88 |

On the second Burr-Cube-5 photo the outline is traced too, since the automatic cut-out loses a white plate against the white
background. The second 6×6×6 photo is the white-bodied cube in a hand: it is laid over the model with white plastic, two colours the other way
round, and the thumb left out.

**17 of the 18 photos reach 0.85**; the second Burr-Cube-5 photo stops at 0.849. There the colour fit drifts off the marked plates, so
the camera is then searched on the score itself, for the right and the wrong model alike.

## Limits

- There is no solver ladder for these puzzles.
- Logos and the maker's print on the tiles are left out.
- Stickerless pieces have their outside colours all the way through (`src/render/through.ts`), which is not taken from photos of the insides.
- Hidden faces marked as guesses above may differ from the real puzzle.
