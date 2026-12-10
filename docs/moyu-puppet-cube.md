# MoYu MeiLong Puppet Cube I & II (`MF8821` / `MF8822`)

Technical modeling, bandaging, and verification notes for the **MoYu Puppet Cube I** (`v1`, 2020, item `MF8821`) and **MoYu Puppet Cube II** (`v2`, 2020, item `MF8822`) implementations in [src/puppet/](../src/puppet/config.ts).

## 1. Real Puzzle Research & Reference Sources

The real mass-produced puzzles are sold by MoYu in a **56 mm stickerless** format (`EDGE_MM = 56`, Western BOY color scheme: White opposite Yellow, Blue opposite Green, Red opposite Orange). Geometry, mechanism, bandaging rules, and test algorithms were verified against:

- **Mathematical analysis & move sets:** Vincenzo Nardozza, *"Puppet Cube"*, `viXra:2201.0038v3` (Section 11, pp. 35–41 & Appendix pp. 55–57) — establishes the `4×4×4` exterior block lattice, the internal `3×3×3` offset-core partition, V1's 7-into-1 Antipodal Block fusion, V2's unlocked `M`/`E`/`S` slice turns, and verified cube-preserving algorithms (`V1_BB_SWAP`, `V1_LB_SWAP`, `V1_EDGE_5CYC`, `V2_EDGE_CW`, `V2_EDGE_FLIP`).
- **Photographic & teardown references:** ZiiCube catalog & exploded/mid-turn shots (`MY-Puppet-01`..`26.jpg`, including `MY-Puppet-02.jpg`, `04.jpg`, `05.jpg`, `14.jpg`, `20.jpg`), CubeZZ (`MF8822-1`, `12`, `13.jpg`), and product specifications from SpeedCubeShop and TheCubicle (`dev-assets/puppet/`, gitignored).

## 2. Exact `4×4×4` / Offset `3×3×3` Geometry

Both puzzles share a `56 mm` outer cube (`[-1, 1]^3`, `MM = 2 / 56`) subdivided into `0.5`-unit (`14 mm`) half-layers (`1/4`, `1/2`, `3/4` face ratios), coupled to an internal `3×3×3` mechanism offset by `0.25` model units (`7 mm`) along a space diagonal:

| Property | MoYu Puppet Cube I (`v1`) | MoYu Puppet Cube II (`v2`) |
| --- | --- | --- |
| Item No. / Year | `MF8821` / 2020 | `MF8822` / 2020 |
| Main Block (`2×2×2`) | `W-G-O` at `FLD (-1, -1, +1)` | `W-G-R` at `FRD (+1, -1, +1)` |
| Opposite `3×3` Octant | `Y-B-R` at `URB (+1, +1, -1)` (fused Antipodal Block) | `Y-B-O` at `ULB (-1, +1, -1)` (free small corner) |
| Core Center `C` | `[+0.25, +0.25, -0.25]` (`[2, 2, 1]` voxel) | `[-0.25, +0.25, -0.25]` (`[1, 2, 1]` voxel) |
| Internal `3×3×3` Box Index | `ix ∈ [1..3], iy ∈ [1..3], iz ∈ [0..2]` | `ix ∈ [0..2], iy ∈ [1..3], iz ∈ [0..2]` |
| Moving Pieces | **20** (`1 MB, 3 BB, 3 LB, 1 AP, 9 Edges, 3 hidden Centers`) | **26** (`1 MB, 3 BB, 3 LB, 1 Small Corner, 12 Edges, 6 Centers`) |
| Exterior / Total Stickers | **30** exterior / **45** total | **39** exterior / **54** total |
| Slice Turns (`M, E, S`) | Blocked (Antipodal Block spans center slices) | **Unlocked** (`E`, `M`, `S` rotate around offset `C`) |

