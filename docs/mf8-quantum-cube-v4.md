# MF8 Quantum Cube V4

Interactive 3D simulation of **mf8's Quantum Cube V4** (`Quantum Air V4`, Item `mf8-6-221`, Chinese `混世魔王 V4`, **66 mm**) in `src/quantum4/`.

---

## 1. Real-Puzzle Research & Geometry

The MF8 Quantum Cube V4 is an **18-axis** + **D₂ Central-X** hybrid Rubik/Octahedral puzzle built on normalized bounds `[-1, 1]³`:

| Property | Value | Source / Verification |
|---|---|---|
| **Edge length** | **66 mm** | `mf8-6-221` spec |
| **Cut depth `CUT_D`** | **`0.528`** (`17.42 mm`, uniform on all 6 faces + 12 edges) | Ridge fit & layover on `mf8-Quantum-V4-12.jpg` & `20.jpg` |
| **Edge diagonal cut `EDGE_LINE`** | **`√2 · CUT_D ≈ 0.7467`** | Same 18-plane octahedral cut family |
| **Inner band width `CUT_CROSS`** | **`1 − √2 · CUT_D ≈ 0.2533`** | Aligned seam across edges |
| **Central-X cut slope** | **`1 / √2 ≈ 0.7071`** | Exact tetrahedral/cubic D₂ cap bisectrix (`cent_pent` / `cent_tri`) |
| **Chiral face assembly** | `(X, Y, Z)` 3-cycle (`F/B: row Y, lat X`; `R/L: row Z, lat Y`; `U/D: row X, lat Z`) | Visually confirmed on solved Black (`12.jpg`) & Stickerless (`20.jpg`) photos |
| **Total moving pieces** | **251 pieces** (**116** surface + **135** internal) | Half-space partitioning + surface-sticker union (`src/quantum4/pieces.ts`) |
| **Sticker count** | **168 stickers** (**28** per face) | `8` corners (×3), `12` mid-bar/x-outer edges (×2), `24` thin-bar/x-wing edges (×2), `12` trapezoids, `12` x-inner, `24` small-tri, `12` central pentagons, `12` central triangles |

### Legal Turns & Chiral Bandaging

1. **6 Face Axes (`U, D, F, B, R, L`)**: Turn freely from solved in **±45° (`+`/`-`)**, **±90° (`/`'`)**, **±135° (`3+`/`3-`)**, and **180° (`2`)** steps (`8`-element `π/4` subgroup).
2. **12 Edge Axes (`UF, UB, DF, DB, UR, UL, DR, DL, FR, FL, BR, BL`)**: Turn in exact octahedral-jumble stops:
   - `1+` / `1-`: **±arccos(1/3) ≈ ±70.5288°**
   - `q+` / `q-`: **±90°**
   - `2+` / `2-`: **±arccos(−1/3) ≈ ±109.4712°**
   - `2`: **180°**
3. **Bandaging & Unbandaging**: Because every cube edge pairs one face's **Band-edge** with the adjacent face's **X-edge**, all 12 edge axes are bandaged from solved. Unlocking an orthogonal edge family from solved requires quarter-turning its bordering faces by 90° and turning the perpendicular face pair by ±45°, e.g.:
   - `R L F+ B-` -> unlocks **`UR, UL, DR, DL`**
   - `U D R+ L-` -> unlocks **`UF, UB, DF, DB`**
   - `F B U+ D-` -> unlocks **`FR, FL, BR, BL`**
4. **Corner ↔ Edge ↔ Central-X Commutator**:
   - `R L F+ B- UR F UR F3- B+ L' R'` preserves the cube boundary (`protruding = 0`) while trading edge, X-inner/wing, and central-X pieces across faces.

---

## 2. Four-Phase Algorithmic Scramble

Random turns fail to unlock all 3 orthogonal edge families or exchange Corner/Edge/Center orbits effectively. `generateQuantumScramble` (`src/quantum4/scramble.ts`) executes four verified phases sequentially (and every move is animated step-by-step in `QuantumAnimator`):

1. **Quarter/half face mixing** to scramble outer face alignment.
2. **Two-pass systematic unbandaging across all 3 orthogonal edge families** (`UR/UL/DR/DL`, `UF/UB/DF/DB`, `FR/FL/BR/BL`) using minimal-move quarter+±45° setups paired with balanced all-edge `180°` swaps and alternating turns of both pivot faces to decouple all **38** rigid surface super-groups (`8` corners, `12` Trap triplets, `12` Edge quartets, `6` Center-X quartets).
3. **Orthogonal face recovery & 90° border rotation between every family unlock** so all 6 faces unlock cleanly and adjacent super-groups orbit across different faces instead of remaining in monochrome blocks.
4. **Shape-shifting jumble walk** using ±70.53°, ±90°, ±109.47°, and ±45° non-cubic turns while avoiding redundant consecutive axes.

---

## 3. 3D Mesh Quality, Manifold Checks & Photo Layover Verification

- Concave multi-atom surface pieces are built via beveled convex sub-atoms (`LOOK.gapMm = 0.36 mm`, `bevelOuterMm = 0.52 mm`, internal intra-piece seams overlapped slightly before CSG merge) and fused with **`manifold-3d`** (`src/quantum4/render/pieces.ts`). Each sticker edge is inset from its exact beveled top plateau (`gapHalf / sinθ + bevelOuterMm + flatMargin`) so uniform flat black plastic borders every piece symmetrically (`0.72 mm` outer rim, `0.46 mm` cut seam).
- `tests/quantum4/meshes.test.ts` verifies all **251** bodies are closed single-component watertight manifolds (`decompose().length === 1`) and exhibit **`< 0.01 mm³`** pairwise intersection volume across solved, continuous `F+` (`15°..45°`) sweeps, `R L F+ B- UR` (`25°..90°`) jumble sweeps, shape-shifted `F+ B-` / `URq`, and full seeded scrambles.
- `tools/quantum4/layover.py` calibrated against studio photo `dev-assets/quantum4/photos/mf8-Quantum-V4-12.jpg`:
  - **3D Perspective Silhouette:** **Dice = 0.9584**, **IoU = 0.9201**
  - **Rectified Face-on Stickers:** **F = 0.9187**, **U = 0.9218**, **L = 0.9094**
