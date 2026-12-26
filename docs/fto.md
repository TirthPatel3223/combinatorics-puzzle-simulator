# Face-Turning Octahedron (FTO)

A regular octahedron whose eight triangular faces turn in thirds (120°), with cut planes at one third of the inradius dividing every face into nine equal triangles. The simulator lives in `src/fto/`, the tab is `?puzzle=fto`.

**Which puzzle.** The standard 3-layer Face-Turning Octahedron (invented by David Pitcher, c. 2001–2003, patent filed July 2003; mass-produced by LanLan, ShengShou, DianSheng, QiYi and DaYan). Geometry and sticker margins are fitted to the black-bodied **QiYi FTO (Magnetic, Tiled)** and verified on a held-out **LanLan FTO**. It is *not* the deeper-cut 2-layer Skewb Diamond (`d = 0`), the Edge-Turning Octahedron (Clover Octahedron), or the 4-layer mf8 Master FTO.

## Settled

| fact | source |
|---|---|
| 6 four-coloured corners, 12 edges, 24 centre triangles in two separate 12-piece orbits (42 external pieces, 72 stickers, 9 per face) | [Speedsolving Wiki](https://www.speedsolving.com/wiki/index.php/Face_Turning_Octahedron), [Jaap's Puzzle Page](https://www.jaapsch.net/puzzles/octahedron.htm); verified in `tests/fto/engine.test.ts` |
| Cut planes at `n_f · x = 1/3` (inradius 1), meeting at the face centres (`1/3` and `2/3` of each face altitude) | fitted to QiYi FTO photos (`tools/fto/fit.py`: free fit `0.3383`, snapped to `1/3`) |
| 8-face notation `U F R L B D BR BL` (120° CW from outside; `'` counter-clockwise), plus wide `Uw`/`u` and slice `2U` | [Speedsolving Wiki](https://www.speedsolving.com/wiki/index.php/Face_Turning_Octahedron), Corner-In-Front (CIF) standard |
| Modern colour scheme & handedness: opposite pairs White/Yellow (`U`/`D`), Green/Blue (`F`/`B`), Red/Orange (`R`/`BL`), Purple/Grey (`L`/`BR`); `B → R → L` clockwise around `U` | verified against product photos of QiYi, DaYan, DianSheng and ShengShou FTOs (`dev-assets/fto/photos/`) |
| 31,408,133,379,194,880,000,000 (`3.14 × 10²²`) states | [Jaap's Puzzle Page](https://www.jaapsch.net/puzzles/octahedron.htm); orbit subgroup orders (`11,520` corners, `12!/2` edges, two `12!/2` centre orbits) verified by Schreier–Sims in `tests/fto/engine.test.ts` |

## Guesses

- **Size**: QiYi Magnetic FTO is listed as 60 × 60 × 60 mm face-to-face (`inradius = 30 mm`, giving edge `30√6 ≈ 73.5 mm`, matching DaYan FTO's ~72 mm edge). This only sets the millimetre scale of the margins.
- **Edge/vertex rounding and internal gap** (`1.5 mm` edge radius, `2.0 mm` vertex radius, `0.3 mm` gap, `0.35 mm` outer bevel) are chosen to match the flat black plastic rim visible on the QiYi FTO while keeping every sticker strictly on the flat of its face.
- **Inside.** The ball-core/track mechanism is not modelled; internal faces seen mid-turn are flat black cuts.

## Frame

Standard Corner-In-Front (CIF) grip: `+x` right, `+y` up, `+z` toward the viewer. Vertex `VF = (0, 0, √3)` points straight toward `+z`, surrounded by `U` (top, White), `R` (right, Red), `F` (bottom, Green), and `L` (left, Purple), with `B` (top-back, Blue), `D` (bottom-back, Yellow), `BR` (right-back, Grey), and `BL` (left-back, Orange) behind. Inradius is `1`, edge length `√6`, volume `4√3`.

## Geometry

The eight planes `n_f · x = 1/3` cut the octahedron into **51 convex cells**: 6 corners, 12 edges, 24 centres (12 in tetrahedral orbit `{U, F, BR, BL}` and 12 in `{D, B, R, L}`), plus 8 internal face caps and 1 central octahedral core.

**Fit.** `tools/fto/register.py` fits a pinhole camera (principal point at the image centre) to the outer octahedron corners only, and flattens each visible face onto a canonical `1000 × 1000` equilateral triangle. `tools/fto/fit.py` fits the cut depth `d`, cut-side sticker margin, outer-rim margin, corner radius and vertex-apex radius to `qiyi_00` (`U`) and `qiyi_02` (`D`). Left free, `d` converges to **`0.3383`** (`1/3 = 0.3333`).

| constant (`src/fto/config.ts`) | value (`mm` at 73.5 mm edge) | fitted fraction of edge |
|---|---|---|
| cut depth `CUT_DEPTH` | `1/3` inradius | free fit `0.3383` → `1/3` |
| `stickerMarginMm` | `1.10 mm` | `0.0150` |
| `stickerRimMm` | `1.63 mm` | `0.0222` |
| `stickerRadiusMm` | `1.46 mm` | `0.0199` |
| `apexRadiusMm` | `1.91 mm` | `0.0260` |

## Layover of the final meshes

`tools/fto/export.gen.ts` writes the final rounded bodies and stickers (`fit-out/fto/mesh.json`); `tools/fto/layover.py` renders them through the silhouette-fitted camera and scores overall Dice, IoU, per-family Dice (`corner`, `edge`, `centre`), and connected components on the flattened face.

| photo | puzzle, source | face | Dice (outline → aligned) | IoU | corner / edge / centre | used to fit |
|---|---|---|---|---|---|---|
| `qiyi_00` | QiYi Magnetic Tiled (SpeedCubeShop) | `U` | 0.889 → **0.941** | 0.889 | 0.902 / 0.963 / 0.954 | yes |
| `qiyi_02` | QiYi Magnetic Tiled (SpeedCubeShop) | `D` | 0.897 → **0.916** | 0.845 | 0.882 / 0.932 / 0.930 | yes |
| `qiyi_03` | QiYi Magnetic Tiled (SpeedCubeShop) | `U` | 0.738 → **0.876** | 0.780 | 0.860 / 0.889 / 0.879 | no |
| `lanlan_00` | LanLan FTO (TheCubicle, black stickered) | `L` | 0.815 → **0.851** | 0.740 | 0.790 / 0.889 / 0.872 | no |
| `tc_qiyi_00` | QiYi Tiled, off-centre oblique (TheCubicle) | `U`, `R` | 0.704 → **0.756**, 0.701 → **0.760** | 0.608, 0.613 | — | no |

Across all 4 face-on photos, mean Dice is **0.896** (worst **0.851**, both held-out face-on photos ≥ 0.85). Perturbing sticker scale to `0.85×` or `1.15×` drops overall mean Dice from **0.850** to **0.790** and **0.831**.

Photos are kept in the gitignored `dev-assets/fto/photos/`; sheets (`photo | render | 50/50 blend | photo + outlines`) are written to `fit-out/fto/`.

## Moves and scramble

Every move rotates 1/3 turn (120°) clockwise (`k = 1`) or counter-clockwise (`k = -1`) about a face's outward axis. Face turns carry 15 surface pieces (3 corners, 3 edges, 9 centres) + 1 hidden cap; wide turns (`Uw`/`u`) carry 27 surface pieces (35 cells); middle slice turns (`2U`) carry 12 surface pieces (19 cells).

Scramble: 30 random outer face turns (3 lines of 10), avoiding consecutive same-face moves and `A B A` when `A` and `B` are opposite faces. Over 2000 seeds (`tools/fto/mixing.gen.ts`), 30 moves put **74.9%** of stickers off their home face (uniform random state: `75.0%` because the two 4-face tetrahedral orbits never mix) and **83.6% / 91.7% / 91.6%** of corners / edges / centres off their home slots (uniform random: `83.3% / 91.7% / 91.7%`).

## Known limits

- On `tc_qiyi_00`, the puzzle sits off-centre in a cropped studio shot, so fixing the principal point at the image centre leaves ~11.6 px RMS corner error and lowers Dice on its two oblique faces (`0.756`, `0.760`).
- The scramble is random-move (30 moves) rather than random-state.
- `public/rungs/fto.json` is generated from our own FTO engine (`tools/fto/rungs.gen.ts`: Edges → Orbit-1 centres → Orbit-0 centres → Corners) rather than exported from `Cube_Solving_Pipeline` (where only `pg_fto.json` exists without a trained ladder).
- No logo or internal core magnets are modelled.
