# Meffert's Geared Mixup (Mixup Gear Cube)

Engineering notes for the `?puzzle=geared-mixup` simulator (`src/geared-mixup/`).

## Identity

| Field | Value |
| --- | --- |
| Name | Geared Mixup (also sold as **Meffert's Mixup Gear Cube** / **Oskar's Geared Mixup**) |
| Designer | Oskar van Deventer (2010 prototype; mass-produced by Uwe Meffert in 2014) |
| Museum | [TwistyPuzzles pkey 2506](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=2506) (60 mm cube, black-body and white-body editions) |
| Pieces | 26 exterior pieces + 1 central core sphere: **8 solid geared corners** + **6 four-tooth `+` centres** + **12 four-tooth `T`-lobed edges** |
| Stickers | **78 stickers** (**13 per face**): 48 on corners (24 outer V-chevrons + 24 inner diagonal teardrop pins), 6 on `+` centres, 24 on `T`-lobed edges |
| Colour scheme | Meffert's Black-Body chirality: White (`U`) opposite Red (`D`), Green (`F`) opposite Blue (`B`), Orange (`R`) opposite Yellow (`L`) |

## Anatomy & 16:4 Bevel-Gear Mechanics

Meffert's Geared Mixup combines Oskar van Deventer's Mixup Cube (45° middle-slice turns that let centres and edges trade places) with conjugate 16:4 bevel gearing between the corners and the 18 radial four-tooth gears:

- **Eight Solid Geared Corners (6 stickers each = 48):** Each corner carries **three outer V-chevron / butterfly-wing stickers** wrapping smoothly around the cube vertex PLUS **three inner diagonal teardrop pin stickers** (sitting on the 45° face diagonals directly inside the four valleys of each `+` centre). Each corner's outer V-chevron cone and three inner teardrop pin cones are molded integrally onto a recessed spherical octant floor (`r ∈ [23.25, 24.30] mm`), so the teardrop pins move rigidly with their corner and act as the conjugate inner gear teeth driving the four-tooth radial gears.
- **Eighteen Four-Tooth Radial Gears (6 `+` centres + 12 `T`-lobed edges):** Both the `+` centre and the `T`-lobed edge are cut from the **exact same 4-tooth radial gear cone** (`r ≥ 24.55 mm`):
  - A `+` centre is sliced flat by the cube face plane `z_slot = 1` (`30 mm`), carrying 1 `+` sticker.
  - A `T`-lobed edge is sliced by the two 45° cube-face roof planes `(±y + z)/√2 = 1` and the ridge crest bevel plane (`y_F = 29.25 mm`), naturally producing the real puzzle's pinched stems and two flared wing paddles along the cube ridge, carrying 2 continuous `T`-edge roof stickers.
- **Exact 16:4 Kinematics (`GEAR_SPIN_PER_QUARTER = 2`):** Each 90° clockwise face turn rotates the face's 4 corners and face centre 90° CW, orbits the perpendicular middle ring (4 centres + 4 edges) **45° CW** (`1/8` turn = 2 of the 16 ring teeth), and spins every one of those 8 four-tooth radial gears **+180° CCW** (`+2` quarter turns about its outward axis).
  - Verified against all six physical solve algorithms published by RedKB (e.g., `(R2 U2)3` flips all 8 F/B edges by 180°, `(R4 U R4 U')3` swaps two centres, `(R2 U2)6` is the identity) and against Jim Storer's `Move1.jpg` (a single 90° turn brings the adjacent `T`-edge up to the centre slot standing ~12 mm proud with its front sticker rotated 180°).
  - Every face move has **order 8** (`U8 = I`). `U4` leaves the corners solved while advancing the equatorial ring by 180°.

## Photo Rectification & Sticker Fitting

Rather than guessing shapes from move logic, the sticker outlines were measured from a multi-photo D4-rectified consensus of real Meffert's Geared Mixup puzzles:

1. **Sources:** Jim Storer's Brandeis archive (`GearedMixupPhoto.jpg`, `Move1.jpg`, `Move2.jpg`), RubikStore studio photo, CubeIn 1946 px close-ups (solved & mid-turn), TwistyPuzzles Museum `pkey=2506`, and CrazyBadCuber's face-on YouTube frame (`e5LBIWEJowA`).
2. **Fitting (`tools/geared-mixup/fit_stickers.py`):** Each face photo was rectified into the canonical `[-30, +30]² mm` square via D4-symmetry homography, calibrated against the physical 60 mm outer cube plastic edges (`ue = 27.79 mm`), and fitted with constrained tangent-fillet / circular-arc sketches (`src/geared-mixup/sketch.ts`, `src/geared-mixup/stickers.ts`):
   - `CENTRE_MM`: 4-fold symmetric 4-tooth `+` gear (`pixel RMS = 0.0191`)
   - `PIN_MM`: diagonal teardrop pin (`pixel RMS = 0.0255`)
   - `CORNER_MM`: mirror-symmetric V-chevron (`pixel RMS = 0.0204`)
   - `T`-edge roof stickers: sliced directly from the 45° roof of the padded `CENTRE_MM` cone (`PADDING_MM = 0.92`, `EDGE_INSET_MM = 0.78`, `EDGE_BEVEL_YF_MM = 29.25`, `edgeStickerRoundMm = 0.22`), verified to remain a single connected polygon (`verts - tris === 2`).
3. **3D Layover Verification:** Orthographic 600×600 renders of the final rounded 3D model overlaid directly onto all four rectified real faces achieve **0.870–0.923 Dice** (`0.770–0.858 IoU`, including **0.923 Dice / 0.858 IoU** against the 1946 px CubeIn close-up), with exact 13-sticker-per-face connectivity and 1-to-1 agreement with Storer's solved and post-move photos.

## Clearances & Zero-Overlap Verification

- **Resting 2D/spherical clearances (`fit_stickers.py`):** every adjacent pair has `>= 1.39 mm` clearance (`edge <-> corner = 1.393 mm`, `centre <-> pin = 1.871 mm`, `edge <-> centre = 3.291 mm`).
- **Continuous mid-turn sweep:** `sweep <-> corner = +1.392 mm`, `sweep <-> pin = +0.181 mm`, `sweep <-> neighbor gear = +2.808 mm`.
- **3D Manifold verification (`tests/geared-mixup/meshes.test.ts`):** all 3 rounded prototypes are single connected watertight solids (`decompose().length === 1`, volume retention > 95%) built with rolling-ball fillets (`src/render/fillet.ts`), and all 27 bodies (core + 26 exterior pieces) have **< 0.01 mm³ (0.000 mm³) pairwise solid overlap** across solved, `U`, `U R`, 4 seeded 20-move scrambles, and continuous mid-turn 16:4 gear meshing sweeps.

## References

- TwistyPuzzles Museum — Geared Mixup (`pkey=2506`): <https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=2506>
- J. Storer — *Geared Mixup* (Brandeis University): <https://www.cs.brandeis.edu/~storer/JimPuzzles/RUBIK/GearedMixup/GearedMixup.pdf>
- Oskar van Deventer — *Geared Mixup* demonstration videos (`h3fhnHhQfgU`, `Qv-e-fI5zjw`)
- RedKB — *How to Solve the Gear Mixup* (`7S44Em4SV4c`, `iBLvxhhP1Xo`, `Fq_S0JXVnww`)
- CrazyBadCuber — *Meffert's Geared Mixup Unboxing & Review* (`e5LBIWEJowA`)
