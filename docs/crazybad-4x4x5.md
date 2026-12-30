# CrazyBad 4×4×5 Cuboid (Center-Shifted): research notes

These notes record what the puzzle is, how its center-shifted mechanism and dynamic bandaging work, how its proportions and colour scheme were measured from reference photography, and how the 3D simulator models it.

## Identity

| | |
|---|---|
| Puzzle | Calvin's *CrazyBad 4×4×5 Cuboid (Center-Shifted)* (originally hand-built as the *4×4×5 iCube*) |
| Designer | Dan Fast (*CrazyBadCuber*), derived from Tom van der Zanden's (*TomZ*) 4×4×6 cuboid mechanism |
| Producer | Calvin's Puzzle, 2018 (Black, White, and limited-edition Blue plastic) |
| Size | ~60 × 60 × 75 mm (uniform ~15 mm cubie pitch; some stores list 60 × 60 × 71 mm) |
| Pieces | 72: 56 pieces in the 4×4×4 core (including 4 hidden top-core centres) + 16 pieces in the 5th cap layer |
| Stickers | 112: 16 on `U` (top 4×4), 16 on `D` (bottom 4×4), 20 on each of `R`, `L`, `F`, `B` (four 4×5 sides) |
| Colours | Standard Western scheme with **Orange** on the extended 5th-layer top (`U`), **Red** bottom (`D`), **Green** front (`F`), **White** right (`R`), **Blue** back (`B`), **Yellow** left (`L`) |

## Mechanism: center-shifted 4×4×6 minus one outer layer

The CrazyBad 4×4×5 is a **center-shifted** shape modification of Tom van der Zanden's 4×4×6 cuboid with one of the two outer 4×4 cap layers completely removed (truncated).

### 1. Why it is "center-shifted"

On a standard symmetrical 4×4×5 cuboid (such as the Ayi 4×4×5), the rotation axes of the four 4×5 side faces pass through the geometric centre of the 5-layer height (2.5 layers from top and bottom). Half-turns (`R2`, `F2`, …) therefore swap layer 1 ↔ layer 5 and layer 2 ↔ layer 4, keeping the puzzle a flush 4×4×5 prism.

On the **CrazyBad 4×4×5**:
- The internal 4×4×4 core sits symmetrically around `(0, 0, 0)` in `[-2, +2]^3` (4 layers of thickness 1 along X, Y, Z).
- The 5th layer sits asymmetrically on **top** (`+Y`) in `y ∈ [+2, +3]` (16 cap pieces: 4 cap-corners, 8 cap-edges, 4 cap-centres). There is **no** matching layer at `y ∈ [-3, -2]`.
- Therefore, all four 4×5 side axes pass through **`y = 0`** — between **layer 2** and **layer 3** from the bottom (2 layers below the axis, 3 layers above it).
- Turning a 4×5 face by **180°** (`R2`) maps `y ∈ [-2, +3]` to `y ∈ [-3, +2]`: the 4 top cap pieces swing underneath to protrude 1 full layer out of the bottom plane (`y = -2`), while leaving a 1-layer recessed step on top (`y ∈ [+2, +3]`).
- Turning a 4×5 face (or inner slice `2R`, `2L`, `2F`, `2B`) by **90°** (`R`, `R'`, …) swings those 4 cap pieces 90° to protrude 1 full layer out of the adjacent side face (`±Z` or `±X`), fully shape-shifting the puzzle.

### 2. How dynamic bandaging works

Close-up photography of Dan Fast's original TomZ-core 4×4×5 (PuzzleMad, Jan 2015) and RedKB's / CrazyBadCuber's mass-produced reviews shows the exact TomZ 4×4×6 cap-retention mechanism:

