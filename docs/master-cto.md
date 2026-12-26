# Master CTO (ZePuzzles 7-Layer Corner-Turning Octahedron)

Interactive 3D model for the **Master Corner-Turning Octahedron (Master CTO)**, fitted to photographs of the **ZePuzzles Master CTO (Tiled)** (~85 mm edge length, PETG 3D-printed black body with textured coloured tiles). Every parameter lives in [src/mastercto/config.ts](../src/mastercto/config.ts).

## Reference Sources and Observations

- **Product listings & photos:** 6 photos from TheCubicle (`tc_zepuzzles-master-cto_00..05`) and 4 photos from CubeIn (`cubein_mcto_00..03`) stored locally under `dev-assets/master-cto/photos/` (ignored by git).
- **Settled facts from photos & specs:**
  - **Size & finish:** ~85 mm edge length (`sizeMm: 'about 85'`), ~190 g, matte/textured PETG black plastic body with proud raised PLA tiles.
  - **Cut geometry:** Three symmetric cut planes along each of the 6 vertex axes (±x, ±y, ±z) at **±1/4**, **±1/2**, and **±3/4** of the vertex half-radius `√3`, dividing every face into 16 equal equilateral triangles (**128 tiles** total) and the octahedron into **63 convex cells**: 6 `tip` (4 tiles), 6 four-arm `hub` (4 tiles), 24 outer `wingEdge` (2 tiles), 12 middle `midEdge` (2 tiles), 8 face `centre` (1 tile), and 7 hidden internal `core` cells (`0` tiles) — **56 visible external pieces**.
  - **Rest state & turns:** 90° turns around all 6 corners (`u`, `U`, `Uw`, `2U`, `3U`, `4U`); note that adjacent 2-layer corners (`U`, `R`, `F` cut at `1/2`) are geometrically disjoint and commute (`R' F R F' = identity`), whereas 3-layer wide turns (`Uw`, `Rw`, `Fw` cut at `1/4`) overlap across wing edges, middle edges, and face centres.
  - **Colour scheme & handedness:** Same 8-colour octahedron scheme verified on `tc_01`, `tc_02`, `cubein_03` (`UFL` purple → `UFR` white → `DFR` red → `DFL` green around `F`).
- **Estimated / guessed details:**
  - Tile corner fillets (`stickerRadiusMm: 1.30`, `apexRadiusMm: 1.85`) and margins (`stickerMarginMm: 1.15`, `stickerRimMm: 1.85`) reflect both optical tile fit (`fit.py`) and layover calibration correcting for the proud PETG tile pedestal.
  - `edgeRadiusMm: 2.0`, `vertexRadiusMm: 3.0`, `gapMm: 0.30`, `bevelOuterMm: 0.35`, `bevelInnerMm: 0.12` capture the chunky 3D-printed corner chamfers while keeping `EDGE_FLAT = 1.41 mm < stickerRimMm = 1.85 mm` (zero tile overhang).

## Coordinate Frame & Notation

Same vertex-in-front octahedron frame (`inradius = 1`, `edge = √6`, vertices at `±√3`):

- `u r f l b d`: tip alone (layer 1, `1` cell).
- `U R F L B D`: 2 outer layers (layers `1..2`, `6` cells).
- `Uw / 3Uw`: 3 outer layers down to the face centres (layers `1..3`, `19` cells).
- `2U`, `3U`, `4U`: isolated inner slices (`5`, `13`, `25` cells).
- `'`, `2`, groups `( ... )2`, `( ... )'`, and commutators `[X, Y]` supported.

## Geometry Fit & Photo Layovers

Camera registration (`tools/master-cto/register.py`) fits a pinhole camera to the visible rounded outer tips (`vertexRadiusMm = 3.0`, `TIP_SCALE = 0.9635`) without using cuts or tiles (`rms = 1.97–2.59 px`):

- **Tile & groove fit (`tools/master-cto/fit.py`):**
  - Independent groove blackhat fit across 6 faces converges near `(0.276, 0.533, 0.798)`; aligned tile fit on `tc_01_F, tc_01_L, tc_02_BL` converges to **`(0.2526, 0.5047, 0.7589)`** (soft Dice `0.9472`), confirming exact **`(1/4, 1/2, 3/4)`** cut planes (snapped soft Dice `0.9305`, hard `0.8789`).
- **Final 3D mesh layover (`tools/master-cto/export.gen.ts` + `tools/master-cto/layover.py`)** comparing rendered tile meshes against extracted tile masks across 3 independent photos (8 visible faces):

| Photo / Face | Cam RMS | Raw Dice | Aligned Dice | IoU | Area Ratio | Components |
|---|---:|---:|---:|---:|---:|---:|
| `tc_01:DFL` | 1.97 px | 0.8495 | **0.9108** | 0.8362 | 1.108 | 16 |
| `tc_01:UFL` | 1.97 px | 0.8684 | **0.8703** | 0.7703 | 1.189 | 16 |
| `tc_01:UFR` | 1.97 px | 0.8125 | **0.8358** | 0.7179 | 1.171 | 16 |
| `tc_02:DBL` | 2.39 px | 0.8649 | **0.8789** | 0.7839 | 0.962 | 16 |
| `tc_02:UBL` | 2.39 px | 0.8519 | **0.8851** | 0.7939 | 0.996 | 16 |
| `cubein_03:DFL` | 2.22 px | 0.7642 | **0.8464** | 0.7338 | 0.881 | 16 |
| `cubein_03:UFL` | 2.22 px | 0.7662 | **0.8676** | 0.7662 | 1.024 | 16 |
| `cubein_03:UFR` | 2.22 px | 0.8624 | **0.8815** | 0.7882 | 1.049 | 16 |
| **Mean / Min** | — | **0.8300 / 0.7642** | **0.8721 / 0.8358** | — | — | — |

- **Scale perturbation sensitivity (`tools/master-cto/layover.py --scale`):**
  - `--scale 0.85`: raw mean drops `0.8300 → 0.7872`, aligned mean drops `0.8721 → 0.8283`.
  - `--scale 1.15`: raw mean drops `0.8300 → 0.8003`, aligned mean drops `0.8721 → 0.8249` (2 faces even merge to 15 components).

## Scramble & Mixing

Measured with `tools/master-cto/mixing.gen.ts` (250–300 seeds; 10 random `U`/`Uw` turns per line + random tips):

- `20 moves`: `82.1%` stickers off home
- `30 moves`: `82.9%` stickers off home
- `40 moves` (`TIMING.scrambleLines = 4`): **`83.0%`** stickers off home (`74.8%` tips, `76.0%` hubs, `95.7%` wing edges, `95.2%` mid edges, `96.3%` centres off home) — plateaus cleanly (`50`: `82.6%`).

## Known Limits

- Specular highlights on dark PETG grooves/tiles (`tc_01:UFR`, `cubein_03:DFL`) clip tile mask boundaries slightly on chrome-lit faces.
- Verification in this branch ran the Vitest math/manifold/UI suite, production build, and Python photo layovers; interactive Chromium layout checking was not run in this terminal-only session.
