# WitEden Mixup Cubes — Research, Geometry & Verification

## 1. Researched Catalog (13 Cubic WitEden Mixup Puzzles)

All 13 released cubic WitEden / Oskar van Deventer Mixup Cubes are implemented under `?puzzle=mixup&mixup=<id>` and integrated into the Puzzle Library across 4 sub-families (`CUBE_HALF ≈ 33.0 mm`, `~66 mm` cube width):

| Sub-family | Model ID | Name | Layers `[X,Y,Z]` | Middle Step | Pieces | Stickers |
|---|---|---|---:|---:|---:|---:|
| **Oskar Mixup** | `3x3-mixup` | WitEden & Oskar 3x3 Mixup Cube | `[3, 3, 3]` | `45°` | `26` | `54` |
| **Oskar Mixup** | `3x3x4-mixup` | WitEden 3x3x4 Mixup Cube | `[3, 4, 3]` | `45°` | `34` | `66` |
| **Oskar Mixup** | `4x4x3-mixup` | WitEden 4x4x3 Mixup Cube | `[4, 3, 4]` | `45°` | `44` | `80` |
| **Oskar Mixup** | `4x4-mixup` | WitEden 4x4 Mixup Cube | `[4, 4, 4]` | `45°` | `56` | `96` |
| **Edge-Split** | `3x3-mixup-edge-split` | WitEden 3x3 Mixup Edge-Split | `[3, 3, 3]` | `45°` | `38` | `54` |
| **Edge-Split** | `3x3x4-mixup-edge-split` | WitEden 3x3x4 Mixup Edge-Split | `[3, 4, 3]` | `45°` | `50` | `66` |
| **Edge-Split** | `4x4x3-mixup-edge-split` | WitEden 4x4x3 Mixup Edge-Split | `[4, 3, 4]` | `45°` | `64` | `80` |
| **Edge-Split** | `4x4-mixup-edge-split` | WitEden 4x4 Mixup Edge-Split | `[4, 4, 4]` | `45°` | `80` | `96` |
| **Mixup Plus** | `3x3-mixup-plus` | WitEden 3x3 Mixup Plus Cube | `[3, 3, 3]` | `45°` | `50` | `78` |
| **Mixup Plus** | `3x3x4-mixup-plus` | WitEden 3x3x4 Mixup Plus Cube | `[3, 4, 3]` | `45°` | `66` | `98` |
| **Mixup Plus** | `4x4x3-mixup-plus` | WitEden 4x4x3 Mixup Plus Cube | `[4, 3, 4]` | `45°` | `84` | `120` |
| **Mixup Plus** | `4x4-mixup-plus` | WitEden 4x4 Mixup Plus Cube | `[4, 4, 4]` | `45°` | `104` | `144` |
| **30° Mixup** | `3x3-mixup-30deg` | WitEden 3x3 30° Mixup Cube | `[3, 3, 3]` | `30°` | `86` | `102` |