- Each of the 16 cap pieces hooks into a circular track groove on its host piece on the `+Y` face of the 4×4×4 core (radius ~1.73 cubie units from the face centre, with anti-pop pins riding in the groove).
- The 4×4×4 core itself has **9 core cut planes** (`x, y, z ∈ {-1, 0, +1}`). Because no core piece or cap piece ever straddles any core cut plane, **all 12 slices of the 4×4×4 core turn freely by 90°, 180°, or 270° in every state**, carrying along whatever cap pieces are currently mounted on them.
- The outer cap cut (`y = +2`, governing `U` and `2U`) is **dynamically bandaged**:
  - When **all 16 cap pieces** sit on `+Y` (`y ∈ [+2, +3]`), their 16 cap-hosts form a complete 360° circular track, so `U` (`y > +2`) and `2U` (`+1 < y < +2`) turn freely by 90°, 180°, or 270°.
  - Whenever **even 1 cap piece** leaves `+Y` (for example after `R2`, `R`, `2R`, or a 4×4×4 Niklas centre 3-cycle `2R Uw 2L' Uw' 2R' Uw 2L Uw'`), a solid flat core piece without a cap track rotates into the vacated slot and breaks the circular track. Both `U` and `2U` are then physically **bandaged** until all 16 cap pieces are returned to one face.
  - Meanwhile `Uw` (`y > +1`, turning the top core layer together with its attached caps) stays completely free.
  - By exact 4×4×4 core symmetry, if all 16 cap pieces are assembled on any other face (`D`, `R`, `L`, `F`, or `B`), that face's outer cap layer (`Dc`, `Rc`, `Lc`, `Fc`, `Bc`) unlocks automatically.

This matches Jaap Scherphuis's description of the parent TomZ 4×4×6 mechanism: *"When shape-shifted, the centre of the puzzle behaves like a standard 4×4×4 Rubik's Revenge. Parts from the outer layers are mechanically locked and cannot be separated from their adjacent pieces until the puzzle is manipulated back so that a complete outer layer is formed."*

## Proportions and colour scheme (measured from studio photos)

Measurements sampled from TheCubicle studio product photos (`crazybad-4x4x5-cuboid-center-shifted`) and RedKB's close-up review thumbnail:

- **Uniform cubie pitch:** Orthographic triad reconstruction of the studio photo gives overall height-to-width `L_5 / L_4 ≈ 1.28` (within perspective foreshortening of exact `5 / 4 = 1.25`), and unobstructed row/column sticker measurements (`48, 46, 45, 46, 44 px` along a vertical column; `38, 39, 39, 41 px` along row 3) confirm uniform `1 : 1 : 1` cubies (`15.0 mm` pitch).
- **Sticker margin and rounding:** Measured sticker-to-pitch ratio is `45.5 / 61.5 = 0.740` (TheCubicle) and `74 / 101 = 0.733` (RedKB). The model uses:
  - inter-cubie gap: `0.30 mm` (body width `14.70 mm`, half-width `7.35 mm`);
  - edge/corner fillet radius: `0.6 mm`. The real one has about `1.15 mm`; the app's cubes and cuboids are given crisper edges on purpose;
  - sticker width: `11.30 mm` (`75.3%` of pitch, leaving `1.10 mm` of flat black plastic outside every sticker before the rounded edge begins);
  - sticker corner radius: `1.55 mm`, lifted `0.08 mm` with a bevelled vinyl skirt flush into the flat plastic face.
- **Stock colour scheme:** Verified across both TheCubicle studio photos (showing Orange `+Y` top, Green `+Z` front-left, White `+X` front-right, and Blue `-Z` after a 90° yaw) and RedKB's scrambled frame (every single protruding cap piece bears an Orange tip sticker).

## Notation

