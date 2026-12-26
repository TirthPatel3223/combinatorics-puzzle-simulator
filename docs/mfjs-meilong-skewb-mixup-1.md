# MFJS MeiLong Skewb Mixup I, II & III

Interactive 3D simulators for the **MoYu / MoFang JiaoShi (MFJS) MeiLong Skewb Mixup series** (*Mixup I / II / III*, also sold as the *MoYu MeiLong HunYuan Oblique Turning Cube V1 / V2 / V3*, 2021), built with deep watertight CSG geometry (black plastic body with raised vinyl stickers, like the Puppet Cubes) (`manifold-3d`), exact group-closed orientation tracking (with dynamic `1e-9`-snapped interning for `60°`/`90°` shape-shifting stops), animated physical scrambles, and photo-validated surface geometry.

## Identity & Variants

| Variant | Slug | Pieces (C / Cr / Sec) | Colored Facelets | Circle Cut & Stop | Wing Shape-Shifting |
|---|---|---|---|---|---|
| **Mixup I (V1)** | `mfjs-meilong-skewb-mixup-1` | `38` (`6` / `8` / `24` halves) | `54` (`9` / face) | `180°` diameter (`180°` flip) | No (always cube-shape on close) |
| **Mixup II (V2)** | `mfjs-meilong-skewb-mixup-2` | `62` (`6` / `8` / `48` quarters) | `78` | `90°` radial cuts (`±90°`, `180°`) | Yes (`±90°` protruding wings) |
| **Mixup III (V3)** | `mfjs-meilong-skewb-mixup-3` | `86` (`6` / `8` / `72` 60°-sectors) | `102` | `60°`/`120°` radial cuts (`±60°`, `±120°`, `180°`) | Yes (`±60°`/`±120°` protruding wings) |

| Field | Value |
|---|---|
| Maker / brand | MoYu / MoFang JiaoShi (MFJS MeiLong series), 2021 |
| Alternate names | MeiLong Skewb Mixup 1 / 2 / 3, HunYuan Oblique Turning Cube V1 / V2 / V3 (混元斜转魔方 1/2/3号) |
| Size & weight | `61.2 × 61.2 × 61.2 mm`, ~`122 g` |
| Color scheme | Standard Western MoYu MeiLong bright (stickered on a black body): `U=White`, `D=Yellow`, `F=Green`, `B=Blue`, `R=Red`, `L=Orange` |

### Reference Sources

