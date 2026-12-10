# DaYan Bagua Cube — Research, 3D Geometry & Verification

**Puzzle:** DaYan Bagua Cube ("DaYan 6-Axis 8-Rank Magic Cube", 2016)  
**Designer:** Daqing Bao (DaYan)  
**Physical size:** 57 mm × 57 mm × 57 mm cube (normalized simulation coordinates `[-1, 1]^3`, `MM = 2 / 57`)  
**Color scheme:** Western BOY (`U` White, `D` Yellow, `F` Green, `B` Blue, `R` Red, `L` Orange)

---

## 1. Overview & Disambiguation

Unlike a standard 3×3×3 Rubik's Cube, the DaYan Bagua Cube allows **45° jumbling face turns** (`U+` / `U-`) in addition to 90° and 180° turns. Rotating any face 45° shifts the corners into a star-like shape while aligning the octagonal diagonal cuts around the center with the orthogonal layer cuts (`±D1`), enabling intersecting orthogonal faces to turn (`U+ R`, `U+ R2`, `U- F`, etc.), exchange 1-colored and 2-colored edge/center sub-pieces, and bandage intersecting axes mid-turn.

> **Important distinction from the mf8 Sun Cube:** The **mf8 Sun Cube** lacks the thin 2-colored edge bars along `|t| ∈ [D2, D1]`; on the DaYan Bagua Cube, each of the 12 cube edges is partitioned into **9 external pieces** (2 thin 2-colored edge bars, 1 outer X-triangle, 4 chiral 1-colored kites, and 2 inner 1-colored orthogonal triangles).

---

## 2. Exact 146-Piece Convex Polyhedral Partition