The [WitEden Wormhole I](https://www.thecubicle.com/products/witeden-wormhole-i) (`witeden-wormhole-i`) is the 3x3 Mixup Plus once more: the same cuts, 50 pieces and turns, but its 24 inner edge caps are
hollowed out, so that four openings on every face show the coloured walls behind (`hollow` in the catalogue, `hollowCap` in `src/mixup/render/pieces.ts`). That it is a Mixup Plus was read off the photos and the
product text. Layover of the final meshes on four photos: Dice 0.917, 0.916, 0.910, 0.916.

Note on `3x3x4` and `4x4x3` geometry: unlike rectangular cuboids, WitEden Mixup `3x3x4` and `4x4x3` keep a true cubic outer shell while splitting the `4`-layer axis middle band `[-tCut, +tCut]` across `0`.

## 2. Exact Cut Constants & Internal Mechanisms

In normalized cube coordinates `[-1, 1]^3`:

1. **Oskar & Edge-Split (`45°`):**
   - `D1 = sqrt(2) - 1 ≈ 0.41421356`.
   - `3`-layer axes cut at `±D1`; `4`-layer axes cut at `-D1, 0, +D1`.
   - Centers taper internally along pyramidal planes `s - |x_m| >= sqrt(2) * D1 = 1 - D1` so a center rotated `45°` into an edge slot stays strictly clear of `±D1` and `0`.
   - Standard edges add middle-axis inner chamfers `(x_oa + x_ob)/sqrt(2) - |x_mc| >= 1 - D1` so an edge rotated into a center slot permits perpendicular `45°` middle turns.
   - **Edge-Split (`Edge Rebuilt`):** each edge is additionally divided along its `45°` bevel diagonal (`x_oa = x_ob`) into two 1-colored triangular-prism halves. Unlike solid `4x4` Mixup (where `45°`-rotated edges straddle `0` and lock `Rw`/`Lw`/`Mr`/`Ml`/`Uw`/`Dw`), Edge-Split halves align with `0`-plane cuts so half-cube and inner-slice turns split edges apart freely.

2. **Mixup Plus (`45°`):**
   - `D_in = 1 / (1 + 2 * sqrt(2)) ≈ 0.26120387`, `D_out = (1 + sqrt(2)) / (1 + 2 * sqrt(2)) ≈ 0.63060194`.
   - Satisfies `(1 - D_out) / sqrt(2) = D_in` and `D_out - D_in = sqrt(2) * D_in = 1 - D_out`.
   - Corners span `[D_in, 1]^3` uninterrupted.
   - Each edge slot contains one 2-colored **outer edge** `[D_out, 1]^2` (which maps into `[-D_in, +D_in]` under `45°` turns) plus two 1-colored **inner edge caps** beveled along `x_oa - x_ob >= D_out - D_in` (so each inner cap stays cleanly inside `x' >= +D_in` under `45°` turns).

3. **30° Mixup (`30° / 60°`):**
   - `T1 = (sqrt(3) - 1) / 4 ≈ 0.18301270`, `T2 = 2 * T1 ≈ 0.36602540`, `T3 = (1 + 2 * T1) / sqrt(3) ≈ 0.78867513`.
   - Active turn planes sit exclusively at `±T1` (`90°` outer layers, `30°` middle slices `M/E/S`).
   - Rotating the `Med` strip `[T2, T3]` by `30°` maps `y' ∈ [-T1, +T1]` cleanly across the middle band; centers and `Inner-thin` / `Med` / `Outer-thin` edge strips taper along `±30°` / `±60°` slip planes so perpendicular `30°` / `60°` / `90°` moves never straddle `±T1`.

## 3. Architecture & Verification

- Pure TypeScript engine (`no DOM`): [config.ts](file:///C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/src/mixup/config.ts), [catalog.ts](file:///C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/src/mixup/catalog.ts), [orient.ts](file:///C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/src/mixup/orient.ts), [geometry.ts](file:///C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/src/mixup/geometry.ts), [pieces.ts](file:///C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/src/mixup/pieces.ts), [state.ts](file:///C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/src/mixup/state.ts), [notation.ts](file:///C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/src/mixup/notation.ts), [scramble.ts](file:///C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/src/mixup/scramble.ts).
- Renderer & UI: [render/pieces.ts](file:///C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/src/mixup/render/pieces.ts), [render/meshes.ts](file:///C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/src/mixup/render/meshes.ts), [render/animator.ts](file:///C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/src/mixup/render/animator.ts), [render/picking.ts](file:///C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/src/mixup/render/picking.ts), [app.ts](file:///C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/src/mixup/app.ts).
- **Manifold 3D Verification (`tests/mixup/meshes.test.ts`):** All 13 models build watertight beveled convex solids and pass `< 0.01 mm³` pairwise intersection across solved states, mid-turn angular sweeps, `0`-plane Edge-Split separations, and 16-move scrambles.
- **3D Render-Over-Photo Layover (`tools/mixup/export_mesh.gen.ts` + `tools/mixup/layover.py`):** Verified against real studio photos across all 4 sub-families in solved and mid-turn (`45°` / `30°`) states, achieving `0.948–0.985` solved silhouette Dice (`0.932–0.940` mid-turn silhouette Dice) and up to `0.881–0.911` face-on rectified Sticker Dice.
