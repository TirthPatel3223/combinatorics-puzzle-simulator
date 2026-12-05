# Bram & Oskar Gear 2×2 & Gear 2×2 Plus

Engineering notes for `?puzzle=brams-gear-2x2` (Original, 2009) and `?puzzle=brams-gear-2x2-plus` (Plus, 2015) (`src/bram-gear2/`).

## Identity

| Field | Original (`brams-gear-2x2`) | Plus (`brams-gear-2x2-plus`) |
| --- | --- | --- |
| Names | Bram & Oskar Gear 2×2 / Bram's Cube | Bram & Oskar Gear 2×2 Plus / Bram's Cube Plus |
| Designers | Bram Cohen (idea) & Oskar van Deventer (design) | Bram Cohen & Oskar van Deventer |
| Producer | Calvin's Puzzle | Calvin's Puzzle |
| Year / Size | 2009 prototype · 60 mm | 2015 · 60 mm |
| Pieces | 8 geared 2×2 corners + 8 flush-cut 7-tooth bevel gears | 8 geared 2×2 corners + 8 flush-cut 6-tooth bevel gears + 8 exposed curved slider bars |
| Stickers | 32 (8 plain U/D squares + 16 toothed corner side stickers + 8 full 7-tooth cog stickers) | 40 (+ 8 curved vertical slider strip stickers) |
| Colour scheme | Calvin's 6-colour Western: White (`U`) opposite Yellow (`D`), Green (`F`) opposite Blue (`B`), Red (`R`) opposite Orange (`L`) | Same |
| Geared axis (`U`/`D`) | 90° quarter turns, order **56** | 90° quarter turns, order **24** |
| Side axes (`R`/`L`/`F`/`B`) | 180° half turns (`R2, L2, F2, B2`), order **2** | 180° half turns (`R2, L2, F2, B2`), order **2** |

## Exact Spherical Bevel-Gear Kinematics & Anatomy

Both variants share an identical **20-tooth equatorial corner bevel ring** (18° tooth pitch, teeth at `9°, 27°, 45°, …` and valleys at `0°, 18°, 36°, …`), sliced directly by the outer bevelled cube `[-1, +1]³` with flush toothed corner stickers extending down onto every corner tooth.

- **Original (`20:7`):**
  - The 8 seven-tooth spherical bevel gears sit evenly spaced every `45°` around `Y` at azimuths `(2k − 1) · 22.5°` (`pitch = arctan(7/20) = 19.29°`).
  - Each gear solid is sliced flush by the outer cube face in its home pose, making its flat 7-tooth cog face asymmetric (longer outer-edge tooth, shorter center-seam teeth).
  - Turning `U` or `D` by `90°` orbits the 8-gear belt `45°` (`1/8` turn = `2.5` corner teeth) and spins every gear `+5/14` of a full turn (`+128.57°` CCW around its outward radial axle), tilting the flat cog faces proudly out of the cube plane.
  - Because `FL` (`−22.5°`) and `FR` (`+22.5°`) are `180°` rotations of the exact same single gear prototype, even slots start at `spin = 0` and odd slots start at `spin = 7 (mod 14)`.

- **Plus (`20:6` + 8 Exposed Curved Sliders):**
  - The 8 six-tooth spherical bevel gears (`pitch = arctan(6/20) = 16.70°`) sit in **alternating `54° / 36°` pairs** around `Y`:
    - **Even belt phase (`beltPhase = 0`, solved):** gears at `±27°, ±63°, ±117°, ±153°`; the 8 curved vertical slider bars sit in pairs flanking the four face centers (`0°, 90°, 180°, 270°` at `±1.9°..±9.8°`).
    - **Odd belt phase (`beltPhase = 1`, after an odd number of `90°` `U`/`D` turns):** the belt orbits rigidly `45°` so gears sit at `±18°, ±72°, ±108°, ±162°` (directly under corner valleys, with teeth pointing vertically `12:00` / `6:00` into the top and bottom corner valleys) and the 8 curved sliders flank the four vertical corner edges (`45°, 135°, 225°, 315°`).
  - Turning `U` or `D` by `90°` orbits gears + sliders `45°` (`2.5` corner teeth) and spins every 6-tooth gear `+5/12` of a full turn (`+150°` CCW; `lcm(4, 8, 12) = 24`).
  - Every slider bar is sculpted as a spherical wedge subtracted by the neighboring 6-tooth gear's circular clearance cone, producing the exact concave crescent edge with `0.00000` solid overlap across all states.

## Multi-Photo Rectification & 3D Layover Verification

Parameters were fitted directly against rectified outer-plastic face squares from independent Calvin's Puzzle studio photos (SpeedCubeShop 6-color, 4-color, Blue/White, and TheCubicle die-cut sticker sheets) and verified with 600×600 headless orthographic 3D-mesh-over-photo layovers plus perspective post-move comparisons (`After U + mid-B` on Original, `After D + mid-B` on Plus):

- **Original (`20:7`, 5 independent studio photos; pairwise real-photo Dice `0.929`):**
  - Fitted continuous bevel-mesh clearance: **2.34°**; `6` connected sticker components per face.
  - 3D Ortho vs Consensus: **Dice = `0.9534`** (IoU `0.9109`).
  - Individual photos: Blue **`0.953`**, Red **`0.940`**, 4-color Green/Red **`0.933`**, 4-color Blue/Yellow **`0.927`**, White **`0.911`** (**mean Dice = `0.933`**).
- **Plus (`20:6` + sliders, 3 independent studio photos; pairwise real-photo Dice `0.941`):**
  - Fitted continuous bevel-mesh clearance: **2.11°**; `8` connected sticker components per face.
  - 3D Ortho vs Consensus: **Dice = `0.9578`** (IoU `0.9190`).
  - Individual photos: Orange **`0.955`**, Blue **`0.938`**, 4-color Blue/Yellow **`0.934`** (**mean Dice = `0.942`**).
- Single-component watertight rolling-ball filleted solids (`components === 1`, `> 95%` volume retention), single-polygon sticker connectivity, and **0.00000 solid overlap** verified across solved, continuous `U`, after `U`, continuous `R2`, after `U R2`, and scrambled states (`tests/bram-gear2/meshes.test.ts`).

## References

- O. van Deventer — *Bram's Cube* (2009 prototype demo): <https://www.youtube.com/watch?v=x9eQtaSn2p4>
- T. Fisher — *Unboxing: 2×2×2 Gear Cube & Gear Cube Plus puzzles by Oskar & Bram*: <https://www.youtube.com/watch?v=j16hV9vnDn8>
- Calvin's Puzzle / SpeedCubeShop & TheCubicle studio reference photography & 4-color die-cut sticker sheets