In normalized cube coordinates `x ∈ [-1, 1]^3`, the mechanism is defined by three cut constants in [`src/bagua/config.ts`](file:///C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/src/bagua/config.ts):

- **`CUT_D1 = 0.462`** (`13.17 mm` from center) — main face-turn cut planes `n · x = D1`
- **`CUT_C = CUT_D1 * sqrt(2) = 0.65337`** — 45° diagonal cut planes `|u ± w| = C` so a 45° rotation maps diagonal boundaries onto `±D1`
- **`CUT_D2 = 1 - CUT_C = 0.34663`** — inner bar cut planes `|t| = D2` meeting the outer diagonal X-cut at `a = b = 1` with zero edge discontinuity

This produces **146 convex polyhedral pieces** and **198 stickers** (`33` stickers per face):

| Piece Family | Count | Stickers / Piece | Total Stickers | Normalized Half-Space Constraints |
| --- | ---: | ---: | ---: | --- |
| Corners | 8 | 3 | 24 | `sx·x ∈ [D1, 1]`, `sy·y ∈ [D1, 1]`, `sz·z ∈ [D1, 1]` |
| Center Octagons | 6 | 1 | 6 | `h ∈ [D1, 1]`, `\|u\|, \|w\| ≤ D1`, `\|u ± w\| ≤ C` |
| Diagonal Center Triangles | 24 | 1 | 24 | `h ∈ [D1, 1]`, `su·u ≤ D1`, `sw·w ≤ D1`, `su·u + sw·w ≥ C`, `h - \|su·u - sw·w\|/√2 ≥ C` |
| Thin Edge Bars | 24 | 2 | 48 | `a, b ∈ [D1, 1]`, `\|t\| ∈ [D2, D1]` |
| Outer X-Triangles | 12 | 2 | 24 | `\|t\| ≤ D2`, `a - \|t\| ≥ C`, `b - \|t\| ≥ C`, `a, b ≤ 1` |
| Chiral Kites (Left & Right) | 48 | 1 | 48 | `a - \|t\| ≥ C`, `b - \|t\| ≤ C`, `b + \|t\| ≥ C`, `t ≤ 0` or `t ≥ 0` |
| Inner Orthogonal Triangles | 24 | 1 | 24 | `\|t\| ≤ D2`, `a - \|t\| ≥ C`, `b + \|t\| ≤ C`, `b ≥ D1`, `a ≤ 1` |
| **Total** | **146** | — | **198** | Constructed via [`buildBaguaPieces`](file:///C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/src/bagua/pieces.ts) |

---

## 3. Kinematics, Notation & Legal Turn Checks

Because 45° rotations about orthogonal axes generate an infinite dense subgroup of `SO(3)`, [`OrientationTable`](file:///C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/src/bagua/orient.ts) interns exact `3×3` rotation matrices using exact `Math.SQRT1_2` cos/sin values on integer multiples of `45°`.

### Move Legality (`BaguaState.checkTurn`)
1. **Cut-plane straddler check:** Project each piece's dense boundary/interior sample cloud along the face normal `n`:
   - `min(n · x) ≥ D1 - STRADDLE_TOL` -> moving
   - `max(n · x) ≤ D1 + STRADDLE_TOL` -> stationary
   - Any piece crossing `D1` blocks the turn as a straddler.
2. **Swept 3D collision check:** Pairs whose projections overlap along `n` are checked against exact stationary H-rep signed distances (`< -OVERLAP_TOL`) across continuous rotation increments up to `steps * 45°`.

### Notation (`src/bagua/notation.ts`)
- `U+` / `U-`: `+45°` / `-45°`
- `U` / `U'` / `Ui`: `+90°` / `-90°`
- `U2`: `180°`
- `U3+` / `U3-`: `+135°` / `-135°`

---

## 4. Verification Summary

### 3D Render-Over-Photo Layover Verification (`tools/bagua/layover.py`)
The actual exported bevelled `ConvexGeometry` + rounded lifted sticker meshes (`tools/bagua/export_mesh.gen.ts`) were rasterized with a per-pixel Z-buffer and overlaid onto D4-rectified reference photographs from ZiiCube (`DY-BaGua-07.JPG`, `DY-BaGua-21.JPG`, `DY-BaGua-22.JPG`):

| Reference Photo | Surface / Body Type | Face-On Sticker Dice | Face-On Sticker IoU |
| --- | --- | ---: | ---: |
| `DY-BaGua-07.JPG` | Stickerless white body (Blue face) | **0.8806** | 0.7867 |
| `DY-BaGua-21.JPG` | Black body (Blue face) | **0.8879** | 0.7984 |
| `DY-BaGua-22.JPG` | Black body (White front face) | **0.8625** | 0.7582 |

3D perspective silhouette overlays were also verified on solved (`DY-BaGua-07.JPG`, Silhouette Dice `0.8697`) and 45°-jumbled (`DY-BaGua-06.JPG`, `0.7827`) views.

### Automated Tests (`tests/bagua/`)
- **`engine.test.ts`:** Verifies 146 pieces, 198 stickers (`33/face`), identity periodicity (`8×45°`, `4×90°`, `2×180°`), bandaging after `U+ R+`, seeded deterministic scrambles, and full execution + inversion of community algorithms (`Center tri 3-cycle`, `Kite 3-cycle R + R2` 6-piece cycle, `Kite 3-cycle L + L2` 6-piece cycle, `Adj corner swap`).
- **`meshes.test.ts` (`manifold-3d`):** Verifies all 146 bevelled body meshes are closed single-component manifolds (`> 65%` volume retention vs un-bevelled cell) and asserts `< 0.01 mm³` pairwise solid intersection across solved, `U+`, 10 continuous mid-turn sweeps (`U+` and `U+ F`), and 16-move scrambled states.
- **`animator.test.ts` & `notation.test.ts`:** Verifies queued 45°/90° animations and token round-tripping.

---

## 5. Research Sources
- ZiiCube DaYan Bagua Cube photo gallery (`DY-BaGua-01.JPG` – `DY-BaGua-22.JPG`, 57 mm black & stickerless variants)
- TheCubicle & CubeZZ product listings for dimensions and piece descriptions
- SuperAntonioVivaldi tutorial series (Parts 1–4) for community notation (`U+`, `U-`, `U2`) and cycle commutators (`Center tri 3-cycle`, `Kite 3-cycle R/L`)
- Oliver's Stickers & Chewie's Custom Stickers templates for 33-sticker-per-face layout verification
