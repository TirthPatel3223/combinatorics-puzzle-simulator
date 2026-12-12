# LanLan Flower Copter

Interactive 3D simulator for the **LanLan Flower Copter** (designed by Minh Sanghsu / *arvinshu* / *Dolimo* in 2011; mass-produced by LanLan in 2017, `57 mm`, standard Western BOY color scheme), registered under `?puzzle=lanlan-flower-copter` in the **Curvy / Jumble** category of the puzzle library.

## 1. Research, Disambiguation & Mechanics

Cross-referencing TwistyPuzzles Museum & Forum discussions (`t=22548`, `t=32179`, `t=32065`, `t=27342`, and `pkey=4771` for *Flower Copter II*), retailer listings (Cubezz item `5414`, TheCubicle, Puzzlcrate), and solve/review videos (YouTube `8FKmS4NsNUc`, `eHqb1yURvWc`, `_TU-SpRlhZg`, `jA7iV5z92iQ`) established the exact mechanical structure:

- **Disambiguation from siblings:**
  - *LanLan Flower Copter* has **92 stickered moving pieces** and **120 stickers** (20 per face): 8 corners, 12 edges, 24 tornados, and 48 chiral petals (24 left-chiral, 24 right-chiral).
  - *Flower Copter II* (`pkey=4771`) omits the 8 exterior corner pieces (84 pieces), and *LanLan Butterflower Cube* ([lanlan-butterflower-cube.md](./lanlan-butterflower-cube.md)) uses shallow corner spheres that split edge pieces into 24 half-edges and 12 inner-edges (100 moving / 84 stickered pieces).
- **20 turning axes (12 Edge + 8 Corner):**
  - Every cut surface—both the **12 deep Curvy-Copter-style edge axes** (`UF..DL`) and the **8 deep corner axes** (`UFR..DBL`)—is a **sphere** (`12 + 8 = 20` spherical cut surfaces).
  - **Edge turns:** `180°` half-turns (`UF`, `UR`, ...) preserve cube shape; fractional stops at **`±70.53°` (`arccos(1/3)`)** and **`±109.47°`** (`UF+`, `UF-`, `UF2+`, `UF2-`) perform Curvy-Copter-style edge jumbling. Turning `UF+` unlocks `UL`, `FR`, `UBR`, and `DFL`; `UF-` unlocks `UR`, `FL`, `UBL`, and `DFR`.
  - **Corner vertex-midway jumbling (`60°` stops):** In addition to cube-aligning **`120°`** turns (`UFR`, `UFR'`, `UFR2`), turning any corner by **`±60°`** (`UFR+` / `UFR-`) or **`180°`** (`UFR2+`) aligns its spherical cut with the **6 equatorial edge axes** (`UB, UL, DF, FL, DR, BR` for `UFR`), unlocking Helicopter-style turns across those edges to exchange petals and form characteristic protruding "thorns / horns" (`UFR- DF UFR+ DF`).

## 2. Calibrated Spherical Geometry & Piece Inventory

All physical dimensions are defined in [config.ts](../src/flowercopter/config.ts) (`[-1, 1]^3` cube with `EDGE_MM = 57`, `MM = 2 / 57`):

| Parameter | Value | Description |
| --- | --- | --- |
| `EDGE_CENTER_DIST` | `2.09814` | Normalized distance of the 12 edge sphere centers along `(±1, ±1, 0)/√2` |
| `EDGE_RADIUS` | `1.55345` | Deep edge cut sphere radius carving corners, edges, and chiral petals |
| `CORNER_CENTER_DIST` | `1.81588` | Normalized distance of the 8 corner sphere centers along `(±1, ±1, ±1)/√3` |
| `CORNER_RADIUS` | `1.47882` | Deep corner cut sphere radius passing near face centers to separate tornados & petals |
| `CORE_RADIUS` | `0.48` | Central spherical core radius |
| `gapMm` / `bevelMm` | `0.32 mm` / `0.35 mm` | Inter-piece clearance & internal cut fillet |
| `outerEdgeBevelMm` | `0.85 mm` | Exterior cube edge & corner rounding |
| `stickerInsetMm` / `stickerCornerMm` | `0.54 mm` / `0.57 mm` | Uniform sticker inset & corner radius over piece plateaus |