Every extended piece (`Main Block`, `Big Block`, `L-Shaped Block`, and V1's `Antipodal Block`) combines inner `3×3×3` core-cell voxels with outer overhanging skirts carved by a spherical cavity of radius **`R_SPHERE = 1.09`** around `C` (~`0.82 mm` clearance over the inner `3×3×3` edge radius `0.75 * √2`), surrounding the central spider core of radius **`R_CORE = 0.54`**.

## 3. Black-Body & Sticker Extrapolation

Because MoYu produced Puppet Cube I & II only in stickerless ABS, both models are extrapolated to black-bodied stickered cubes in [src/puppet/config.ts](../src/puppet/config.ts) and [src/puppet/render/pieces.ts](../src/puppet/render/pieces.ts):

- **Body & Core Plastic:** Glossy black ABS (`bodyColor: 0x16181d`, `clearcoat: 0.32`) and matte dark core (`coreColor: 0x101216`) with `gapMm = 0.36`, `bevelOuterMm = 0.65`, and `bevelCutMm = 0.38` computed via `manifold-3d` CSG and `src/render/fillet.ts` analytic normals (`bodyComponentCount === 1` watertight meshes).
- **Stickers:** Satin vinyl tiles (`stickerLiftMm = 0.06`, `stickerCornerMm = 0.85` rounded corners with chamfered skirts) covering both exterior faces and internal `3×3×3` sub-faces revealed during shapeshifts and slice turns (`stickerOuterMarginMm = 1.45`, `stickerCutMarginMm = 0.85`, `stickerInnerMarginMm = 0.75`), including 6-vertex concave L-shaped stickers on Big Blocks and L-Shaped Blocks.

## 4. Bandaging & Collision Engine

Implemented in [src/puppet/state.ts](../src/puppet/state.ts):

- **Layer-Straddle Bandaging:** Every piece stores its exact solved `homeLayers` across the offset `3×3×3` axes and an exact integer `Mat3` orientation in the octahedral group `O` around `coreCenter`. Any layer turn straddled by a multi-layer block fails immediately (`reason: 'straddle'`).
- **Continuous 3D Sweep Collision:** Non-straddled turns still shapeshift pieces across adjacent layers; `checkCollisionSweep` samples moving-piece interior points every `10°` (`turnsAbs * 9` steps) against stationary piece bounding spheres and exact voxel/`R_SPHERE` containment (`reason: 'collision'`). For `180°` turns (`|turns| === 2`), `checkTurn` tests both `+180°` and `-180°` sweep directions so one-way `180°` bypasses behave accurately.

## 5. Photo Layover & Mesh Verification

Verified against real photographs via [tools/puppet/export_mesh.gen.ts](../tools/puppet/export_mesh.gen.ts) and [tools/puppet/layover.py](../tools/puppet/layover.py):

- **Rectified 2D Ortho Face Layovers (`dev-assets/puppet/layovers/ortho_v1_faces.png`, `ortho_v2_faces.png`):**
  - V1 Red, Yellow, Blue (`MY-Puppet-02.jpg`): `BodyDice = 0.9931` on all three faces (`SeamHit` `0.3553`, `0.7171`, `0.2600`).
  - V2 Orange (`MY-Puppet-14.jpg`), Yellow & Blue (`MY-Puppet-02.jpg`): `BodyDice = 0.9931` on all three faces (`SeamHit` `0.3691`, `0.2209`, `0.3239`).
- **Full 3D Perspective Solved & Mid-Turn Layovers (`dev-assets/puppet/layovers/persp_layover_sheet.png`):**
  - `V1 Solved (MY-Puppet-04.jpg)`: `SilDice = 0.9608`, `SilIoU = 0.9245`.
  - `V2 Solved (MY-Puppet-14.jpg)`: `SilDice = 0.9391`, `SilIoU = 0.8853`.
  - `V2 Mid-Turn U (MY-Puppet-20.jpg)`: `SilDice = 0.9352`, `SilIoU = 0.8783`.
  - `V2 Mid-Turn S (MY-Puppet-05.jpg)`: `SilDice = 0.9534`, `SilIoU = 0.9110`.
- **Suite & Manifold Checks:** [tests/puppet/state.test.ts](../tests/puppet/state.test.ts), [tests/puppet/meshes.test.ts](../tests/puppet/meshes.test.ts), and [tests/puppet/animator.test.ts](../tests/puppet/animator.test.ts) verify piece counts, slice blocking, bandaging, verified `viXra` algorithms, watertight `bodyComponentCount === 1` meshes, and `< 0.01 mm³` pairwise intersection across solved, mid-turn, and scrambled states.
