# LimCube 4x4 Mixup I — Research, Geometry & Verification

Interactive 3D model at `?puzzle=mixup&mixup=limcube-4x4-mixup-i` (`Mixup` app, family `limcube4v4`, 200 moving pieces, 240 stickers).

## 1. Identity & Sources

- **Name:** FangShi LimCube **4x4 Mixup I** (also known as **LimCube Master Mixup Cube Type 1**, **Mixup #1**, designer **Guan Yang**, producer **LimCube / FangShi**, **2015**, ~78 mm, 261–270 g; black stickered 2015/2018 and stickerless reissue 2021).
- **Not to confuse with:**
  - *LimCube 4x4 Mixup II* (fully bandaged `2×2` centers, 206 pieces) or *LimCube 4x4 Mixup IV* (partially bandaged centers + `1×4` bars, 162 pieces) or *Master Mixup III*.
  - *WitEden 4x4 Mixup* / *Mixup Plus* / *Son-Mum 4x4* (45° middle-slice puzzles).
- **Sources used (assets kept in gitignored `dev-assets/limcube-4x4-mixup-1/`):**
  1. **TwistyPuzzles Museum (`pkey=5342`, "LimCube Master Mixup Cube Type 1"):** 200 moving pieces (`8` corners, `24` centers, `48` inner-X-centers, `48` middle-X-centers, `48` outer-X-centers, `24` two-colored edges), `40` stickers per face (`240` total), `36` pieces per middle ring, `78 mm`, `261 g`. Clear multi-face photos (`05342-01.jpg`, `05342-02.jpg`).
  2. **TheCubicle product listing (`fangshi-limcube-4x4-mixup-i`, 2018, 270 g):** black stickered `cubicle_00.jpg` (`U/F/R` solved 3-face photo beside the retail box) and `cubicle_01.jpg`.
  3. **TwistyPuzzles Forum guide (`t=37268`, Konrad 2021):** dead-on `501×501` face-on stickerless photo turned `30°` behind (`t37268_04.png`), orbit breakdown (`t37268_02..11`), and published pure 3-cycles / 6-cycles:
     - `(2U+ R2 2U- L2) × 2` (`Eu R2 Eu' L2 Eu R2 Eu' L2`) — 3-cycle of inner-X centers.
     - `[2D-:[L2,[2U-:R2]]]` (`Ed' L2 Eu' R2 Eu L2 Eu' R2 Eu Ed`) — 3-cycle swapping `1` outer edge and `2` inner-X centers.
     - `[2B+ L' : [R2, [2U+ : L2]]]` (`Sb L' R2 Eu L2 Eu' R2 Eu L2' Eu' L Sb'`) — pure inner-X 3-cycle.
     - `[2B-:M'] L' [2B-:M']' L` (`Sb' M3' Sb L' Sb' M3 Sb L`) — 6-piece orbit exchange (`2` centers + `4` middle/outer X-centers).
  4. **PeteTheGeek196 YouTube review (`Q9VB-B-taEI`, Nov 2015)** & **LimCube announcement (`t=28057`, Nov 2014)** confirming 4 layers per axis, unbandaged turning, and 30° middle-layer jumbles.

## 2. Cut Geometry & Constants

In normalized `[-1, 1]^3` cube units (rendered with shared Mixup `HALF_SIZE_MM = 33.0`; physical cube is ~78 mm):

- **`T_LIM4 = (sqrt(3) - 1) / (2 + sqrt(3)) = 3*sqrt(3) - 5 ≈ 0.19615242`:** corner cut (`[T, 1]^3`) and half-center width (`2×2` center occupies `[-T, T]^2`).
- **`C1_LIM4 = (1 - 2 * T_LIM4) / sqrt(3) ≈ 0.35085296`:** boundary between `InnerWing` (`B1`, `[T, C1]`) and `InnerEdgeA` (`B2`, `[C1, C2]`).
- **`C2_LIM4 = 1 / sqrt(3) ≈ 0.57735027`:** boundary between `InnerEdgeA` (`B2`, `[C1, C2]`) and `InnerEdgeB` (`B3`, `[C2, C3]`), mapping to `0` under `-30°`.
- **`C3_LIM4 = (1 + 2 * T_LIM4) / sqrt(3) ≈ 0.80384758`:** boundary between `InnerEdgeB` (`B3`, `[C2, C3]`) and the two-colored `Edge` (`[C3, 1]`), satisfying **`1 - C3_LIM4 = T_LIM4`**.

**Why `T_LIM4` instead of `T1_30`:** Rectified seam measurements across three independent Mixup I cubes gave `[T, C1, C2, C3]`: `t37268_04.png` = `[0.193, 0.346, 0.573, 0.800]`, `05342-02.jpg` = `[0.192, 0.351, 0.574, 0.799]`, `cubicle_00.jpg` = `[0.188, 0.350, 0.578, 0.804]`. All match `T_LIM4` (`[0.1962, 0.3509, 0.5774, 0.8038]`) and confirm the FangShi/LimCube 4×4 Mixup shell mold rather than WitEden's shallower `T1_30 ≈ 0.1830` (`[0.183, 0.366, 0.577, 0.789]`).

## 3. Pieces, Topology & Moves

- **200 pieces, 240 stickers (40 stickers per face: `10×10` outer cross minus `4×(4×4)` corner areas + `4` corners):**
  - **8 Corners** (`24` stickers): `[T, 1]^3`.
  - **24 Centers** (`24` stickers): every face center `[-T, T]^2` is split into a `2×2` grid across both orthogonal `0`-planes.
  - **24 Two-Colored Outer Edges** (`48` stickers): each half-edge `[C3, 1]` fuses its two `B4` flanks across the 45° diagonal into one convex two-colored `edge` piece spanning `[0, T]` or `[-T, 0]` along its edge axis.
  - **144 X-Center / Cross-Arm Wings** (`144` stickers, 1-colored): every face carries four `2×4` radial arms split across `0`, each half-arm holding `B1` (`InnerWing`, `[T, C1]`), `B2` (`InnerEdgeA`, `[C1, C2]`), and `B3` (`InnerEdgeB`, `[C2, C3]`).
- **Slices & legality:**
  - All 21 slices (`U, D, L, R, F, B, Uw, Dw, Lw, Rw, Fw, Bw` at 90°; `M, E, S, Ml, Mr, Ed, Eu, Sf, Sb` at 30°) are free from the solved state.
  - Every thin inner `30°` ring (`Eu, Ed, Mr, Ml, Sf, Sb`) turns exactly **36 pieces**.
  - After `30°`/`60°` middle turns shift centers into `InnerEdge` (`B2`/`B3`) slots and edges into `InnerWing` (`B1`) slots, perpendicular slices straddle/unblock authentically according to convex 3D SAT collision checks (`src/mixup/state.ts`).

## 4. Scramble & Verification

- **Scramble (`src/mixup/limcube4v4Scramble.ts`, Worker-backed via `scrambler.ts`):**
  1. 18 three-axis `90°`/`180°` outer, half-cube wide, and inner 4-layer turns breaking up all 24 centers, 24 edges, and 144 wings across X/Y/Z.
  2. Multi-round `30°`/`60°` middle-slice jumbles across `Eu, Ed, E, M, S, Mr, Ml, Sf, Sb` interleaved with perpendicular `90°`/`180°` turns to swap centers, inner-edges, wings, and outer edges across orbits.
  3. Closing 30-move `jumbleWalk`.
- **Unit tests (`tests/mixup/limcube4v1.test.ts`, `tests/mixup/engine.test.ts`, `tests/mixup/meshes.test.ts`):**
  - Verifies 200 pieces, 240 stickers, 40/face, 36/ring, exact face sticker rectangle bounds, all 4 Konrad/rline commutators, deterministic scrambles splitting all 6 `2×2` center sets + restoring cleanly on invert, an 80-move legal walk, and Manifold 3D watertightness + `< 0.01 mm³` pairwise overlap in solved, mid-turn (`Uw`, `Eu`, `E`, `U`), and scrambled states.

## 5. Photo Layover Results

Sheets (`rectified photo | 3D ortho render | 50/50 layover | photo + 3D outlines`) saved under `fit-out/limcube-4x4-mixup-1/`:

| Photo (face) | Overall Dice | IoU | Corners | Centers | InnerWings | InnerEdges | OuterEdges | Components |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Museum `05342-02` (`F`, Pink/Black) | 0.9097 | 0.8343 | 0.9510 | 0.8370 | 0.7789 | 0.8437 | 0.7054 | 40 |
| Museum `05342-02` (`R`, Yellow/Black) | 0.9073 | 0.8302 | 0.9542 | 0.7962 | 0.7060 | 0.7911 | 0.6328 | 40 |
| Museum `05342-01` (`F`, Red/Black) | 0.9036 | 0.8241 | 0.9475 | 0.8542 | 0.7877 | 0.8314 | 0.7034 | 40 |
| Museum `05342-01` (`R`, Yellow/Black) | 0.9064 | 0.8288 | 0.9385 | 0.8358 | 0.7859 | 0.8326 | 0.6984 | 40 |
| TheCubicle `cubicle_00` (`F`, Green/Blue) | 0.9076 | 0.8308 | 0.9599 | 0.7047 | 0.6970 | 0.7564 | 0.6406 | 40 |
| TheCubicle `cubicle_00` (`R`, Red/Pink) | 0.9277 | 0.8652 | 0.9563 | 0.8339 | 0.8090 | 0.8165 | 0.7096 | 40 |
| Forum `t37268_04` (`F`, Stickerless Red) | 0.8589 | 0.7528 | 0.9551 | 0.7942 | 0.8135 | 0.8134 | 0.7962 | 40 |

Perturbation sensitivity (`±30%` on `T_LIM4`, using the analytical face mask renderer): on `05342-02` (`F`), nominal `0.9119` drops to `0.8088` (`0.70×T`) and `0.8243` (`1.30×T`); on `cubicle_00` (`R`), nominal `0.9254` drops to `0.8195` (`0.70×T`) and `0.8251` (`1.30×T`).

## 6. Guesses & Known Limits

- **Internal depths & core radius:** Internal slanted planes match the 30° Mixup family scaled to `T_LIM4` with `coreRadius = 0.705` (no disassembly measurements were taken for hidden internal tracks/feet).
- **Sticker color scheme:** The shared Mixup renderer applies standard single-color per-face `FACE_COLORS[face]` (matching typical Western custom stickering and the 2021 stickerless `Master Mixup Type 1`), whereas factory 2015/2018 black-body batches use mixed opposite-face colors on the 4 cross arms (Green/Blue, Red/Pink, White/Yellow on TheCubicle; Yellow/Pink/Green with light-green arms on `05342-02`); cut geometry is identical.
- **Outer-edge foreshortened bezel:** On oblique photos (`05342-02 R`, `cubicle_00 F`), the outer plastic bevel and edge rounding reduce the peripheral outer-edge Dice relative to straight-on `t37268_04` (`0.7962`), while panel-4 outline inspection confirms aligned sticker boundaries across all 40 pieces.
