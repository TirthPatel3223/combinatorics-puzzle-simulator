# Corner-Turning Octahedron (DianSheng Galaxy CTO)

Interactive 3D model for the **Corner-Turning Octahedron (CTO)**, fitted to photographs of the **DianSheng Galaxy CTO** (65 mm edge length, stickerless magnetic). Every parameter lives in [src/cto/config.ts](../src/cto/config.ts).

## Reference Sources and Observations

- **Product listings & studio photos:** 12 photos from TheCubicle and 18 photos from CubeIn stored locally under `dev-assets/cto/photos/` (ignored by git; including solved views `cubein_cto_03`, `cubein_cto_05`, `cubein_cto_08`, `tc_..._00`, `tc_..._09`, plus turned/box views).
- **Settled facts from photos & specs:**
  - **Edge length:** 65 mm (`sizeMm: '65'`).
  - **Cut geometry:** Two symmetric cut planes along each of the 6 vertex axes (±x, ±y, ±z) at **±1/3** and **±2/3** of the vertex half-radius `√3`, slicing each triangular face into 9 equal equilateral triangles (72 stickers total) and the octahedron into **25 convex cells**: 6 `tip` (4 stickers each), 6 four-arm `hub` (4 stickers each), 12 `edge` (2 stickers each), and 1 hidden internal `core` cube (`0` stickers) — 24 visible external pieces total.
  - **Rest state & turns:** 90° (quarter-turn) steps around each of the 6 corner axes (`U, R, F, L, B, D`); 45° poses shown on box artwork are mid-turn states only.
  - **Colour scheme & handedness:** Opposite pairs white/yellow, red/orange, green/blue, purple/grey; clockwise around `F (+z)` seen from outside: `UFL` purple → `UFR` white → `DFR` red → `DFL` green.
- **Estimated / guessed details:**
  - Because DianSheng Galaxy CTO is glossy stickerless plastic (with a black internal option only for internal track surfaces), the web simulator renders the modern contrasting fitted scheme on chamfered plastic flats + raised rounded sticker facets (`bodyColor: '#131315'`, `gapMm: 0.3`, `bevelOuterMm: 0.35`, `stickerMarginMm: 1.05`, `stickerRimMm: 1.50`).
  - `edgeRadiusMm: 1.4` and `vertexRadiusMm: 1.8` approximate the factory outer edge and corner rounding (fitted against piece flats; inside `EDGE_FLAT = 0.99 mm < stickerRimMm = 1.50 mm` so zero overhang).

## Coordinate Frame & Notation

Vertex-in-front grip with octahedron inradius `1`, edge length `√6`, and 6 vertices at distance `√3` along the axes:

- **Vertices (axes):** `U (0, +√3, 0)`, `R (+√3, 0, 0)`, `F (0, 0, +√3)`, `L (-√3, 0, 0)`, `B (0, 0, -√3)`, `D (0, -√3, 0)`.
- **Faces:** `UFR, DFR, DFL, UFL, UBR, DBR, DBL, UBL`.
- **Moves (clockwise 90° from outside):**
  - `U R F L B D`: 2-layer deep corner turn (tip + hub + 4 upper edges = 6 cells).
  - `u r f l b d`: tip alone (layer 1, 1 cell).
  - `2U 2R ...`: 2nd-ring slice alone (layer 2, 5 cells).
  - `Uw` / `3U`: 3-layer wide turn to the equatorial plane (19 cells).
  - `'`, `2`, parentheses `( ... )2`, `( ... )'`, and commutators `[X, Y]` supported.

## Geometry Fit & Photo Layovers

Camera registration (`tools/cto/register.py`) fits a pinhole camera purely to outer octahedron corners (`rms = 0.15–6.58 px`), leaving cuts and piece flats untouched:

- **Groove fit (`tools/cto/fit.py`) across 8 faces:** free fit converges to `d_inner = 0.3412, d_outer = 0.6823` (loss `8.96 px`) vs exact `1/3, 2/3` (`10.84 px`); snapped `(1/3, 2/3)` body-flats soft Dice = `0.9747`, hard Dice = `0.9393`.
- **Final 3D mesh layover (`tools/cto/export.gen.ts` + `tools/cto/layover.py`)** comparing rendered body flats against extracted plastic piece masks inside canonical faces across 4 independent photos (8 visible faces):

| Photo / Face | Cam RMS | Body Dice | IoU | Area Ratio | Components |
|---|---:|---:|---:|---:|---:|
| `cubein_08:DFL` | 3.29 px | **0.9001** | 0.8184 | 0.908 | 10 |
| `cubein_08:UFL` | 3.29 px | **0.8933** | 0.8072 | 0.939 | 9 |
| `cubein_03:UFR` | 0.15 px | **0.8792** | 0.7844 | 0.971 | 9 |
| `cubein_03:DFR` | 0.15 px | **0.9126** | 0.8393 | 0.897 | 9 |
| `cubein_05:UFR` | 0.74 px | **0.8711** | 0.7717 | 1.009 | 9 |
| `cubein_05:DFR` | 0.74 px | **0.9031** | 0.8234 | 0.897 | 9 |
| `tc_00:UFR` | 6.58 px | **0.8715** | 0.7722 | 0.961 | 9 |
| `tc_00:DFR` | 6.58 px | **0.8879** | 0.7984 | 0.921 | 9 |
| **Mean / Min** | — | **0.8899 / 0.8711** | — | — | — |

- **Scale perturbation sensitivity (`tools/cto/layover.py --scale`):**
  - `--scale 0.85`: mean BodyDice drops `0.8899 → 0.7681` (min `0.7406`).
  - `--scale 1.15`: scaling body flats out bridges piece bevels across cuts (`Comp` collapses `9 → 1`, AreaR `1.03–1.16`, mean BodyDice `0.9415`), confirming that the 1.00 mesh bevels keep all 9 piece flats separated cleanly inside each groove.

## Scramble & Mixing

Measured with `tools/cto/mixing.gen.ts` (300 seeds; 10 deep 2-layer corner moves per line + random tip twists, avoiding consecutive same-axis and redundant `A B A` opposite-axis moves):

- `10 moves`: `78.0%` stickers off home
- `20 moves` (`TIMING.scrambleLines = 2`): **`79.5%`** stickers off home (`75.4%` tips, `75.5%` hubs, `95.7%` edges off home) — plateaus cleanly (`30`: `79.1%`, `40`: `79.3%`).

## Known Limits

- Internal core geometry is modelled as a single solid central cube rather than the factory 6-axis ball core + magnets.
- Verification in this branch ran the Vitest math/manifold/UI suite, production build, and Python photo layovers; interactive Chromium layout checking was not run in this terminal-only session.
