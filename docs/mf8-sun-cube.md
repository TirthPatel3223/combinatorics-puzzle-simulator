# MF8 Sun Cube & MF8 Bandaged Sun Cube

Interactive 3D simulations of **mf8's Sun Cube (`mf8-6-204`, 2017)** and **mf8's Bandaged Sun Cube (`mf8-6-205`, 2017)** in `src/sun/`.

---

## 1. Real-Puzzle Research & Measurements

| Property | MF8 Sun Cube (`mf8-6-204`) | MF8 Bandaged Sun Cube (`mf8-6-205`) | DaYan Bagua Cube (reference) |
|---|---|---|---|
| **Edge length** | **66 mm** (`mf8-Sun-3x3-01.jpg`) | **66 mm** (`mf8-Sun-Bandaged-01.jpg`) | 60 mm |
| **Cut depth `D1`** | **`√2 − 1 ≈ 0.41421`** (`13.67 mm`) | **`√2 − 1 ≈ 0.41421`** (`13.67 mm`) | `~0.4787` |
| **Diagonal cut `C`** | **`2 − √2 ≈ 0.58579`** (`19.33 mm`) | **`2 − √2 ≈ 0.58579`** (`19.33 mm`) | `~0.6770` |
| **Inner width `D2 = 1 − D1√2`** | **`D2 = D1`** (zero `thin_bar`s) | **`D2 = D1`** (zero `thin_bar`s) | `0.3230` (24 `thin_bar`s) |
| **Total moving pieces** | **122 pieces** | **98 pieces** | 146 pieces |
| **Sticker shapes per face** | **25** (150 total) | **21** (126 total) | 33 (198 total) |
| **Pieces by type** | 8 `corner`, 6 `center_oct`, 24 `center_tri`, 24 `inner_tri`, 12 `outer_tri`, 48 `kite` | 8 `corner`, 6 `center_oct`, 24 `center_tri`, 24 `inner_tri`, 12 `big_wedge`, 24 `small_kite` | + 24 `thin_bar` |

### Why `D1 = √2 − 1` Eliminates Bagua's Thin Bars & Unlocks 45° + 90° Moves

On a normalized `[-1, 1]^3` cube with a regular-octagon center cut at `D1`, rotating the front slice (`+Z`) by 45° maps corner coordinates `(±D1, ±D1)` onto `(±C, 0)` where `C = D1 · √2`. Setting `D2 = 1 − C = D1` solves directly to:

`D1 = √2 − 1` (`0.4142135624`), `C = 2 − √2` (`0.5857864376`).

This identity collapses the inner edge band (`|a| >= D1` with `|b| <= D2`) to zero width, removing the DaYan Bagua Cube's 24 two-colored `thin_bar` pieces while guaranteeing `a − |t| >= C` so 45° + 90° sequences (`F+ R F- R`, `U+ L' U- ...`) execute freely without orthogonal cut straddling.

### Bandaged Variant (`mf8-6-205`, 98 pieces)

On the Bandaged Sun Cube, each of the 12 edges fuses its `outer_tri` with one side's pair of adjacent face `kite`s across `b + t = C` (`t <= 0` for local edge tangent `t`), forming **12 two-colored `big_wedge` pieces** (`4`-sided polygons on each face) alongside **24 single-colored `small_kite`s** (`t >= 0`):

- Turning `F+` (+45° CW) aligns every remaining edge diagonal cleanly along `±Y` while straddling `±X`: **U, D, F, B turn freely** and **R, L are bandaged**.
- Turning `F-` (-45° CCW) flips the alignment: **R, L, F, B turn freely** and **U, D are bandaged**.

---

## 2. 3D Mesh Quality & Photo Layover Verification

Pieces are generated from exact convex half-space intersections (`src/sun/pieces.ts`), inset on internal cut faces (`LOOK.gapMm / 2 = 0.17 mm`), beveled (`0.52 mm` exterior, `0.34 mm` internal cuts), and paired with recessed planar stickers (`LOOK.stickerOuterMarginMm = 1.68 mm`, `LOOK.stickerCutMarginMm = 0.72 mm`).

Verified in `tools/sun/layover.py` against studio ZiiCube photographs (`dev-assets/sun/photos/`):

| Variant | Check | Result | Target |
|---|---|---|---|
| **Standard (122 pcs)** | Face-on rectified Sticker Dice (`mf8-Sun-3x3-03.jpg`) | **F = 0.9494, U = 0.9263, R = 0.9343** (IoU `0.8626–0.9037`) | ≥ 0.85 |
| **Standard (122 pcs)** | 3D Perspective Silhouette Dice (`03.jpg` solved / `08.jpg` `F+`) | **0.9414 / 0.9353** (IoU `0.8893 / 0.8784`) | ≥ 0.85 |
| **Bandaged (98 pcs)** | Face-on rectified Sticker Dice (`mf8-Sun-Bandaged-03.jpg`) | **F = 0.9294, U = 0.9158, R = 0.9219** (IoU `0.8446–0.8681`) | ≥ 0.85 |
| **Bandaged (98 pcs)** | Face-on rectified Sticker Dice (`mf8-Sun-Bandaged-11.jpg`, pure `C2` faces) | **F = 0.9259, U = 0.9470, R = 0.9178** | ≥ 0.85 |
| **Bandaged (98 pcs)** | 3D Perspective Silhouette Dice (`03.jpg` solved / `08.jpg` `F+`) | **0.9553 / 0.9370** (IoU `0.9143 / 0.8814`) | ≥ 0.85 |

---

## 3. Architecture & Automated Verification

- **`src/sun/config.ts`, `geometry.ts`, `orient.ts`, `pieces.ts`, `state.ts`, `notation.ts`, `scramble.ts`**: Dual-variant (`'standard' | 'bandaged'`) geometry, interned exact `SO(3)` matrices with `π/4` step closures, continuous swept collision detection, community algorithms, and seeded scrambles.
- **`src/sun/render/` & `src/sun/ui/` & `src/sun/app.ts`**: Shared Three.js rendering, beveled geometry, click-drag & keyboard (`Shift` for 45°, digits/keys for faces), `SunAnimator`, live piece/variant switcher (`Standard` / `Bandaged`), and orbit/step controls.
- **`tests/sun/{engine,notation,animator,meshes}.test.ts`**:
  - Exact piece/sticker partitions (`122`/`150` and `98`/`126`), `24.0` exterior face sticker area conservation, selective `F+` vs `F-` bandaging, community algorithms & inverses, and deterministic scrambles.
  - `manifold-3d` WASM solid checks verifying watertight convex manifolds on all 122 + 98 pieces and `< 0.01 mm³` pairwise intersection volume across solved, `F+` / `F+ U` continuous sweep angles (`15°..90°`), community algorithms, and scrambles.
