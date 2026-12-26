# DaYan ShuangFeiYan (Twin Swallows) 3D Model

## Overview
- **Puzzle:** DaYan ShuangFeiYan (16-axis 3-rank cube)
- **Designer & Producer:** Daqing Bao / DaYan (2018)
- **Edge Length:** `67 mm` (`MM = 2 / 67`)
- **Stock Palette (Western BOY):** `U` White (`#f4f4f0`), `D` Yellow (`#ffd500`), `F` Green (`#009e47`), `B` Blue (`#0046ad`), `R` Red (`#c41e3a`), `L` Orange (`#ff5800`), black plastic body.

## Axial & Spherical Cut Geometry
The puzzle has **16 axes** arranged under full proper tetrahedral symmetry ($T \subset SO(3)$, `12` rotations preserving alternating cube corners):

- **4 Hexagonal (`H`) corner axes:** alternating cube corners `Ufr`, `Ubl`, `Dfl`, `Dbr` (`±(1, 1, 1) / √3` orbit).
- **12 Pentagonal (`P`) axes:** $T$-orbit of `(-1, 1, 3) / √11`, tilted at polar angle $\alpha = \arctan(\sqrt{2}/3) = 25.2394^\circ$ from each cube face normal (vertices of the truncated triakis tetrahedron):
  `Uf`, `Ub`, `Df`, `Db`, `Fu`, `Fd`, `Bu`, `Bd`, `Rf`, `Rb`, `Lf`, `Lb`.

Uniform arc-length weighted optimization across clean 3D studio views (`tools/shuangfeiyan/fit_cuts.py`) verified **spherical cuts** cleanly outperform cones (`0.514` vs `0.500` multi-view groove alignment and zero internal core shards):

- **`P` cut spheres:** center distance $C_P = 2.71198$, sphere radius $R_P = 1.96579$ (shell depth `0.74619`).
- **`H` cut spheres:** center distance $C_H = 3.89618$, sphere radius $R_H = 3.24663$ (shell depth `0.64955`).
- **Central core radius:** $R_{\text{core}} = 0.56$.

### Piece & Sticker Inventory
Partitioning $[-1, 1]^3$ by all `16` spherical shells produces **9** proper tetrahedral shape families totalling **86 moving pieces** and **126 stickers** (`21` per face):

- `4` Hex centers (`3` stickers each = `12`)
- `12` Pentagonal centers (`1` sticker each = `12`, where `Ub` carries the stock DaYan logo)
- `6` `P-P` central diamonds (`1` sticker each = `6`)
- `12` `P-P` edge triangles (`2` stickers each = `24`)
- `24` `H-P` edge quads (`12` left-chirality + `12` right-chirality = `24`)
- `4` non-turning `P-P-P` corners (`3` stickers each = `12`)
- `12` `H-P-P` cube-edge wing corners (`2` stickers each = `24`)
- `12` `H-P-P` face-interior triangles (`1` sticker each = `12`)

## Kinematics & Jumbling
- **Hexagonal (`H`) axes (`60°` steps):** Because the `6` nearest `P` axes sit symmetrically around `H` at $58.52^\circ$ polar angle and $60^\circ$ azimuth spacing, rotating `H` by any multiple of $60^\circ$ ($60^\circ, 120^\circ, 180^\circ, 240^\circ, 300^\circ$) keeps all `16` axes completely unblocked — permitting sweeping cross-corner `P` cuts right through a $60^\circ$-turned corner.
- **Pentagonal (`P`) axes (asymmetric azimuths):** Around a `P` axis (`(-1, 1, 3)/√11`), its `5` overlapping neighbours lie at azimuths `0° (P_opp)`, `+73.2213° (H_a)`, `+146.4427° (P_a)`, `-146.4427° (P_b)`, `-73.2213° (H_b)`:
  - **Stop 1 (`±67.1146°`):** aligns across the `P_a↔P_b` gap, unlocking `1` neighbouring `P` axis while bandaging the other `4` neighbours.
  - **Stop 2 (`±146.4427°`):** maps `P_b → P_opp → P_a` and `H_b → H_a`, simultaneously unlocking `3` neighbours (`P_opp`, `P_a`, and `H_a`) for deep jumbling sequences and commutators.

## Mathematical Curve Fitting & Verification
- **Centered plateau-sliced stickers (`src/shuangfeiyan/render/csg.ts`):** Each sticker is sliced directly from the filleted 3D piece's flat plastic top plateau (`slice(1 - 2e-5)`) with `outerRadius = 0.42 mm` (`maxReach = 0.45 mm`) on internal cut seams and `outerEdgeBevelMm = 0.98 mm` on outer cube edges, then inset uniformly (`stickerInsetMm = 0.82`, `stickerCornerMm = 0.85`) and lifted with a beveled vinyl skirt (`stickerLiftMm = 0.08`). This guarantees every sticker is centered cleanly inside its beveled plastic plateau with equal perimeter margins.
- **Algorithm-based scramble (`src/shuangfeiyan/scramble.ts` & `scrambler.ts`):** Uses verified cube-preserving edge 3-cycles, corner 5-cycles, and orbit exchanges conjugated over the 12 proper tetrahedral rotations (`TD_ROTATIONS`), followed by `pp-diamond`/`pp-tri` jumbling algorithms and a [jumbling walk](jumbling-scrambles.md), prefetched off the main thread in a Web Worker.
- **3D-over-photo layover (`tools/shuangfeiyan/layover.py`):** Verified across `5` independent rectified views including held-out face-on `DY-3R-ShuangFeiYan-03.JPG` (`sticker Dice = 0.922`, `groove Dice = 0.869`; mean across `5` views: `sticker Dice = 0.913`, `groove Dice = 0.854`, median per-sticker `IoU = 0.846`).
- **Mesh & sweep tests (`tests/shuangfeiyan/meshes.test.ts`):** All `9` filleted bodies are watertight single-component manifolds (`decompose().length === 1`), every sticker stays strictly inset inside its flat plateau (`>= 0.85 * stickerInsetMm`), and pairwise piece intersections stay `< 0.01 mm³` across solved, `60°` `H` turns, cross-corner `P` turns, mid-turn continuous sweeps, and jumbled scrambles.
