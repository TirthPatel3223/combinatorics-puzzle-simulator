# LimCube 4x4 Mixup IV — Research, Geometry & Verification

Interactive 3D model at `?puzzle=mixup&mixup=limcube-4x4-mixup-iv` (`Mixup` app, family `limcube4v4`, 162 pieces, 178 stickers).

## 1. Identity & Sources

- **Name:** FangShi LimCube **4x4 Mixup IV** (also re-released later in stickerless / black 78 mm form as **LimCube Master Mixup IV / #4**).
- **Not to confuse with:**
  - *LimCube 4x4 Mixup I* (unbandaged 2×2 center + 2×4 arms on every face) or *Mixup II* (1×1/2×2 fully bandaged centers + 2×4 arms on every face) or *Master Mixup III*.
  - *WitEden 4x4 Mixup* / *Mixup Plus* / *Son-Mum 4x4* (45° middle-slice puzzles).
- **Sources used (assets kept in gitignored `dev-assets/limcube-4x4-mixup-iv/`):**
  1. **TheCubicle product listing (`fangshi-limcube-4x4-mixup-iv`, listed 2018-10-14):** two studio photos (`limcube4x4mixup4b1.jpg` solved 3-face view showing `U/F/R`, `limcube4x4mixup4b2.jpg` turned/shape-shifted view); describes "partially bandaged centers that partially restrict movement on the centers."
  2. **Danavi Puzzles YouTube review (`fvLV-h5Krpg`, "Limcube Master Mixup Cubes Versions 1 & IV review (stickerless)"):** face-on and turned frames at `2:15–4:40` (`f_135`–`f_280`), showing the exact 4-band cross geometry, 30° wedge turns (`f_145`, `f_185`, `f_205`), face-on white face (`f_165`), and scrambled piece separation (`f_225`–`f_255`).
  3. **RPKVids YouTube unboxing (`DKMFeKYfPfI`, "Champion's Cube Store Unboxing: Funs LimCube Master Mixup Cube #2, #4", `10:00–18:59`):** white-plastic `#4` showing single 2×2 centers on White/Yellow (`U/D`) and split `2×1 + 2×1` centers on the four equator faces (`F/B/R/L`), plus half-cube `Rw` turns.
  4. **twistypuzzling YouTube tutorial (`5xfYFTCYK3k`, "Master Mixup 4 Tutorial"):** transcript & chapters confirming 30° middle turns, inner-edge ↔ center orbit, outer-edge ↔ wing orbit, and the `2×2` vs `2×1+2×1` center bandaging asymmetry.

## 2. Cut Geometry & Constants

In normalized `[-1, 1]^3` cube units (`HALF_SIZE_MM` inherited as `33.0` from the shared Mixup renderer; physical LimCube 4×4 Mixup is ~78 mm):

- **`T_LIM4 = (sqrt(3) - 1) / (2 + sqrt(3)) = 3*sqrt(3) - 5 ≈ 0.19615242`:** corner cut (`[T, 1]^3`) and half-center width.
- **`C1_LIM4 = (1 - 2 * T_LIM4) / sqrt(3) ≈ 0.35085296`:** boundary between `InnerWing` (`[T, C1]`) and `InnerEdgeA` (`[C1, C2]`).
- **`C2_LIM4 = 1 / sqrt(3) ≈ 0.57735027`:** split between `InnerEdgeA` (`[C1, C2]`) and `InnerEdgeB` (`[C2, C3]`), mapping exactly to `0` under a `-30°` middle-slice turn.
- **`C3_LIM4 = (1 + 2 * T_LIM4) / sqrt(3) ≈ 0.80384758`:** boundary between `InnerEdgeB` (`[C2, C3]`) and `OuterEdge` (`[C3, 1]`), satisfying **`1 - C3_LIM4 = T_LIM4`** (matching outer-edge and half-center widths).

**How fitted:** Rectified face-on photos (`f_165` white face and TheCubicle `U/F/R` faces) gave inner groove-to-`C3` ratios averaging `[0.239, 0.442, 0.720, 1.000]`, matching `T_LIM4` (`[0.244, 0.437, 0.718, 1.000]`) and cleanly rejecting WitEden's `T1_30 = (sqrt(3)-1)/4 ≈ 0.1830` (`[0.232, 0.464, 0.732, 1.000]`, where `B1` equals `T` instead of being narrower than `T`).

## 3. Pieces, Bandaging & Moves

- **162 pieces, 178 stickers:**
  - **8 Corners** (`24` stickers): `[T, 1]^3`.
  - **10 Centers** (`10` stickers): `U` and `D` are single unsplit `2×2` blocks (`[-T, T]^2`); `F, B, R, L` are split across `y = 0` into two `2×1` blocks each.
  - **144 Edge / Cross-Arm strips** (`144` stickers, 1-colored via the 45° edge diagonal `x_oa = x_ob`):
    - **48 `2×1` bars** (`12` unsplit `1×4` arms: `F/B` arms on `U/D`, and vertical `U/D` arms on `F/B/R/L`).
    - **96 `1×1` squares** (`12` `2×4` arms split at `0`: `L/R` arms on `U/D` split at `z = 0`, and horizontal equator arms on `F/B/R/L` split at `y = 0`).
- **Slices & legality:**
  - Uses the full 21-slice 4-layer set (`U, D, L, R, F, B, Uw, Dw, Lw, Rw, Fw, Bw` at 90°; `M, E, S, Ml, Mr, Ed, Eu, Sf, Sb` at 30°).
  - **At solved:** 13 slices are free (`U, D, R, L, F, B, Uw, Dw, E, Eu, Ed, M, S`). The 8 slices across `x = 0` and `z = 0` (`Rw, Lw, Mr, Ml, Fw, Bw, Sf, Sb`) are straddle-bandaged by the `U/D` `2×2` centers and `1×4` arms, and dynamically unlock when those pieces are rotated away (e.g. `U D F B S3` unlocks `Rw, Lw, Mr, Ml`).
  - Turning `F` or `B` by 90° places `2×1` arms across `y = 0`, bandaging `Eu/Ed/Uw/Dw` until undone or turned 180°.

## 4. Scramble & Verification

- **Scramble (`src/mixup/limcube4v4Scramble.ts`, run in Web Worker via `scrambler.ts`):**
  1. Cube-preserving `y = 0` split mix (`U, D, Uw, Dw, Eu, Ed, E` with 180° side turns and `90°` `M/S` center shifts).
  2. Cuboid `y = 0` commutators (`V2 H V2 H' V2`).
  3. Orbit-crossing 30°/60° middle-slice jumbles (`Eu, Ed, E, M, S`) interleaved with perpendicular 90°/180° outer turns.
  4. Closing 30-move `jumbleWalk` ending shape-shifted.
- Across 3 seeds (`tests/mixup/limcube4v4.test.ts`): ≥ 45 moves, ≥ 90% of pieces moved off home, ≥ 12 shape-shifted pieces, all split side centers separated, deterministic replay, and exact inverse restoration to solved.
- **Manifold 3D verification (`tests/mixup/meshes.test.ts`):** all 162 beveled solids are watertight and pass `< 0.01 mm³` pairwise overlap at rest, during `Uw` / `Eu` / `E` / `U` mid-turn sweeps, and after 16-move scrambles.

## 5. Photo Layover Results

Sheets (`rectified photo | 3D ortho render | 50/50 layover | photo + 3D outlines`) saved under `fit-out/limcube-4x4-mixup-iv/`:

| Photo (face) | Overall Dice | IoU | Corners | Centers | InnerWings | InnerEdges | OuterEdges | Components |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| TheCubicle `limcube4x4mixup4b1` (`U`, White) | 0.9080 | 0.8315 | 0.9669 | 0.9423 | 0.8426 | 0.8389 | 0.7638 | 29 |
| TheCubicle `limcube4x4mixup4b1` (`F`, Red) | 0.9167 | 0.8461 | 0.9675 | 0.8798 | 0.8437 | 0.8519 | 0.7834 | 30 |
| TheCubicle `limcube4x4mixup4b1` (`R`, Blue) | 0.9225 | 0.8561 | 0.9739 | 0.9336 | 0.8371 | 0.8780 | 0.7899 | 30 |
| Danavi `fvLV-h5Krpg` @`2:45` (`F` layout, White, top 80%) | 0.8688 | 0.7681 | 0.9074 | 0.8268 | 0.7784 | 0.8158 | 0.7938 | 29/30 |

Fixed-homography discrimination on `civ_red`: `T_LIM4 = 0.1962` scores `0.9126`, vs WitEden `0.1830` (`0.8973`), perturbed `0.230` (`0.8762`), and perturbed `0.165` (`0.8618`).

## 6. Guesses & Known Limits

- **Internal depths & core radius:** Internal slanted walls follow the WitEden 30° Mixup plane family scaled to `T_LIM4`, with `coreRadius = 0.705` (no physical disassembly photos were available to measure internal stalk/foot radii directly).
- **Sticker color variant:** The shared Mixup renderer colors every sticker on a face with `FACE_COLORS[face]` (matching the stickerless Master Mixup IV and white-body batch). The 2018 black-body TheCubicle stickering uses opposite-face colors on the 4 cross arms (White/Yellow, Red/Pink, Blue/Green) while keeping the face's own color on corners and centers; cut geometry is identical.
- **Center-pair orientation on stickerless vs stickered:** On 2018 black/white bodies, the two `2×2` centers sit on `U/D` (White/Yellow); on 2021 stickerless `Master Mixup IV`, they sit on Red/Orange (a rigid cube rotation of the same geometry).
