# MFJS MeiLong Polaris Cube

Interactive 3D simulator for the **MoYu / MoFang JiaoShi MeiLong Polaris Cube** (2019), built with watertight CSG geometry (`manifold-3d`), exact 120-element group-closed orientation tracking, multi-stage physical scrambling, and photo-validated surface geometry.

## Physical Puzzle & Piece Taxonomy

- **Dimensions:** `57 × 57 × 57 mm` (stickerless frosted ABS, standard bright Western MoYu palette: `U=White`, `D=Yellow`, `F=Green`, `B=Blue`, `R=Red`, `L=Orange`).
- **Moving pieces (`38` total, `78` colored facelets / `13` per face):**
  - **6 Star Centers** (1 colored face each): 4-pointed concave stars anchored on the central Skewb spider, capable of rotating in 90°/120° steps across the 6 faces during Skewb turns.
  - **8 Corner Caps** (3 colored faces each): Circular-collared corner caps seated on the 4-axis Skewb core (`4` in each tetrahedral parity orbit `T1`/`T2`).
  - **24 Edge Triangles** (2 colored faces each, `3` inside each corner cap): Thin wedge triangles wedged beneath each corner collar. They split geometrically into **two disjoint 12-piece chiral orbits** under pure Skewb moves, requiring corner-cap rotation (`120°`) + Skewb transfer to move triangles across orbits.

## Geometry: solid pieces

Rebuilt on 2026-12-26. The first model was made of 5.5 mm shells and 0.38 mm thick star arms round a large cavity, because a corner could not turn otherwise. The real pieces are thick and coloured inside (cutaway picture of the maker, DailyPuzzles photo `dp_2`). All cuts now go through the whole depth, and every piece reaches down to a ball of radius 0.2 in the middle (`src/polaris/render/csg.ts`).

In cube coordinates `[-1, 1]^3` (1 unit = 28.5 mm):

- **Skewb planes** `(±1, ±1, ±1)·x = 0` end the star centres.
- **Corner cuts** `(-5, 1, 1)·x = 0` and its cyclic images part a corner from its three edge triangles. They are the Skewb planes turned by 60° about `[1, 1, 1]`.
- **Swept cut between a star and a corner.** The sides of a star are straight on the face: `3|u| + |v| = s` and `|u| + 3|v| = s`. When the corner turns, such a line sweeps a hyperboloid about the corner's diagonal; the two sides of an arm notch sweep the same one. Cut along it, star and corner both stay solid and the corner turns freely. Further in, the notch point sweeps the cone of 35.26° that touches the three middle planes, so a corner with its edge triangles is simply a round cone there.
- What stays empty: the seams (0.48 mm), the notches between the rounded tips, and small slivers under the cube's edges between the tips of two stars, which nothing can fill because the edge triangles pass through. The pieces fill 88 % of the cube.

Fitted values (`PATTERN` and `LOOK` in `config.ts`): star side `s = 0.94`, edge triangle side `s = 1.035`, radii 3.4 mm in the star's notches, 0.95 mm at its tips, 1.9 mm at a corner's inner tip, 1.4 mm at an edge triangle's.

**Colour:** every spot of a piece has the colour of that one of its own faces it lies nearest to, down to the ball (`src/render/through.ts`). There is no black plastic and no darkened wall.

## Photo Layover & Collision Verification

`npx vitest run -c tools/polaris/vitest.config.ts render`, then `python tools/polaris/layover.py`. The photos are registered on the grooves of the eight straight corner cuts alone, so star, gaps and tips are an independent check. The outlines were fitted on `dp_0` and compared by eye with `kewbz_0`; `scs_1` was not used.

| Photo | Dice | Star | Edge | Corner | Gaps only | Gaps only, first model |
|---|---|---|---|---|---|---|
| `dp_0` orange | 0.979 | 0.970 | 0.954 | 0.985 | 0.782 | 0.581 |
| `kewbz_0` blue | 0.950 | 0.918 | 0.898 | 0.973 | 0.471 | 0.345 |
| `kewbz_0` red | 0.945 | 0.918 | 0.909 | 0.964 | 0.551 | 0.383 |
| `scs_1` green | 0.940 | 0.936 | 0.872 | 0.959 | 0.423 | 0.292 |

"Gaps only" compares the seams and notches instead of the large flat faces, and is the number that tells models apart: with the star and edge sides moved by 0.06 it falls from about 0.77 to 0.56 on `dp_0`. On the slanted photos the gaps score lower because the camera looks at their walls.

`tests/polaris/csg.test.ts` checks that every piece is one solid body with nothing hollow along rays from the ball to the outside, that its colours go all the way in, and that solids overlap by less than 0.01 mm³ at rest and 0.001 mm³ during corner turns (every 2.5°) and Skewb turns (every 10°).

**Guess:** the inside of the real pieces has clips and grooves of the mechanism; the model leaves them out and is solid.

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
