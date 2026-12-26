# LimCube 4x4 Mixup II — Research, Geometry & Verification

Interactive 3D model at `?puzzle=mixup&mixup=limcube-4x4-mixup-ii` (`Mixup` app, family `limcube4v4`, 206 pieces, 222 stickers).

## 1. Identity & Sources

- **Name:** FangShi LimCube **4x4 Mixup II** (originally released 2015 in black/white body alongside versions I and IV; also re-released later in stickerless 78 mm form as **LimCube Master Mixup II**).
- **Not to confuse with:**
  - *LimCube 4x4 Mixup I* (unbandaged 2×2 split centers, 224 pieces / 240 stickers) or *LimCube 4x4 Mixup IV* (partially bandaged centers on F/B/R/L, 162 pieces / 178 stickers).
  - TheCubicle's `limcube-master-mixup-ii` catalog thumbnail (`limcube1.jpg`), which illustrates a different wide-arm 4-band puzzle, or *WitEden 4x4 Mixup* / *Son-Mum 4x4* (45° middle-slice puzzles).
- **Sources used (assets kept in gitignored `dev-assets/limcube-4x4-mixup-ii/`):**
  1. **TheCubicle product listing (`fangshi-limcube-4x4-mixup-ii`, listed 2018-10-14):** three studio photos (`cubicle_00.jpg` solved 3-face view showing `U/F/R`, `cubicle_01.jpg` showing a 30° middle turn, `cubicle_02.jpg` shape-shifted double turn); explicitly describes *"fully bandaged centers that prevent certain movements from being done on the cube."*
  2. **PeteTheGeek196 YouTube review (`Q9VB-B-taEI`, "Master Mixup from limCube: Early Impressions", 2015-11-28):** 1080p frames (`p_0735`, `p_0742`, `p_0810`) showing all 37 stickers per face on black plastic, the fused 2×2 centers, and demonstrating unlocking inner slices by moving blocking centers off the middle bands.
  3. **Cubezz stickerless product photos (`Buy-6722`, 2021, `6722_G`, `6722_P`) & twistypuzzling tutorial (`QHSAxMI9Iik`, "Master Mixup 2 Tutorial"):** confirms the identical `[-T, T]^2` fused center + four `2×4` split cross-arm geometry, 30° turns, center-parking unlock mechanic, and orbits (`outer edge <-> wing`, `inner edge <-> center`).

## 2. Cut Geometry & Constants

In normalized `[-1, 1]^3` cube units (`HALF_SIZE_MM = 33.0` shared with the Mixup renderer; physical puzzle ~77–79 mm):

- **`T_LIM4 = (sqrt(3) - 1) / (2 + sqrt(3)) = 3*sqrt(3) - 5 ≈ 0.19615242`:** corner cut (`[T, 1]^3`) and fused center half-width (`[-T, T]^2`).
- **`C1_LIM4 = (1 - 2 * T_LIM4) / sqrt(3) ≈ 0.35085296`:** boundary between `InnerWing` (`[T, C1]`) and `InnerEdgeA` (`[C1, C2]`).
- **`C2_LIM4 = 1 / sqrt(3) ≈ 0.57735027`:** radial 30° boundary between `InnerEdgeA` (`[C1, C2]`) and `InnerEdgeB` (`[C2, C3]`), mapping onto `0` under a `-30°` middle-slice turn.
- **`C3_LIM4 = (1 + 2 * T_LIM4) / sqrt(3) ≈ 0.80384758`:** boundary between `InnerEdgeB` (`[C2, C3]`) and `OuterEdge` (`[C3, 1]`), satisfying **`1 - C3_LIM4 = T_LIM4`** (outer-edge width matches half-center width).

**How fitted:** Both rectified face-on photos (`cubicle_00.jpg` and `6722_G`/`6722_P`) and the `cubicle_01.jpg` middle-slice angle measurement (`~30.4°`) match `T_LIM4` / `C1_LIM4` / `C2_LIM4` / `C3_LIM4`. Fixed-homography discrimination on `cubicle_00` (`U`, White/Yellow) cleanly favors `T_LIM4 = 0.1962` (`Dice = 0.8914`) over WitEden's `T1_30 = 0.1830` (`0.8717`) and perturbed constants `0.230` (`0.8561`) and `0.165` (`0.8346`).

## 3. Pieces, Bandaging & Moves

- **206 pieces, 222 stickers (`37` per face on all 6 faces):**
  - **8 Corners** (`24` stickers): `[T, 1]^3`.
  - **6 Centers** (`6` stickers): unsplit `2×2` blocks (`[-T, T]^2`) on all 6 faces (`U, D, F, B, R, L`).
  - **192 Cross-Arm Strips** (`192` stickers, 1-colored via the 45° diagonal split): all 24 arms split across `0` into `2×4 = 8` `1×1` square pieces per arm (`48` `strip30-inner`, `96` `strip30-med`, `48` `strip30-outer`).
