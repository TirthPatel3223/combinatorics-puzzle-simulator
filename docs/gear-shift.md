# Meffert's Gear Shift

Engineering notes for the `?puzzle=gear-shift` simulator (`src/gear-shift/`).

## Identity

| Field | Value |
| --- | --- |
| Name | Gear Shift (Meffert's Challenge Gear Shift) |
| Designers | Oskar van Deventer (2010 prototype), based on an idea by Bram Cohen |
| Producer | Meffert's (2011 mass-production) |
| Size | 57.2 mm (2.25 inches, Jim Storer) |
| Pieces | 8 full-depth corner spherical bevel gears (**4 large 8-tooth** + **4 small 5-tooth**) + 3-axis ribbed dark matte sliding core |
| Stickers | 24 flush full-tooth stickers (3 per corner, 4 per face, following every gear tooth and valley) |
| Colour scheme | Meffert's 2011 Fluorescent 6-colour scheme: Yellow (`U`) opposite Orange (`D`), Blue (`R`) opposite Green (`L`), Red (`F`) opposite Pink (`B`) |
| Reachable states | **1,280,000** = $(8^4 / 2) \times 5^4$ (abelian group, God's number = 4 moves per Jaap Scherphuis) |

## Exact Spherical Bevel-Gear Phase & Anatomy

All 8 corner gears are full-depth radial cones around the body diagonals `(±1, ±1, ±1)/√3`, sliced directly by the outer bevelled cube faces so that every gear tooth is flush with the cube faces and carries the face sticker:

- **Exact Pitch Cones:** Solving $\sin(\alpha_L) / \sin(\alpha_S) = 8/5$ with $\alpha_L + \alpha_S = \arccos(1/3) = 70.5288^\circ$ gives $\alpha_L = 44.533^\circ$ (8-tooth large) and $\alpha_S = 25.996^\circ$ (5-tooth small).
- **Exact Meffert's Design Phase (`Z`-axis symmetric, `X`/`Y` mirror-symmetric):**
  - Large corners (`UFR, UBL, DFL, DBR`, V4-related): tooth phase $p_L = 5/6$ ($37.5^\circ$ CCW from the X-edge toward `F`). This puts a valley squarely on the `F`/`B` face diagonal (**2 symmetric teeth** on `F`/`B`) and **3 chiral teeth** on `U`/`D` and `R`/`L` ($2 + 3 + 3 = 8$ teeth).
  - Small corners (`UFL, UBR, DFR, DBL`, V4-related): conjugate tooth phase $p_S = 2/3$ ($48.0^\circ$ CCW from the X-edge toward `U`, satisfying $p_L + p_S \equiv 1/2 \pmod 1$ across all 12 edges). This puts **2 symmetric teeth** on `F`/`B` and places the 5th tooth directly on the Z-parallel cube edges (`x = ±1, y = ±1`), shared cleanly between `U`/`D` and `R`/`L`.
- **3-Axis Ribbed Sliding Core:** Dark matte central core ball (`r = 0.73`) with 3 perpendicular ribbed square telescopic rails fitted inside the corner cavity (`bodyInnerRadius = 0.76`; both enlarged from the real mechanism for a solid look), clearing all 8 gears at every angle while bridging the `0.52`-unit split gap when pulled apart along `X`, `Y`, or `Z`.

## Multi-Photo Rectification & 3D Layover Verification

Geometry and sticker margins were fitted directly to rectified real photos of Meffert's 2011 Gear Shift (Jim Storer's `GearShiftPhoto.jpg` `U/F/R` faces, Jaap's `gearshift.jpg` `U` face, and RedKB's dead face-on unboxing frames `yO6YCBKvhzI`):

- **Fitted Profile (`src/gear-shift/config.ts`):**
  - Large (8-tooth): `rootAngle = 30.94°`, `tipAngle = 49.88°`, `tipFrac = 0.133`, `rootFrac = 0.333`, `flankMid = 0.394`.
  - Small (5-tooth): `rootAngle = 13.33°`, `tipAngle = 31.05°`, `tipFrac = 0.096`, `rootFrac = 0.410`, `flankMid = 0.695`.
  - Outer bevel `0.022`, rolling-ball fillets `roundOuter = 0.020`, `roundInner = 0.012`, sticker inset `0.0405`, sticker round `0.0365`.
  - Continuous spherical meshing clearance: **5.58°** across the full tooth cycle.
- **3D Render-over-Photo Layover (600×600 headless orthographic renders of the final rounded Three.js meshes):**
  - **Storer `U`:** Dice = `0.903` (IoU `0.824`)
  - **Jaap `U`:** Dice = `0.883` (IoU `0.790`)
  - **RedKB `U`:** Dice = `0.890` (IoU `0.801`)
  - **Storer `F`:** Dice = `0.893` (IoU `0.806`)
  - **Storer `R`:** Dice = `0.910` (IoU `0.834`)
  - Exact 4 connected sticker components per face, single-component watertight rounded solids (`decompose().length === 1`), and **0.00000 solid overlap** verified across solved, continuous closed `G` spin, X/Y/Z linear pull-apart, split-axis face spins, and scrambled states (`tests/gear-shift/meshes.test.ts`).

## References

- J. Storer — *Gear Shift* (Brandeis University): <https://www.cs.brandeis.edu/~storer/JimPuzzles/RUBIK/GearShift/GearShift.pdf>
- J. Scherphuis — *Gear Shift* (Jaap's Puzzle Page): <https://www.jaapsch.net/puzzles/gearshift.htm>
- RedKB — *Gear Shift Unboxing* (`yO6YCBKvhzI`) & *Fixing the Last Corner of the Gear Shift* (`43_S2N0Sio4`)