- [SpeedCubeShop Mixup I](https://speedcubeshop.com/products/moyu-meilong-skewb-mixup-i), [Mixup II](https://speedcubeshop.com/products/moyu-meilong-skewb-mixup-ii), [Mixup III](https://speedcubeshop.com/products/moyu-meilong-skewb-mixup-iii): dimensions, stickerless reference photos.
- [TheCubicle Mixup I](https://www.thecubicle.com/products/mfjs-meilong-skewb-mixup-i), [Mixup II](https://www.thecubicle.com/products/mfjs-meilong-skewb-mixup-ii), [Mixup III](https://www.thecubicle.com/products/mfjs-meilong-skewb-mixup-iii): crisp studio faces (`cubicle_0.jpg`, `cubicle_v2_0.jpg`, `cubicle_v3_0.jpg`) and box diagrams.
- [CubingOutLoud Mixup 1](https://www.cubingoutloud.com/products/moyu-meilong-mixup-skewb-1), [Mixup 2](https://www.cubingoutloud.com/products/moyu-meilong-mixup-skewb-2), [Mixup 3](https://www.cubingoutloud.com/products/moyu-meilong-mixup-skewb-3): high-resolution official studio renders (`shop2_0.jpg`, `col_v2_0.jpg`, `col_v3_0.jpg`).
- [Z3Cubing Mixup I review & solve (`_fYEQed7Ujs`)](https://www.youtube.com/watch?v=_fYEQed7Ujs): `60°` Skewb half-turn aligning two semicircular inserts into a complete circle, followed by `180°` circle flips and scrambles (`02:16–02:58`), plus Mixup II/III overview.
- [Brent Richter Mixup I tutorial (`8SSxidqBEVw`)](https://www.youtube.com/watch?v=8SSxidqBEVw): face-on solved view (`00:20`), `60°` alignment and half-circle manipulation (`00:46–01:05`), scrambled state (`01:30`).
- [Kevin Sadler, PuzzleMad "Skewb Extras"](http://www.puzzlemad.co.uk/2021/08/skewb-extras.html): photos and comparison across Mixup I (halves, `180°` flips), Mixup II (`90°` stops, shape-shifting wings), and Mixup III (thirds/`60°` sectors, shape-shifting wings).

## Geometry & Cut Fitting (`src/skewbmixup1/config.ts`)

In normalized cube coordinates `[-1, 1]^3` (`1` unit = `30.6 mm`):

- **Skewb cuts:** the 4 standard planes `(±1, ±1, ±1)·x = 0` through the origin.
- **Spherical circle cuts (all 3 variants):** along each Skewb cut segment on a face, the circular insert is cut by a **3D sphere** centered on `p = (0.5t, 0.5t, t)` (for the `+z` face's `+x, +y` quadrant, lying strictly in `x + y - z = 0`).
  - **Why a sphere:** At `±60°` around `(1, 1, 1)/√3`, the stationary `L` face normal `(-1, 0, 0)` and the rotated `U` face normal `(-1/3, 2/3, 2/3)` meet symmetrically at `35.264°` around `a = normalize(p) = (-2, 1, 1)/√6` (or local `(0.5, 0.5, 1)/√1.5`). Any sphere centered on `p` intersects both faces in true circles and stays invariant throughout rotation around `a`.
  - **Model comparison & fit:** Minimizing blackhat groove-centerline chamfer distance across three independent V1 rectified faces (`shop2_blue`, `scs1_yellow`, `brent20_blue`) gave:
    - Circle center offset on `[-1, 1]^2`: **`c = 0.5174`** (`t = 2c = 1.0348`, `~1.06 mm` outside the cube surface, giving a clean `4.6°` draft angle with no undercut).
    - Face circle radius: **`r = 0.4308`**, corresponding to 3D sphere radius **`R_s = hypot(r, t - 1) = 0.4322`** (`13.23 mm`).
- **Radial sector planes for Mixup II & III (`src/skewbmixup1/render/csg.ts`):**
  - Extending `buildHalfCircleSolid` via `buildSectorSolid(..., variant, sectorIdx)`, the semicircle on the center side is sliced by radial planes through `p` containing the 3D circle axis `a`:
    - **Mixup II (`variant = 2`):** `90°` radial wedge per quadrant (`4` quarter-circles per full circle).
    - **Mixup III (`variant = 3`):** `60°` radial wedges (`±60°` rays dividing the semicircle into `3` sectors per half, `6` sectors per full circle).
  - Because every `90°` (V2) and `60°` (V3) rotation aligns two radial cuts back onto the active Skewb cut plane, closing a Skewb cut by `∓60°` with protruding wings preserves full clearance against all neighboring Skewb planes and sphere pockets without interference.
- **Deep stickered construction (black body + raised vinyl stickers) (`src/skewbmixup1/render/csg.ts`):**
  - Corners and Centers extend inward all the way to **`coreR = 0.46`** (`14.08 mm`), and circle sectors extend `12.1 mm` deep inside solid spherical pockets carved out of the Centers.
  - Exact gap-free solid volumes sum to `cube - core` within `10^-3` on V1, V2, and V3, preventing any see-through holes at rest, mid-turn, or shape-shifted.
  - Tight gap **`gapMm = 0.34`** (`0.17 mm` per side) with `cutRoundMm = 0.36` and `boxRoundMm = 0.85`.

## Photo Layover & Collision Verification

- **Orthographic Layover (`tools/skewbmixup1/layover.py`):**

| Variant | Reference Face | Role | Surface Dice | IoU | Center (`n=1`) | Sector | Corner (`n=4`) |
|---|---|---|---|---|---|---|---|
| **V1** | `shop2_blue` (CubingOutLoud) | Fit | **0.955** | 0.914 | 0.954 | 0.958 (`n=4`) | 0.961 |
| **V1** | `shop2_red` (CubingOutLoud) | **Holdout** | **0.938** | 0.883 | 0.917 | 0.918 (`n=4`) | 0.961 |
| **V1** | `scs1_yellow` (SpeedCubeShop) | Fit | **0.944** | 0.894 | 0.944 | 0.948 (`n=4`) | 0.957 |
| **V1** | `brent20_blue` (Brent Richter) | Fit | **0.966** | 0.934 | 0.962 | 0.953 (`n=4`) | 0.962 |
| **V1** | `z3_153_white` (Z3Cubing, swap) | **Holdout** | **0.955** | 0.914 | 0.948 | 0.948 (`n=4`) | 0.974 |
| **V2** | `col_v2_blue` (CubingOutLoud) | **Holdout** | **0.945** | 0.895 | 0.940 | 0.918 (`n=8`) | 0.964 |
| **V2** | `col_v2_red` (CubingOutLoud) | **Holdout** | **0.920** | 0.852 | 0.897 | 0.856 (`n=8`) | 0.961 |
| **V2** | `cubicle_v2_yellow` (TheCubicle) | **Holdout** | **0.964** | 0.930 | 0.959 | 0.952 (`n=8`) | 0.974 |
| **V3** | `col_v3_blue` (CubingOutLoud) | **Holdout** | **0.938** | 0.883 | 0.938 | 0.894 (`n=12`) | 0.963 |
| **V3** | `col_v3_red` (CubingOutLoud) | **Holdout** | **0.918** | 0.849 | 0.901 | 0.837 (`n=12`) | 0.964 |
| **V3** | `cubicle_v3_yellow` (TheCubicle) | **Holdout** | **0.954** | 0.913 | 0.954 | 0.922 (`n=12`) | 0.965 |

  - Perturbed control (`sphereCenterFactor = 1.0`, `sphereRadius × 0.88`) drops interior groove overlap (`GapOv`) on V1 from `0.696` to `0.475` (`shop2_blue`), on V2 from `0.645` to `0.506` (`cubicle_v2_yellow`), and on V3 from `0.329` to `0.275` (`cubicle_v3_yellow`).
- **Solid Collision Sweeps (`tests/skewbmixup1/csg.test.ts`):**
  - **V1, V2, and V3 resting pairwise overlaps** across all `38` / `62` / `86` pieces: `0.0000 mm³`.
  - **V1 Skewb `120°` (`20°–100°`) & Circle `180°` (`30°–150°`) sweeps:** `0.0000 mm³`.
  - **V2 (`90°` stop) & V3 (`60°` stop) circle sweeps + shape-shifted Skewb `120°` sweeps** (`UFL` & `UFR` with protruding wings): `0.0000 mm³`.
  - All piece prototypes (`3` for V1, `4` for V2, `5` for V3) are single-component watertight manifolds (`components === 1`).

## Moves, Notation, & Scramble

- **Skewb turns (3 letters):** `UFR`, `UFL`, `UBR`, `UBL`, `DFR`, `DFL`, `DBR`, `DBL`.
  - `UFR` / `UFR'`: `±120°` full Skewb turn (still allowed while shape-shifted in V2/V3 as long as all 8 Corners & 6 Centers are Skewb-aligned).
  - `UFR+60` / `UFR-60` (or shorthand `UFR+` / `UFR-`): `±60°` half Skewb turn, aligning 3 circles across that Skewb cut. While skewed, the other 3 Skewb cuts are blocked.
- **Circle turns (2 letters):** `UF`, `UR`, `UB`, `UL`, `DF`, `DR`, `DB`, `DL`, `FR`, `FL`, `BR`, `BL` (either letter order accepted, e.g. `BU` = `UB`).
  - Blocked at Skewb-aligned state; when skewed `±60°`, turns the aligned circle by multiples of the variant's stop angle:
    - **V1:** `180°` (`UB`, `UB+180`).
    - **V2:** `±90°` / `180°` (`UB`, `UB'`, `UB2`, `UB+90`). Non-`90°` angles like `UB+60` are rejected.
    - **V3:** `±60°` / `±120°` / `180°` (`UB`, `UB'`, `UB2`, `UB3`, `UB+60`). Non-`60°` angles like `UB+45` are rejected.
- **Orientation closure:** All `O` and skewed `R_{±60°}(d_k)·O` orientations form the base `120`-element table (`0..119`), extended dynamically on demand via `1e-9`-snapped matrix interning in `Mixup1OrientationTable` (`src/skewbmixup1/geometry.ts`) for arbitrary V2 `90°` and V3 `60°` wing orbits.
- **Scramble II / III (two-stage algorithmic + shape-shifting):**
  1. **Sector-mixing stage:** alternates random `120°` Skewb turns with wing-passing algorithms from `MIX_MACROS` (`src/skewbmixup1/mixMacros.ts`) until nearly every half-circle slot holds sectors from different halves.
  2. **Shape-shifting stage:** opens Skewb cuts by `±60°`, turns `1–2` aligned circles by non-`180°` wing angles (`±90°` on V2; `±60°`/`±120°` on V3), closes the cut by `±60°`, and interleaves `120°` Skewb turns across different diagonals so protruding wings move out of their flush face orbits into different orbits. 12 such steps, each the best of six by sectors sticking out.
- **Scramble I (`src/skewbmixup1/scramble.ts`):** `18` cycles of (`120°` Skewb turn -> `±60°` Skewb skew -> random aligned circle turns -> `±60°` return to cube shape), followed by `4` final `120°` Skewb turns. Averaged over `6` seeds:
  - **V1:** `20.3 / 24` half-circles, `31.5 / 38` pieces displaced.
  - **V2:** `41.3 / 48` sectors, `54.2 / 62` pieces displaced (shape-shifted, Skewb-aligned).
  - **V3:** `63.8 / 72` sectors, `75.2 / 86` pieces displaced (shape-shifted, Skewb-aligned).

## Settled vs Guesses & Known Limits

- **Settled:** piece counts (`38` / `62` / `86`), color scheme & handedness, `60°` Skewb alignment, spherical cut geometry (`c = 0.5174`, `r = 0.4308`, `R_s = 0.4322`), `90°` V2 / `60°` V3 radial cuts and shape-shifting wing orbits.
- **Guesses / approximations:** internal core radius (`coreR = 0.46`) and internal stalk/retaining lip geometry are modeled as clean spherical pockets down to the core sphere rather than hidden mechanical torpedo feet; popping and forced illegal intermediate angles are not simulated.