| Move | Region (doubled cubie coords) | Notes |
|---|---|---|
| `U` | `iy = +5` | Top 5th cap layer alone; **bandaged** unless all 16 caps sit on `+Y`. |
| `2U` | `iy = +3` | 2nd layer from top alone; **bandaged** whenever `U` is bandaged. |
| `Uw` (`u`) | `iy ∈ {+3, +5}` | Top 2 layers (top core layer + attached caps); always free. |
| `3U` / `3Uw` | `iy = +1` / `iy ≥ +1` | Upper-middle core slice / top 3 layers; always free. |
| `2D` / `Dw` | `iy = -1` / `iy ≤ -1` | Lower-middle core slice / bottom 2 layers; always free. |
| `D` | `iy ∈ {-3, -5}` | Bottom core layer + any protruding bottom caps; always free. |
| `R`, `2R`, `Rw`, `2L`, `Lw`, `L` | X slices (`±3, ±1`) | 4×5 left/right slices (axis at `y = 0`); always free, 90°/180°/270°. |
| `F`, `2F`, `Fw`, `2B`, `Bw`, `B` | Z slices (`±3, ±1`) | 4×5 front/back slices (axis at `y = 0`); always free, 90°/180°/270°. |
| `Dc`, `Rc`, `Lc`, `Fc`, `Bc` | `±5` cap layer on that face | Automatically unlocked if all 16 caps gather on `D`, `R`, `L`, `F`, or `B`. |

## Behaviours verified by tests (`tests/crazybad/`)

- 72 pieces (56 core + 16 cap, including 4 hidden top-core centres) and 112 stickers (`16 + 16 + 4 × 20`).
- Exact 24-element chiral octahedral group; every solved-legal move has order 4.
- `R2` moves the 4 top-right cap pieces to `iy = -5` (protruding below the bottom face) and bandages `U` and `2U`, while leaving `Uw`, `3U`, `2D`, `D`, and all side slices free.
- `R` (90° CW) swings the 4 right cap pieces out of the back face (`iz = -5`) and bandages `U`.
- Niklas centre 3-cycle `2R Uw 2L' Uw' 2R' Uw 2L Uw'` removes a single cap-centre from `+Y` and bandages `U`.
- Full-orbit cap-mixing algorithms: 7-move Outer Cap J-Swap `R2 D R2 D2 F2 D R2` (adjacent 2-corner + edge-pair swap), 7-move Inner Wing/Center Swap `2R2 D 2R2 D2 2F2 D 2R2` (adjacent 2-inner-center swap + splits all 4 wing pairs), and 9-move Aa-perm `R B' R F2 R' B R F2 R2` (pure 3-corner cycle) all preserve cuboid shape and keep `U` unlocked.
- Seeded two-phase scrambles (full-orbit algorithmic cap mixing + 4×4×4 shape-shifting) reach non-`D4` corner and inner-center permutations, split 4×4 cap edge pairs, keep all 72 pieces disjoint with valid cap-host pairing at every step, and their exact inverse returns strictly to solved.

## Sources

- TheCubicle, *CrazyBad 4×4×5 Cuboid (Center-Shifted)* product page and studio photography: <https://www.thecubicle.com/products/crazybad-4x4x5-cuboid-center-shifted>
- Dan Fast (*CrazyBadCuber*), *CrazyBad 4×4×5 Cuboid Review | thecubicle.us*: <https://www.youtube.com/watch?v=22XSy7jkYQg>
- Kenneth Brandon (*RedKB*), *This 4×4×5 is CrazyBad*: <https://www.youtube.com/watch?v=c_sgYpdNOX4>
- Kevin Sadler (*PuzzleMad*), close-up photography and review of Dan Fast's 4×4×5 iCube:
  - *He's opinionated, abrasive, very talented…* (Jan 2015): <https://www.puzzlemad.co.uk/2015/01/hes-opinionated-abrasive-very-talented.html>
  - *A unique challenge from Greece* (May 2014, side-by-side comparison of plain 4×4×5 vs offset 4×4×5 iCube): <https://www.puzzlemad.co.uk/2014/05/a-unique-challenge-from-greece.html>
- Jaap Scherphuis, *4×4×6 Cuboid* mechanism notes: <https://www.jaapsch.net/>