Under the 24 proper cube rotations (`CUBE_ROTATIONS` in [geometry.ts](../src/flowercopter/geometry.ts)), 5 canonical shapes ([pieces.ts](../src/flowercopter/pieces.ts)) generate all **92 stickered moving pieces** and **120 stickers** (`20` per face):

- `corner` (8 pieces, 3 stickers each = 24)
- `edge` (12 pieces, 2 stickers each = 24)
- `tornado` (24 pieces, 1 sticker each = 24)
- `petal-R` (24 right-chiral pieces, 1 sticker each = 24)
- `petal-L` (24 left-chiral pieces, 1 sticker each = 24)

Every canonical solid is built via Manifold CSG in [csg.ts](../src/flowercopter/render/csg.ts), verified single-component watertight (`decompose().length === 1`), checked for single-contour stickers (`toPolygons().length === 1`), and tested for `< 0.01 mm³` pairwise intersection volume at rest, mid-turn (`60°` corner, `70.53°`/`90°` edge), and combined post-jumble states ([meshes.test.ts](../tests/flowercopter/meshes.test.ts)).

## 3. Kinematics & Algorithm-Based Scrambling

Exact orientations are interned in `OrientationTable` within `1e-9` tolerance so arbitrary chains of `±60°/±120°` corner turns, `180°` edge flips, and `±70.53°` edge jumble turns never drift numerically ([state.ts](../src/flowercopter/state.ts)). Scramble generation runs asynchronously in a Web Worker ([scramble.ts](../src/flowercopter/scramble.ts), [scrambler.ts](../src/flowercopter/scrambler.ts)) across 4 stages so clicking **Scramble** animates the solve-to-scrambled transition move by move:

1. **Cubic mixing:** alternating `180°` edge turns and `±120°` corner turns.
2. **Cube-preserving algorithms** conjugated across all 24 `CUBE_ROTATIONS` and interleaved with cubic turns:
   - Orbit-crossing edge jumble combos: `UL- FR- UF FR+ UL+`, `UR+ FL+ UF FL- UR-`
   - Pure 8-petal + 5-tornado cycle (leaves corners & edges fixed): `(UFR UF UFR' UF) X 6`
   - Pure 3-cycle & 2-edge flip: `(UF UR) X 2`, `(UF UR) X 3`
   - Pure 3-corner twist: `(UF UR UB UL) X 6`
   - Mixed corner-edge commutator: `UFR UF UFR' UF'`
3. **Shape-shifting jumbling blocks** (both Curvy-Copter edge blocks `UF+ UL UF-`, `UF- UR UF+`, `UF+ UL FR UF-`, `UF- UR FL UF+` and vertex-midway corner blocks `UFR- DF UFR+`, `UFR+ DF UFR-`, `UFR- DF UFR+ DF`, `UFR- DF UL UFR+`) while preserving `freeAxes().size >= MIN_FREE_AXES` (`10`).
4. **Controlled free jumbling:** prefers fractional `±70.53°` edge and `±60°` corner jumble stops while maintaining at least `10` free axes.

## 4. Photo & Perspective Verification

- **Orthographic face-on layover** ([layover.py](../tools/flowercopter/layover.py)): projects all 20 exported `F`-face CSG stickers against 5 rectified reference photographs (`pc1_yellow`, `cubezz3_yellow`, `cubezz5_white`, `cubezz7_yellow`, `cubezz9_orange` in `fit-out/flowercopter/layover.png`):
  - **Calibrated model:** `MEAN sticker Dice = 0.885`, `groove Dice = 0.828`, `median IoU = 0.794` (`cubezz3_yellow = 0.899`, `cubezz5_white = 0.901`, `pc1_yellow = 0.886`).
  - **Discrimination control (`-5.5%` perturbed `EDGE_RADIUS` in `wrong.json`):** drops sharply to `MEAN sticker Dice = 0.668`, `groove Dice = 0.492`, `median IoU = 0.430`.
- **3D perspective & post-move layover** ([perspective_check.py](../tools/flowercopter/perspective_check.py)): verifies full 3D CSG body + sticker geometry at solved angle, `UFR- (60°)` vertex-midway rotation, `UF+ (70.53°)` edge jumble, and `UFR- DF UFR+` protruding petal "thorns" (`fit-out/flowercopter/perspective_layover.png`).
