# Master FTO (4-Layer Face-Turning Octahedron)

A regular octahedron whose eight triangular faces turn in thirds (120°), cut four layers deep along every face axis so each face is divided into 16 equal equilateral triangles. The simulator lives in `src/masterfto/`, the tab is `?puzzle=master-fto`.

**Which puzzle.** The **mf8 Master FTO** (4-layer Face-Turning Octahedron, originally prototyped by **Tom van der Zanden** in 2010 and mass-produced by **mf8** in 2021). Geometry and sticker margins are fitted to the black-bodied stickered **mf8 Master FTO** (`tc_01`) and verified against three independent stickerless **mf8 Master FTO** photos (`scs_00`, `scs_01`, `tc_00`). It is *not* the 3-layer FTO (`d = 1/3`), the unequal-depth LanLan 4×4 Octahedron (10 stickers per face), the Skewb Diamond (`d = 0`), or the Edge-Turning Octahedron.

## Settled

| fact | source |
|---|---|
| 4 layers per axis; 16 equilateral triangles per face (128 stickers total across 86 external pieces + 38 hidden internal cells = 124 convex cells) | Product photos of mf8 Master FTO (`dev-assets/master-fto/photos/`); cell enumeration & volume check in `tests/masterfto/engine.test.ts` |
| Piece breakdown: 6 four-coloured corners, 24 split edges (two 12-piece chiral orbits), 24 tip centres (two 12-piece tetrahedral orbits), 24 wing centres (two 12-piece tetrahedral orbits), 8 middle centres (two 4-piece tetrahedral orbits) | Cell decomposition in `src/masterfto/pieces.ts`; subgroup orders verified by Schreier–Sims in `tests/masterfto/engine.test.ts` |
| Cut planes at `n_f · x = 1/2` (all 8 faces) plus `n_a · x = 0` (4 equatorial planes across opposite-face pairs) | Fitted to black-bodied `tc_01` (`d = 0.5106`) and 6 stickerless faces (`d = 0.5109`), snapped to exact `1/2` (`tools/master-fto/fit.py`) |
| 80 mm edge length (~65.3 mm face-to-face height; ~66 mm listed), 157 g | [SpeedCubeShop mf8 Master FTO](https://www.speedcubeshop.com/products/mf8-master-fto), mf8 listing (`90 × 82 × 66 mm`) |
| Standard FTO notation `U F R L B D BR BL` (120° CW from outside; `'` counter-clockwise), wide `Uw`/`u` (2 layers), inner slice `2U` (layer 2), `3U` / `3Uw` | Community Master FTO tutorials/scrambles; verified in `tests/masterfto/engine.test.ts` |
| Colour scheme & handedness (black-bodied stickered `tc_01`): White/Yellow (`U`/`D`), Green/Blue (`F`/`B`), Red/Orange (`R`/`BL`), Purple/Grey (`L`/`BR`); `U/B/R` cyclic order at `VTR` | Verified on `tc_mf8-master-fto_01.jpg` (`U` White with mf8 logo, `B` Blue, `R` Red) |

## Guesses

- **Edge/vertex rounding and internal gap** (`1.4 mm` edge radius, `2.0 mm` vertex radius, `0.3 mm` gap, `0.35 mm` outer bevel, `0.12 mm` inner bevel) are chosen to match the rounded plastic rim visible on `tc_mf8-master-fto_01.jpg` and `scs_mf8-master-fto_00.jpg` while keeping every sticker strictly on the flat of its face.
- **Inside.** The internal ball-core/track mechanism is not modelled; internal faces seen mid-turn are flat black cuts.

## Frame

Standard Corner-In-Front (CIF) grip: `+x` right, `+y` up, `+z` toward the viewer. Vertex `VF = (0, 0, √3)` points straight toward `+z`, surrounded by `U` (top, White), `R` (right, Red), `F` (bottom, Green), and `L` (left, Purple), with `B` (top-back, Blue), `D` (bottom-back, Yellow), `BR` (right-back, Grey), and `BL` (left-back, Orange) behind. Inradius is `1`, edge length `√6`, volume `4√3`.

## Geometry

The eight planes `n_f · x = 1/2` and four central planes `n_a · x = 0` cut the octahedron into **124 convex cells**: 6 corners, 24 edges, 24 tip centres, 24 wing centres, 8 middle centres, plus 38 hidden internal cells. Notice `d = 1/2` is the unique outer cut depth where all three cut directions on a face concur at 6-way vertices (creating 16 equal triangles with no extra truncated polygons).

**Fit.** `tools/master-fto/register.py` fits a pinhole camera (principal point at the image centre) to the outer octahedron corners only, flattening visible faces onto a canonical `1000 × 1000` equilateral triangle. `tools/master-fto/fit.py` fits `d` independently to the dark grooves across 6 stickerless faces (`d = 0.5109`) and to the sticker masks on black-bodied `tc_01` (`U`, `R`: free fit `d = 0.5106`, snapped to exact `1/2`).

| constant (`src/masterfto/config.ts`) | value (`mm` at 80 mm edge) | fitted fraction of edge |
|---|---|---|
| cut depth `CUT_DEPTH` | `1/2` inradius (+ central `0`) | `0.5106` (stickered), `0.5109` (grooves) → `1/2` |
| `stickerMarginMm` | `1.06 mm` | `0.0132` |
| `stickerRimMm` | `1.24 mm` | `0.0142` fitted (`0.0155` used to clear `1.4 mm` edge radius) |
| `stickerRadiusMm` | `1.53 mm` | `0.0191` |
| `apexRadiusMm` | `2.55 mm` | `0.0392` fitted (`0.0319` used to clear short sides cleanly) |

## Layover of the final meshes

`tools/master-fto/export.gen.ts` writes the final rounded bodies and stickers (`fit-out/master-fto/mesh.json`); `tools/master-fto/layover.py` renders them through the silhouette-fitted camera and scores overall Dice, IoU, per-family Dice (`corner`, `edge`, `tipCentre`, `wingCentre`, `midCentre`), and connected components on the flattened face:

| photo | puzzle, source | face | mode | Dice (outline → aligned) | IoU | cor / edg / tip / win / mid |
|---|---|---|---|---|---|---|
| `tc_01` | mf8 Master FTO, black stickered (TheCubicle) | `U` | stickered | 0.855 → **0.907** | 0.829 | 0.858 / 0.916 / 0.899 / 0.922 / 0.956 |
| `tc_01` | mf8 Master FTO, black stickered (TheCubicle) | `R` | stickered | 0.756 → **0.891** | 0.804 | 0.886 / 0.903 / 0.845 / 0.917 / 0.900 |
| `scs_00` | mf8 Master FTO, stickerless (SpeedCubeShop) | `R` | body flats | 0.889 → **0.926** | 0.863 | 0.927 / 0.930 / 0.923 / 0.921 / 0.929 |
| `scs_00` | mf8 Master FTO, stickerless (SpeedCubeShop) | `F` | body flats | 0.900 → **0.932** | 0.873 | 0.910 / 0.937 / 0.935 / 0.937 / 0.946 |
| `tc_00` | mf8 Master FTO, stickerless (TheCubicle) | `R` | body flats | 0.915 → **0.931** | 0.871 | 0.934 / 0.932 / 0.929 / 0.928 / 0.928 |
| `tc_00` | mf8 Master FTO, stickerless (TheCubicle) | `F` | body flats | 0.892 → **0.919** | 0.850 | 0.937 / 0.922 / 0.905 / 0.914 / 0.908 |
| `scs_01` | mf8 Master FTO, stickerless (SpeedCubeShop) | `R` | body flats | 0.894 → **0.915** | 0.844 | 0.883 / 0.927 / 0.912 / 0.921 / 0.923 |
| `scs_01` | mf8 Master FTO, stickerless (SpeedCubeShop) | `F` | body flats | 0.877 → **0.934** | 0.877 | 0.936 / 0.932 / 0.919 / 0.953 / 0.931 |

Across all 8 faces (4 independent photos), mean Dice is **0.919** (worst **0.891**, every face ≥ 0.85). On `tc_01` (`U`, `R`), perturbing sticker scale to `0.85×` or `1.15×` drops mean Dice from **0.899** (worst **0.891**) to **0.846** (worst **0.819**) and **0.850** (worst **0.827**).

## Moves and scramble

Every move rotates 1/3 turn (120°) clockwise (`k = 1`) or counter-clockwise (`k = -1`) about a face's outward axis. Outer face turns (`U`–`BL`) carry 25 surface pieces (28 cells), wide two-layer turns (`Uw`–`BLw`) carry 43 surface pieces (62 cells), and inner slice turns (`2U`–`2BL`) carry 18 surface pieces (34 cells).

Scramble: 50 random turns (5 lines of 10) drawn from all 8 outer face turns (`U`–`BL`) plus the 4 canonical 2-layer wide turns (`Uw`, `Fw`, `Rw`, `Lw`), avoiding repeating the same face/depth consecutively along an axis. Over 1000 seeds (`tools/master-fto/mixing.gen.ts`), 50 moves put **74.8%** of stickers off their home face (uniform random: `75.0%` because the two 4-face tetrahedral orbits never mix) and **83.7% / 91.6% / 91.7% / 91.5% / 73.9%** of corners / edges / tip centres / wing centres / middle centres off their home slots (uniform random: `83.3% / 91.7% / 91.7% / 91.7% / 75.0%`).

## Known limits

- Only one black-bodied stickered studio photo (`tc_01`) was available alongside three stickerless studio photos (`scs_00`, `scs_01`, `tc_00`).
- On `scs_01`, the top cyan face is nearly edge-on, leaving a 10.8 px RMS corner registration residual (`0.915` / `0.934` Dice on `R` and `F`).
- The scramble is random-move (50 moves) rather than random-state.
- No logo or internal core mechanism is modelled.