- **Slices & dynamic bandaging:**
  - Uses the 21-slice 4-layer set (`U, D, L, R, F, B, Uw, Dw, Lw, Rw, Fw, Bw` at 90°; `M, E, S, Ml, Mr, Ed, Eu, Sf, Sb` at 30°).
  - **At solved:** Only 9 slices are free (`U, D, L, R, F, B, M, E, S`). All 12 zero-plane slices (`Uw, Dw, Eu, Ed, Rw, Lw, Mr, Ml, Fw, Bw, Sf, Sb`) are straddle-bandaged by the 6 fused `2×2` centers.
  - **Unlocking:** Parking the 4 equator centers off a zero plane via a 30°/60° middle turn + two 90° perpendicular outer turns (e.g. `E R L` for `y = 0`, `M U D` for `x = 0`, `S R L` for `z = 0`) unlocks that axis's single inner middle slices and wide half-cube turns dynamically.

## 4. Scramble & Verification

- **Scramble (`src/mixup/limcube4v2Scramble.ts`, run in Web Worker via `scrambler.ts`):**
  1. Cube-preserving 90°/180° outer + `M/E/S` turns permuting corners and centers.
  2. Sequential 3-axis center-parking conjugates (`y = 0`, `x = 0`, `z = 0`) using `M/E/S ±30°/±60°` + perpendicular `90°` turns, `180°` single inner-slice flips (`Eu/Ed`, `Mr/Ml`, `Sf/Sb`), and unparking back to cube shape so adjacent `1×1` strip pairs split across all axes.
  3. Cross-axis 30°/60° orbit-mixing jumbles (`E, M, S, Eu, Ed, Mr, Ml, Sf, Sb`) interleaved with perpendicular 90°/180° outer turns.
  4. Closing 30-move `jumbleWalk` ending shape-shifted.
- Tested across 3 seeds in `tests/mixup/limcube4v2.test.ts`: ≥ 45 moves, ≥ 90% of pieces moved off home, all 6 fused centers moved off home, ≥ 12 shape-shifted pieces, ≥ 16 split `1×1` arm pairs, deterministic replay, and exact inverse restoration to solved.
- **Manifold 3D verification (`tests/mixup/meshes.test.ts`):** all 206 beveled solids are watertight and pass `< 0.01 mm³` pairwise overlap at rest, during `E` / `Uw` / `Eu` / `U` mid-turn sweeps, and after 16-move scrambles.

## 5. Photo Layover Results

Sheets (`rectified photo | 3D ortho render | 50/50 layover | photo + 3D outlines`) saved under `fit-out/limcube-4x4-mixup-ii/`:

| Photo (face) | Overall Dice | IoU | Corners | Centers | InnerWings | InnerEdges | OuterEdges | Components |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| TheCubicle `cubicle_00` (`U`, White/Yellow) | 0.8922 | 0.8054 | 0.9164 | 0.8773 | 0.8064 | 0.8132 | 0.7157 | 37 |
| TheCubicle `cubicle_00` (`F`, Green/Blue) | 0.8609 | 0.7558 | 0.9005 | 0.7258 | 0.6356 | 0.6936 | 0.6525 | 37 |
| TheCubicle `cubicle_00` (`R`, Red/Pink) | 0.8519 | 0.7420 | 0.8834 | 0.7398 | 0.6228 | 0.6912 | 0.6511 | 37 |
| PeteTheGeek196 `Q9VB-B-taEI` `p_0742` (`F`, Pink, top 72%) | 0.9425 | 0.8913 | 0.9798 | 0.9687 | 0.8004 | 0.8699 | 0.7904 | 37 |
| PeteTheGeek196 `Q9VB-B-taEI` `p_0735` (`F`, Pink, top 52%) | 0.9296 | 0.8685 | 0.9876 | 0.7008 | 0.7967 | 0.8535 | 0.7426 | 37 |
| Cubezz `6722_G` stickerless (`R`, Red, groove mask) | 0.8366 | 0.7191 | 0.9067 | 0.8100 | 0.6994 | 0.7620 | 0.6881 | 37 |

## 6. Guesses & Known Limits

- **Internal depths & core radius:** Internal slanted walls follow the `limcube4v4` 30° Mixup plane family (`coreRadius = 0.705`), inferred geometrically from exterior cuts and Mixup IV rather than direct disassembly caliper measurements.
- **Sticker color variant:** The shared Mixup renderer colors each face with uniform `FACE_COLORS[face]` (matching stickerless `Master Mixup II` / `6722_G`/`6722_P`). The 2015/2018 black-body stickering (`cubicle_00`, PeteTheGeek196) colors the 4 cross arms with the opposite face's color (White/Yellow, Green/Blue, Red/Pink) while keeping corners and centers their own face color; cut geometry is identical.
