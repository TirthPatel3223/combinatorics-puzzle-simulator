# MFJS MeiLong Polaris Cube

Interactive 3D simulator for the **MoYu / MoFang JiaoShi MeiLong Polaris Cube** (2019), built with watertight CSG geometry (`manifold-3d`), exact 120-element group-closed orientation tracking, multi-stage physical scrambling, and photo-validated surface geometry.

## Physical Puzzle & Piece Taxonomy

- **Dimensions:** `57 × 57 × 57 mm` (stickerless frosted ABS, standard bright Western MoYu palette: `U=White`, `D=Yellow`, `F=Green`, `B=Blue`, `R=Red`, `L=Orange`).
- **Moving pieces (`38` total, `78` colored facelets / `13` per face):**
  - **6 Star Centers** (1 colored face each): 4-pointed concave stars anchored on the central Skewb spider, capable of rotating in 90°/120° steps across the 6 faces during Skewb turns.
  - **8 Corner Caps** (3 colored faces each): Circular-collared corner caps seated on the 4-axis Skewb core (`4` in each tetrahedral parity orbit `T1`/`T2`).
  - **24 Edge Triangles** (2 colored faces each, `3` inside each corner cap): Thin wedge triangles wedged beneath each corner collar. They split geometrically into **two disjoint 12-piece chiral orbits** under pure Skewb moves, requiring corner-cap rotation (`120°`) + Skewb transfer to move triangles across orbits.

## Geometry & Cut Planes

In normalized cube coordinates `[-1, 1]^3` (`1` unit = `28.5 mm`):

- **Star Center Profile:** Bound on each face by `3|u| + |v| = 0.968` and `|u| + 3|v| = 0.968` with concave valley fillets (`R = 3.4 mm`) and rounded arm tips (`R = 1.35 mm`).
- **Corner-to-Edge Cut Planes:** Around `UFR (+1, +1, +1)`, the three cuts bisecting the corner cap from its 3 neighboring edge triangles are `(-5, 1, 1)·x = 0`, `(1, -5, 1)·x = 0`, and `(1, 1, -5)·x = 0`. These planes are the exact `±60°` rotations of the Skewb half-turn planes `(-1, -1, 1)·x = 0`, `(1, -1, -1)·x = 0`, and `(-1, 1, -1)·x = 0` about `[1, 1, 1] / √3`.

## Photo Layover & Collision Verification

- **4-Photo Orthographic Layover (`tools/polaris/layover.py`):**
  - `dp_0` (Orange): Surface Dice **0.944** (Center `0.951`, Edge `0.889`, Corner `0.973`)
  - `scs_1` (Green): Surface Dice **0.940** (Center `0.942`, Edge `0.892`, Corner `0.967`)
  - `kewbz_0` (Blue): Surface Dice **0.939** (Center `0.931`, Edge `0.890`, Corner `0.967`)
  - `kewbz_0` (Red): Surface Dice **0.952** (Center `0.950`, Edge `0.909`, Corner `0.972`)
- **Solid Collision Sweeps (`tests/polaris/csg.test.ts`):**
  - Max 60° corner-cap mid-turn solid overlap: `0.0001 mm³` (at 20°)
  - Max 120° Skewb mid-turn solid overlap: `0.0000 mm³`
  - All 3 piece prototypes (`Center`, `Corner`, `Edge`) are single-component watertight manifolds (`components === 1`).

## Moves, Dual-Axis Locking, & Notation

- **Corner Cap Twists (lowercase):** `ufr`, `ufl`, `ubr`, `ubl`, `dfr`, `dfl`, `dbr`, `dbl`
  - Rotates the 4 pieces inside that corner cap (1 corner + 3 edge triangles).
  - Unconstrained at all times; snaps in multiples of `60°`: `ufr` (`+60°`), `ufr'` (`-60°`), `ufr2` (`+120°`), `ufr2'` (`-120°`), `ufr3` (`180°`).
- **Skewb Half Turns (uppercase):** `UFR`, `UFL`, `UBR`, `UBL`, `DFR`, `DFL`, `DBR`, `DBL`
  - Rotates 19 pieces (3 centers + 4 corners + 12 edge triangles) by `±120°` (`UFR` / `UFR'`).
  - **Lock Condition:** At cube shape (`0° mod 120°`), the inner tips of all 6 equatorial corners' edge triangles straddle the Skewb cut plane (`|n·c| = 1`), physically blocking every Skewb turn. Twisting all 6 equatorial corners on that belt by `60° mod 120°` aligns their edge seams flush onto the Skewb plane, unlocking the `120°` Skewb cut.
- **Repetitions & Commutators:** Supports `(seq)n`, `(seq)'`, and `[A, B]` (`= A B A' B'`).

## Scrambling Algorithm (`src/polaris/scramble.ts`)

Because pure random moves quickly re-lock Skewb cuts (preventing star-center and orbit mixing), the scrambler uses a 3-stage physical procedure:

1. **Stage 1 — Unlock (`8` moves):** Apply a random odd multiple of `60°` (`+60°`, `-60°`, or `180°`) to all 8 corners so every corner sits at `60° mod 120°` and all 8 Skewb turns are unlocked.
2. **Stage 2 — Skewb + Edge Orbit Mixing (`28` Skewb turns + interleaved `±120°` corner twists):** Perform random `±120°` Skewb turns (avoiding consecutive turns on the same body diagonal), interleaved every 1–2 turns with `±120°` corner twists (`ufr2` / `ufr2'`). Because `60° ± 120° ≡ 60° (mod 120°)`, all Skewb axes remain unlocked while edge triangles swap between corner seats and cross between opposite chiral orbits.
3. **Stage 3 — Final Shape-Shift:** Apply random `60°`-multiple twists to the 8 corners at random, with at least six of the eight corners left out of line.

## Reference Solving Algorithms (Included in UI Presets)

- **Unlock all 8 corners:** `ufr ufl ubr ubl dfr dfl dbr dbl`
- **Skewb Sledgehammer (from skewed state):** `UFR' UFL UFR UFL'`
- **Triple Sledgehammer (4-center swap, leaves corners solved):** `(ufr ufl ubr ubl dfr dfl dbr dbl) (UFR' UFL UFR UFL')3 (ufr' ufl' ubr' ubl' dfr' dfl' dbr' dbl')`
- **Pure Edge 5-Cycle (moves 5 edge triangles, preserves all 6 centers & 8 corners):** `(ufr ufl ubr ubl dfr dfl dbr dbl) (UFR ufl2 UFR' ufl2')3 (ufr' ufl' ubr' ubl' dfr' dfl' dbr' dbl')`
