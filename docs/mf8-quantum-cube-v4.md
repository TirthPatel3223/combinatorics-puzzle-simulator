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
| **Central-X cut planes** | **`±(1/√2)·lat + (1/2)·row + (1/2)·normal = CUT_D`** (slope `1/√2`, row offset `2·CUT_D − 1 ≈ +0.056`) | Exact pullback of adjacent face planes under a 90° edge turn; produces the smaller `+row` / larger `-row` center triangles confirmed on `12.jpg`, `20.jpg`, and JordiDKubos's V3/V4 videos |
| **Chiral face assembly** | `(X, Y, Z)` 3-cycle (`F/B: row Y, lat X`; `R/L: row Z, lat Y`; `U/D: row X, lat Z`) | Visually confirmed on solved Black (`12.jpg`) & Stickerless (`20.jpg`) photos |
| **Total moving pieces** | **263 pieces** (**116** surface + **147** internal) | Half-space partitioning + surface-sticker union (`src/quantum4/pieces.ts`) |
| **Sticker count** | **168 stickers** (**28** per face) | `8` corners (×3), `12` mid-bar/x-outer edges (×2), `24` thin-bar/x-wing edges (×2), `12` trapezoids, `12` x-inner, `24` small-tri, `12` central pentagons, `12` central triangles |

### Legal Turns & Chiral Bandaging

