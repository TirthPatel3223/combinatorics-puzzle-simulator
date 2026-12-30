# Twisty Cuboid Family (88 cuboids and 20 cubes)

Research notes, taxonomy, exact geometry, algorithmic scrambling, and mechanical rules for the **Cuboids** gallery (`?puzzle=cuboids&cuboid=<id>`).

---

## 1. Complete Taxonomy (88 Real Cuboid Puzzles across 9 Families)

Every cuboid in the simulator is parameterized in exact doubled integer coordinates by per-axis layer thicknesses `(widthsX, widthsY, widthsZ)`, an optional center shift `shiftY`, optional multi-face `3×3×1` extensions (`capFaces`), optional internal splitting/fusion (`splitStyle`), and one of four physical mechanical rules (`domino`, `tower`, `brick`, `extended`).

| Family | Included Models | Mechanics |
|---|---|---|
| **N×N×N Cubes** | 2×2×2 to 21×21×21 | All three axes are alike, so the `domino` rule lets every slice turn 90°; nothing bandages. Scrambles are random turns of random slices. They are in the gallery for the solver rungs, which are the same at every size ([solver-rungs.md](solver-rungs.md)) |
| **Bricks & 3×5×7** | **3×5×7 Extended (Cube Corners)**, 2×3×4, **Maass 2×3×5**, 3×4×5, 4×5×6, **Calvin's Flat 2×4×6** | Extended `3×5×7` uses `[3,1,3] × [3,1,1,1,3] × [3,1,1,1,1,1,3]` (`7×9×11`, exact `3×3×3` cube corners) built on a `7×7×7` base (a proportional `1×1×1` `3×5×7` cannot mechanically exist) with exact AABB straddle bandaging; **Calvin's Flat `2×4×6`** uses `[1,1,1,1] × [1⁶] × [2,2]` (`4×6×4` proportions on TomZ's `4×4×6` core) combining straddle bandaging and outer cap bandaging; bricks enforce parity (90° same-parity, 180° mixed-parity) + axis-center support & connectivity |
| **2×2×N Towers** | 2×2×3, 2×2×4 (Rubik's Tower), 2×2×5, 2×2×6, 2×2×7 | Odd heights (`2×2×3, 5, 7`) are non-shapeshifting (`domino`); even heights (`2×2×4, 6`) shape-shift on a `2×2×2` core with cap bandaging |
| **3×3×N Towers** | 3×3×4 (Prop & **Cube4You Cubic**), 3×3×5 (Prop & Cubic), 3×3×6, 3×3×7 (Prop & Cubic), 3×3×8, 3×3×9 (Prop, Cubic I, **WitEden II Split Centers**), **WitEden 3×3×10 / 11 / 13 / 15 / 17 Type I & Type II** | Even heights (`3×3×4, 6, 8`) are `domino`; proportional odd heights (`3×3×5, 7, 9`) shape-shift on a `3×3×3` core; cubic variants (`[2,1,2]`, `[3,1,3]`, `[3,3,3]`) preserve a cube silhouette with straddle bandaging; **WitEden `3×3×9 II`** splits `U`/`D` centers at `x = ±1` (unlocking `2R`/`2L` after `F B'`); **WitEden `3×3×10–17 I`** pair a `9×9×9` core with stacked thin caps (`shiftY: 1` on `10 I`), while **Type II** replaces the middle equatorial band with solid `3×3` centers and `Z`-split equatorial edges |
| **4×4×N Cuboids** | 4×4×5 (Ayi Centered), 4×4×6 (TomZ) | Centered 4×4×5 is `domino`; 4×4×6 shape-shifts around a `4×4×4` core |
| **Floppies (1×N×M)** | **Calvin's Ideal 1×1×2 & 1×1×3**, **ZiinA 1×1×4**, 1×2×3, 2×2×1, 1×3×3 Floppy, **1×3×3 Super Floppy**, 1×4×4, 1×5×5, **ZePuzzles 1×6×6 & 1×7×7** | Ideal `1×1×N` rotate freely in `90°/180°` around `Y`; standard floppies turn 180° only; **Super Floppy 1×3×3** allows full 90° shape-shifting around its 4-arm spider |
| **Dominoes & Flats** | 3×3×2 (Rubik's Domino), 4×4×2, **WitEden 4×4×2 Camouflage**, 4×4×3, **5×5×3 (Kanyon)**, 5×5×4 (Ayi) | Mixed-parity flats turn 90° on U/D and 180° on sides; **5×5×3** is all-odd and shape-shifts in all 3 axes; **4×4×2 Camouflage** (`[2,1,1,2] × [2,2] × [2,1,1,2]`) shape-shifts and dynamically straddle-bandages on every axis |
| **Center-Shifted (iCubes)** | 2×2×3 Asymmetric, 2×2×5 Shifted, **WitEden 2×2×6 II (+1)**, **WitEden 2×2×7 Shifted**, **WitEden 3×3×2 Camouflage**, 3×3×4 i-Cube, 3×3×5 II (+1), 3×3×6 II, 4×4×5 CrazyBad | Truncated shape-shifting towers whose turning origin is offset by `+½` or `+1` layer so odd×even side faces turn 90° and bandage incomplete caps; **3×3×2 Camouflage** (`[2,1,2] × [2,2] × [2,1,2]`, `shiftY: +1`) aligns `y = +1` with a `3×3×3` core cut |
| **3×3×5 Mods & Roadblock** | **Cube4You Roadblock 3×3×5 V1/V2 & 3×3×7 V1/V2**, **Calvin's 3×3×5 L-Cube, T-Cube, Trio Cube, Crossoid (X-Cube), Temple Cube, Cross Cube** | **Roadblock V1** fuses the 4 top `U` edges (roadblocking `U`/`2U` until split `D` edges are brought up); **Roadblock V2** splits all 12 edges with C4-pinwheel middle edges; **Calvin's Multi-Cap Extensions** place `2`–`6` `3×3×1` caps onto a `3×3×3` core with exact non-convex cap bandaging |
| **Super Cuboids** | **WitEden Super 2×2×4, 3×3×3, 3×3×4, 3×3×4 :01, 3×3×5 I, II, :00, :01, 3×3×6**, **Calvin's Super 3×3×5, i-Cube, Semi-Super, L-Cube, T-Cube, Trio, Crossoid, Temple**, **TomZ Super 4×4×6** | Round cuts in the faces. WitEden's circles stay with the core (type 0) or go with the ring (type 1); Calvin's turn by themselves; the 4×4×6 has framed stickers instead. Everything about them is in [super-cuboids.md](super-cuboids.md) |

---

## 2. Exact Geometry of the Extended 3×5×7 (Cube Corners)

Verified against reference photography of the **TwistyTex / SAV / Ji Mod Extended 3×5×7** (reviewed on Kevin Sadler's *PuzzleMad*):

- **Base core:** `7×7×7` cube (`[-7, +7]³` in doubled coordinates, cuts at `±1, ±3, ±5`).
- **Outer face extensions:** every outermost layer along all three axes is extended to thickness **`3`** (doubled thickness `6`), while all inner slices keep thickness **`1`** (doubled thickness `2`):
  - **Y (3 layers):** widths `[3, 1, 3]` → total `7` (`[-7, +7]`), cuts at `±1` (`U, D`).
  - **X (5 layers):** widths `[3, 1, 1, 1, 3]` → total `9` (`[-9, +9]`), cuts at `±1, ±3` (`R, 2R, 2L, L`).
  - **Z (7 layers):** widths `[3, 1, 1, 1, 1, 1, 3]` → total `11` (`[-11, +11]`), cuts at `±1, ±3, ±5` (`F, 2F, 3F, 3B, 2B, B`).
- **Corner geometry:** every one of the 8 corners has exact dimensions **`3 × 3 × 3` — a perfect cube**!
- **Counts:** `5 × 3 × 7 = 105` total cells (`15` permanently hidden `1×1×1` interior core cells inside `[-3,+3] × [-1,+1] × [-5,+5]`, `90` exterior pieces, `142` stickers).
- **Exact straddle bandaging:** because `{±1} ⊂ {±1, ±3} ⊂ {±1, ±3, ±5}` and every piece is an exact integer AABB in doubled coordinates, a cut `axis = c` is physically legal **iff** no piece strictly straddles `c` (`boxMin[axis] < c < boxMax[axis]`). For instance, turning `R` (`x ≥ +3`) by 90° swings the `3×3×3` corners into `z ∈ [-7, -1]`, straddling `z = -3` and `z = -5` (`2B` and `B` immediately bandage!) while leaving `z = -1` (`3B`) open.

---

## 3. Unified Zero-Collision Engine

Every piece is tracked by its exact integer bounding box `Box6 = [x0, x1, y0, y1, z0, z1]` and exact orientation index in the 24-element proper cube rotation group `CUBE_GROUP`.

1. **Zero-Collision Guarantee:** Whenever no piece strictly straddles a cut plane `axis = c`, the puzzle partitions strictly into `min ≥ c` and `max ≤ c`. Rotating one half-space around `axis` is a rigid isometry preserving `axis`, so the two half-spaces remain 100% interior-disjoint forever.
2. **Parity Rule (`domino` & `brick`):** An axis permits 90° turns only when its two perpendicular faces match (identical widths for `domino`; matching odd/even parity for `brick`). Mixed-parity axes enforce 180°-only turns.
3. **Cap-Track Bandaging (`tower` & Center-Shifted iCubes):** Inner `M×M×M` core cuts (`|c| < M`) are always free; any outer cap cut (`|c| ≥ M`) requires all `M²` grid cells immediately outside `c` to be occupied (no broken track or overhanging cap).
4. **Axis Support & Connectivity (`brick` & Super Floppy):** Turning any slice requires its rotation-axis center cell(s) immediately outside `c` to be occupied, all moving pieces face-connected to those center cell(s), and the post-move puzzle to remain a single face-connected component.
5. **Procedural Rounded Geometry:** `buildRoundedBox(hx, hy, hz, r)` computes the exact analytic-normal Minkowski sum of any rectangular prism with a sphere, and `buildRoundedSticker` generates bevel-skirted rounded-rectangle vinyl stickers with identical uniform black margins on `1×1`, `3×1`, `2×1`, and `3×3` faces. Edges are rounded by 0.04 of a cubie (`LOOK.cornerRadius`): crisp, only softened. Many real puzzles are rounder; the sharper look is a choice of this app. Stickers nearly fill their piece: the border is 0.06 to 0.1 of a cubie, more on puzzles with more layers (`stickerMarginOf`), and their corners are rounded by 7% of the shorter side, at most 0.1 (`stickerCorner`).

### Outer layers of the big cubes

From the 5×5×5 on, the outer layers of the cubes are drawn thicker than the inner ones, so corners are the largest pieces, edges are oblong and centres are the smallest. Real cubes need this: with a face turned 45°, the inner tip of its corner lies `√2·c` from the axis (`c` = distance from the middle to the outermost cut), and past the side of the cube nothing would hold it. So the outer layer must be thicker than `(√2 − 1)·c`, plus room for the corner's stalk. `outerLayer(n) = max(1, (√2 − 1)(n/2 − 1) + 0.5)` in `src/cuboids/proportions.ts` puts half a layer there, which agrees with product photographs (outer layer ÷ inner layer, read off by eye, ±0.1):

| Cube | Must exceed | Drawn | Measured |
|---|---|---|---|
| 2×2×2 to 4×4×4 | ≤ 0.41 | 1 | – |
| 5×5×5 | 0.62 | 1.12 | ShengShou Legend 1.03, MoYu AoChuang V6 1.27 |
| 6×6×6 | 0.83 | 1.33 | ShengShou 1.1, MoYu AoShi V4 1.43 |
| 7×7×7 | 1.04 | 1.54 | ShengShou 1.47, DianSheng SMC 56 mm 2.0 |
| 8×8×8 | 1.24 | 1.74 | SengSo MoSheng 1.48, ShengShou 1.7 |
| 9×9×9 | 1.45 | 1.95 | DianSheng Galaxy 1.96, SengSo MoSheng 1.9 |

Only the drawing changes. The engine keeps equal whole-number layers, and `drawnBox` in `src/cuboids/model.ts` stretches them when a piece is placed, picked or meshed. The stretch is odd and the same on every axis, so it goes with every turn. The solver's rung files also have equal layers; `asDrawn` in `src/rungs/data.ts` stretches their stickers in the same way.

### 10×10×10 to 21×21×21

Every slice turns and nothing blocks; a 21×21×21 has 60 slices. `10R` is the tenth layer from the right.

| Cube | Modelled on | Shape |
|---|---|---|
| 10, 11 | MoYu MeiLong, QiYi | flat, sharp edges |
| 12 | MoYu MeiLong | flat, sharp edges |
| 13, 14, 15, 16 | YuXin HuangLong | flat, sharp edges (the real ones are rounded) |
| 17 | YuXin HuangLong | pillowed |
| 19 | SengSo | pillowed |
| 21 | MoYu | pillowed |
| 18, 20 | **a guess**: no maker was found for an 18×18×18, and the only 20×20×20 found is Matt Bahner's own (2022) | drawn like the 17, 19 and 21 |

Cubes of the same size from other makers can look different: MoYu's 13×13×13 and 15×15×15 are pillowed.

**Shape** (`src/cuboids/proportions.ts`), in thicknesses of an inner layer, for a cube with n layers and c = n/2 − 1:

- Outer layer, up to 16: (√2 − 1)·c + 0.5, the rule of the smaller cubes. Photographs (`tools/bigcubes/fit.py`) give 2.22 for the 10 (rule 2.16), 2.88 for the
  13 (2.78) and 2.86 for the 14 (2.99), so it is within 5%. A review of the YuXin 13×13×13 measures 16.5 mm corners and 5.9 mm centres, which is 2.80.
- Outer layer, from 17: 0.65·c. Pillow, the corner's coordinate over half the width at the middle of a face: 0.806. Every face is a piece of a sphere.
  Single photographs give 5.23 and 0.784 (17), 5.84 and 0.766 (19), 5.56 and 0.865 (21). On one photograph the two numbers and the camera can make up for
  each other, so the means of the three are used for all.
- Edges: 13 to 16 have the edges of the 11×11×11, by choice. The YuXin cubes have rounded edges and corners, about 0.9 to 1.6 in radius.

The bent outline leaves every cut where it was and looks the same from all 24 directions, so each piece stays in its own cell and no turn can make two touch.

**Layover.** `tools/bigcubes/mesh.gen.ts` writes the meshes the app draws and `tools/bigcubes/layover.py` lays them over product photographs with the shape held
fixed; only the camera is found. Dice of the front face, and how many of its tiles have the right colour in the middle:

| Photograph | App | Tiles | Outer layer 20% thinner | Outer layer 1.2 | Flat |
|---|---|---|---|---|---|
| MeiLong 10 | 0.853 | 100% | 0.823 | 0.704 | |
| QiYi 10 \* | 0.875 | 100% | 0.827 | 0.682 | |
| YuXin 10 \* | 0.893 | 100% | 0.803 | 0.602 | |
| MeiLong 11 \* | 0.824 | 100% | 0.790 | 0.691 | |
| QiYi 11 \* (solved) | 0.996 | | 0.967 | 0.906 | |
| YuXin 11 \* | 0.850 | 100% | 0.792 | 0.548 | |
| MeiLong 12 \* | 0.826 | 100% | 0.783 | 0.617 | |
| YuXin 12 \* | 0.878 | 100% | 0.859 | 0.755 | |
| YuXin 13 | 0.822 | 100% | 0.809 | 0.737 | |
| YuXin 14 | 0.903 | 100% | 0.929 | 0.888 | |
| YuXin 15 \* (solved) | 0.966 | | 0.981 | 0.885 | |
| YuXin 16 \* (solved) | 0.947 | | 0.982 | 0.937 | |
| YuXin 17 | 0.809 | 100% | 0.636 | 0.530 | 0.603 |
| SengSo 19 | 0.846 | 99.7% | 0.747 | 0.620 | 0.588 |
| MoYu 21 | 0.826 | 100% | 0.812 | 0.514 | 0.650 |
| MoYu 15, pillowed \* (not in the app) | 0.838 | 99.6% | 0.837 | 0.570 | 0.579 |

\* not used in the fit. What this does and does not show:

- Seven of the sixteen are below 0.85, the target of the playbook. The photographs are only 900 to 1200 pixels wide and the checkers fine: the model against
  itself, one pixel off, already loses 0.03 to 0.09. The tiles are in the right places, but their borders can be a pixel or two off.
- On the 14, 15 and 16 a 20% thinner outer layer scores higher. It makes up for the rounded edges that the real cubes have and the app's do not. The MoYu 15 does
  not tell the two apart.
- The right and top faces are seen at a slant. They fit on some photographs (YuXin 12: 0.85 and 0.83, YuXin 16: 0.92, QiYi 10: 0.86). On others the camera was not
  found well enough for them to say anything (14, 19, 21, MeiLong 12, MoYu 15).
- 13 to 17, 19 and 21 have one photograph each of the cube modelled, not the two of the playbook, and 18 and 20 have none.

**Drawing.** Pieces that are copies of one another under a rotation of the cube share one geometry (`src/cuboids/render/bigCube.ts`), so the 2,402 pieces of a
21×21×21 take 217 draw calls. **Scramble:** 20·(n − 2) random slice turns, all listed and played. From about 100 turns on, a sixth of the centres are on their own
face, which is what chance gives.

---

## 4. Authentic Algorithmic Cuboid Scrambling (`src/cuboids/scramble.ts`)

Just like Curvy Copter Plus, naive random moves fail to properly scramble cuboids because a single 90° turn immediately bandages outer thin layers or cap layers, trapping the walk inside a 3×3×3-like core while leaving outer strips in solved blocks. Each cuboid family uses a dedicated multi-phase algorithmic scrambler:

- **Extended & Cubic (`3×5×7` Extended, Cubic `3×3×5 / 7 / 9`):**
  1. Full-depth cuboid-preserving scramble across **every** slice depth (`F2, 2F2, 3F2, 3B2, 2B2, B2, R2, 2R2, 2L2, L2, U2, D2`; plus 90° `Y` turns on Cubic `3×3×N`).
  2. Interleaved **Axis-Crossing Orbit-Exchange Conjugates** `(A B_opp' M2 A' B_opp)` across all 3 axes (e.g., `(F B' U2 F' B)`, `(2F 2B' 2R2 2F' 2B)`, `(R L' 3F2 R' L)`) that cross pieces between orthogonal orbits and snap back to unbandaged cuboid shape so outer thin layers unlock and mix again.
  3. Shape-shifting & straddle-bandaging finale starting from an outer cut.
- **Center-Shifted iCubes (`CrazyBad 4×4×5`, `3×3×5 II`, `3×3×6 II`, `3×3×4 iCube`, `2×2×3 / 2×2×5 Shift`):**
  1. Interleaves independent cap turns (`U`, `2U`, `D`) and core Y turns with full-orbit cuboid-preserving algorithms that return all caps flush to `+Y` so `U`/`2U`/`D` stay unlocked: the **7-move Universal Cap J-Swap** `(R2 D R2 D2 F2 D R2)` (all 8 orientations — swaps 2 adjacent corners + adjacent edge strips on every top cap layer and bottom cap `D` when present), the **4×4 Inner Wing-Splitter & 2-Center Swap** `(2R2 R2 D 2R2 R2 D2 2F2 F2 D 2R2 R2)` on `4×4×5 CrazyBad` (splits all 4/4 wing-edge pairs and breaks inner 2×2 centers out of `D4` into full `S4`), and **9-move pure 3-corner cycles (`Aa`-perm)** `(R B' R F2 R' B R F2 R2)`.
  2. Full core shape-shifting walk scattering caps across all 6 faces.
- **Calvin's Flat `2×4×6` (Extended/Bandaged Tower on `4×4×6` core):**
  1. Pure 180° cuboid-preserving mix across all 12 slices while unbandaged.
  2. 90° Y-axis turns interleaved with unstraddled `cut = 0` (`2R2/2L2/F2/B2`) swaps `(mid2 ySl mid2 ySl' mid2)` and realigning outer 180° turns (Kevin Sadler's 3-stage `2×4×6` method).
  3. Full 3-axis shape-shifting & straddle-bandaging finale.
- **Symmetric Shape-Shifting Towers (`2×2×4`, `2×2×6`, `3×3×5`, `3×3×7`, `3×3×9`, `4×4×6`):**
  1. Multi-layer cuboid-shape mixing using classic cuboid cap-swap algorithms `(V2 C V2 C' V2)` across every stacked cap depth (`U, 2U, 3U, D, 2D, 3D`) before shape-shifting locks them.
  2. Core shape-shifting finale.
- **Dominoes, Non-Shapeshifting Towers & Bricks:**
  - Dominoes interleave classic cuboid swap algorithms `(V2 H V2 H' V2)` & `(V2 H2)3` with strictly alternating horizontal/vertical moves across all depths.
  - Shape-shifting bricks (`2×3×4`, `3×4×5`, `4×5×6`, `2×4×6`, `5×5×3`) run cuboid-preserving mixing + symmetric orbit-exchange conjugates `(A B_opp' M2 A' B_opp)` before a shape-shifting finale.

---

## 5. Sources & References

- Big cubes: product pages and photographs of thecubicle.com, speedcubeshop.com, and the speedsolving.com wiki page on huge cubes (through search results).
- TheCubicle Cuboids Catalog (120 real production cuboids: WitEden `2×2×4`–`2×2×7`, `3×3×4`–`3×3×9 I/II`, `3×3×5 II`, `2×2×3 Asymmetric`, MF8 `2×3×4`, `3×4×5`, `4×5×6`, Calvin's `2×4×6`, `3×3×4 i-Cube`, `CrazyBad 4×4×5`, Ayi `4×4×5` & `5×5×4`, TomZ `4×4×6`, Kanyon `5×5×3`, QiYi `1×3×3 Super Floppy`, ZePuzzles `1×4×4` & `1×5×5`, `3×5×7 Cuboid (Ji Mod)`).
- Kevin Sadler (*PuzzleMad*), review & solved/scrambled photography of **TwistyTex's Extended 3×5×7 Cuboid** and the extended ultimate shapeshifter family (SAV `3×5×7`, Jeremy `4×6×8`, Traiphum `5×7×9`).