1. **6 Face Axes (`U, D, F, B, R, L`)**: Turn freely from solved in **±45° (`+`/`-`)**, **±90° (`/`'`)**, **±135° (`3+`/`3-`)**, and **180° (`2`)** steps (`8`-element `π/4` subgroup).
2. **12 Edge Axes (`UF, UB, DF, DB, UR, UL, DR, DL, FR, FL, BR, BL`)**:
   - `q+` / `q-` (**±90°**, typed `URq` / `URq'`): what an edge does in the 90° turn mode. It leaves the cube out of shape.
   - No suffix, typed `UR` (**180°**): flips the edge and keeps the cube shape; the 180° turn mode.
   - `1+` / `1-` (**±70.53°**) and `2+` / `2-` (**±109.47°**): jumbling stops.

   While an edge sits at 90°, the two faces that share it are locked and the other four still turn. After `R L` then `URq`, `U` and `R` lock; `F`, `B`, `L` and `D` turn. `F` and `B` carry part of the turned block with them: the face and edge cuts are equally deep, so the block's cut surfaces line up with the `F` and `B` cuts.
3. **Bandaging & Unbandaging**: Every cube edge pairs one face's **Band-edge** with the adjacent face's **X-edge**, so all 12 edge axes are bandaged from solved. A quarter turn of a face lines its pattern up with its neighbors:
   - `R` frees `UR, DR`; `R L` (or `R L'`) frees **`UR, UL, DR, DL`**
   - `U` frees `UF, UB`; `U D` frees **`UF, UB, DF, DB`**
   - `F` frees `FR, FL`; `F B` frees **`FR, FL, BR, BL`**
   - A half turn (`R2 L2`) restores a face's orientation and frees nothing.
4. **Corner ↔ Edge ↔ Central-X Commutator**:
   - `R L F+ B- UR F UR F3- B+ L' R'` preserves the cube boundary (`protruding = 0`) while trading edge, X-inner/wing, and central-X pieces across faces.
5. **Central-X Isolation & Splitting (All 4 Center Pieces)**:
   - Because each face's two Central-X cuts lie on the tilted planes `±(1/√2)·lat + (1/2)·row + (1/2)·normal = CUT_D`, lifting an unlocked edge by **±90°** carries both adjacent centers into the perpendicular side layers (`s1`, `s2`), where their Central-X seams align exactly with the face cuts (and at 45° side turns, with the adjacent edge cuts as demonstrated in [JordiDKubos's Quantum Cube V3 unboxing](https://www.youtube.com/watch?v=IydChFGNPCc)).
   - The 7-move cube-shaped conjugates `U D UFq' R L2 B2 L2 R' UFq` (diagonal 1) and `U D UFq' R' L2 D2 L2 R UFq` (diagonal 2) split both `F` and `U` centers along their two Central-X diagonals and swap halves while returning to exact cube shape (`protruding = 0`). Combining both diagonals isolates the small center triangles (`cent_tri`) completely from both pentagons (`cent_pent`).

### Cutting slivers (why `R L` once left the edges locked)

At `CUT_D = 0.528` the face-cut line, the band seam and the edge diagonal nearly meet but miss by about 1.4 mm. Cutting the cube with ideal planes leaves a tiny triangle there on every Central-X pentagon and small triangle (48 in all, about 0.25 mm³ each). Gluing them to their sticker made those pieces cross the edge cuts, so `R L` freed no edge (the `±45°` turns of `F` and `B` only moved the offenders out of the way). A real piece has no such point, so `src/quantum4/pieces.ts` trims them (`SLIVER_MAX_VOLUME`).

The depth itself was re-checked against `mf8-Quantum-V4-12.jpg` by fitting the front face's sticker edges: face cuts `0.526`, edge cuts `0.525`. The depth at which the three lines would meet exactly (`0.547`) does not fit the photo.

The same near miss remains at a few real piece corners (0.8–1.4 mm). In some shape-shifted positions a turn is refused because of one; a physical puzzle with rounded corners might let it through.

---

## 2. Scramble

`generateQuantumScramble` (`src/quantum4/scramble.ts`) follows how solvers mix the Quantum Cubes by hand ([V1 tutorial](https://www.youtube.com/watch?v=KxaoDNZFNWg), [V2 tutorial](https://www.youtube.com/watch?v=PiKTIo6fYHg), [V3 unboxing & center-isolation demo](https://www.youtube.com/watch?v=IydChFGNPCc)): mix thoroughly while the puzzle is still a cube (including splitting all 4 pieces of every center), then change its shape. About 250 real turns, every one listed and animated (`TIMING.scrambleMoveMs`).

1. **Cube-shaped mixing, 240 moves.** Face turns of 90° / 180°, 180° edge flips, and 7-move cube-shaped center-splitting conjugates (90° edge lift → side isolation → 180° opposite-face split → unwind, trying both Central-X diagonals when aligned). At each step 40 short words are tried and one of the best at splitting still-joined neighbours per move is played (`cent_pent+cent_tri` weighted 10×, `small_tri` weighted 3×).
2. **Shape-shifting finish, 16 to 36 moves.** It opens lifted at 90° on the last edge, then alternates edge turns (90°, 70.5°, 109.5°) with faces carried through the lifted block. Every move leaves at least two faces turnable.
3. **A [jumbling walk](jumbling-scrambles.md)** of up to 40 moves that breaks the cube into small chunks, also leaving two faces turnable.

### How mixed it is

Share of the 228 side-by-side pairs of surface pieces that still sit together as when solved (40 seeds):

| | Original | Old model | Now |
|---|---|---|---|
| All pairs (`228`) | 43.5% | 12.5% | **2.7%** |
| Pairs with a small triangle (`small_tri`) | 35% | 3% | **3.8%** |
| Center pentagon–triangle pairs (`24`) | 100% | 100% | **1.9%** |
| Small center triangles (`cent_tri`) fully isolated from both pentagons | 0 / 12 | 0 / 12 | **11.65 / 12** |

---

## 3. 3D Mesh Quality, Manifold Checks & Photo Layover Verification

- Concave multi-atom surface pieces are built via beveled convex sub-atoms (`LOOK.gapMm = 0.36 mm`, `bevelOuterMm = 0.52 mm`, internal intra-piece seams overlapped slightly before CSG merge) and fused with **`manifold-3d`** (`src/quantum4/render/pieces.ts`). Each sticker edge is inset from its exact beveled top plateau (`gapHalf / sinθ + bevelOuterMm + flatMargin`) so uniform flat black plastic borders every piece symmetrically (`0.72 mm` outer rim, `0.46 mm` cut seam).
- `tests/quantum4/meshes.test.ts` verifies all **263** bodies are closed single-component watertight manifolds (`decompose().length === 1`) and exhibit **`< 0.01 mm³`** pairwise intersection volume across solved, continuous `F+` (`15°..45°`) sweeps, `R L` + `UR` / `U D` + `UF` / `F B` + `FR` sweeps to `180°` (including `90°`), a face swept past each `90°` edge, `R L F+ B- UR` (`25°..90°`) jumble sweeps, shape-shifted `F+ B-` / `URq`, continuous center-splitting sweeps (`U D UFq' R L2` + `B` at `30°, 90°, 180°` + cube return), and full seeded scrambles.
- `tools/quantum4/layover.py` calibrated against studio photo `dev-assets/quantum4/photos/mf8-Quantum-V4-12.jpg`:
  - **3D Perspective Silhouette:** **Dice = 0.9539**, **IoU = 0.9118**
  - **Rectified Face-on Stickers:** **F = 0.9304**, **U = 0.9293**, **L = 0.9060**
