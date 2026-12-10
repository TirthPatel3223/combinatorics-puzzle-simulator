# LanLan Butterflower Cube

Interactive 3D simulator for the **LanLan Butterflower Cube** (2020, also marketed as the **LanLan Butterflower Copter** / *Butterfly in Love with a Flower*, `57 mm`, Western BOY color scheme), registered under `?puzzle=lanlan-butterflower-cube` and listed in the **Curvy / Jumble** category of the puzzle library.

## 1. Research & Mechanical Structure

Reference inspection across product shots and review dissections (Cubezz item `6171`, TheCubicle, MasterCubeStore, Puzzlcrate, PuzzleMad, and TwistyPuzzling / PeteTheGeek196 / QBAndo solves) established that:

- Every cut surface—both the **12 Curvy-Copter-style edge axes** (`UF..DL`) and the **8 shallow corner axes** (`UFR..DBL`)—is a **sphere**, rather than a cone.
- Corner turns snap at exact **`120°` (`2π / 3`)** increments (`UFR`, `UFR'`, `UFR2`) and preserve cube shape.
- Edge turns snap at **`180°`** half-turns (`UF`) as well as Curvy-Copter fractional jumble stops (**`±70.53°` = `arccos(1/3)`** and **`±109.47°`**, notated `UF+` / `UF-` / `UF2+` / `UF2-`).
- Turning `UF+` (CW `-70.53°` looking from outside `UF`) **unlocks `UL` and `FR`** while bandaging `UR`, `FL`, `UFR`, and `UFL`; symmetrically `UF-` (CCW `+70.53°`) **unlocks `UR` and `FL`** while bandaging `UL`, `FR`, `UFR`, and `UFL`.

## 2. Calibrated Spherical Geometry & Piece Inventory

All physical dimensions are defined in [config.ts](../src/butterflower/config.ts) (`[-1, 1]^3` cube with `EDGE_MM = 57`, `MM = 2 / 57`):

| Parameter | Value | Description |
| --- | --- | --- |
| `EDGE_CENTER_DIST` | `1.48500` | Normalized distance of the 12 edge sphere centers along `(±1, ±1, 0)/√2` |
| `EDGE_RADIUS` | `0.97800` | Edge cut sphere radius |
| `CORNER_CENTER_DIST` | `1.77711` | Normalized distance of the 8 corner sphere centers along `(±1, ±1, ±1)/√3` |
| `CORNER_RADIUS` | `1.02668` | Corner cut sphere radius (kissing neighbouring cuts cleanly) |
| `CORE_RADIUS` | `0.48` | Central spherical core radius |
| `gapMm` / `bevelMm` | `0.32 mm` / `0.40 mm` | Inter-piece clearance & internal cut fillet |
| `outerEdgeBevelMm` | `0.85 mm` | Exterior cube edge & corner rounding |
| `stickerInsetMm` / `stickerCornerMm` | `0.68 mm` / `0.70 mm` | Uniform sticker inset & corner radius over piece plateaus |

Under the 24 proper cube rotations (`CUBE_ROTATIONS` in [geometry.ts](../src/butterflower/geometry.ts)), 6 canonical shapes ([pieces.ts](../src/butterflower/pieces.ts)) generate **100 moving pieces** (**84 stickered pieces**, **120 stickers** = 20 per face):

- `inner-edge` (12 pieces, 2 stickers each = 24)
- `half-edge` (24 pieces, 2 stickers each = 48)
- `petal` (24 pieces, 1 sticker each = 24)
- `inner-diamond` (24 pieces, 1 sticker each = 24)
- `internal-4` (8 hidden internal pieces, 0 stickers)
- `corner-hub` (8 unstickered corner tips, 0 stickers)

Every canonical solid is constructed via Manifold CSG in [csg.ts](../src/butterflower/render/csg.ts), verified single-component watertight (`decompose().length === 1`), and tested for `< 0.01 mm³` pairwise intersection volume at rest, mid-turn, and post-jumble states ([meshes.test.ts](../tests/butterflower/meshes.test.ts)).

## 3. Kinematics & Algorithm-Based Scrambling

Exact orientations are interned in `OrientationTable` within `1e-9` tolerance so arbitrary chains of `120°`, `180°`, and `±70.53°` turns never drift numerically ([state.ts](../src/butterflower/state.ts)). Scramble generation runs asynchronously in a Web Worker ([scramble.ts](../src/butterflower/scramble.ts), [scrambler.ts](../src/butterflower/scrambler.ts)) across 4 stages so clicking **Scramble** animates the full solve-to-scrambled transition:

1. **Cubic mixing**: alternating `180°` edge flips and `±120°` corner turns.
2. **Cube-preserving algorithms** conjugated across `CUBE_ROTATIONS` and interleaved with cubic moves:
   - Orbit-crossing jumble combos: `UL- FR- UF FR+ UL+`, `UR+ FL+ UF FL- UR-`
   - Pure 5-cycle of petals: `(UFR UF UFR' UF) X 3`
   - Pure 3-cycle of half-edges: `(UFR UF UFR' UF) X 5`
   - Mixed corner-edge commutators: `UFR UF UFR' UF'`, `(UF UR) X 2`
3. **Shape-shifting jumbling blocks**: `UF- UR UF+`, `UF+ UL UF-`, `UF- UR FL UF+`, `UF+ UL FR UF-`.
4. **Controlled free jumbling**: prefers fractional edge jumble stops while keeping `freeAxes.size >= MIN_FREE_AXES` (`10`) so the cube protrudes asymmetrically while remaining rich with legal continuations.

## 4. Photo & Perspective Verification

- **Orthographic face-on layover** ([layover.py](../tools/butterflower/layover.py)): compares all 20 exported CSG stickers on the `F` face against rectified Puzzlcrate face-on photos (`fit-out/butterflower/layover.png`; `mean sticker Dice=0.891`, `groove Dice=0.838`, `pc_4_yellow` Dice `0.890` median IoU `0.851`, `pc_1_yellow` Dice `0.893` median IoU `0.840`).
- **3D perspective & post-move layover** ([perspective_check.py](../tools/butterflower/perspective_check.py)): projects full 3D CSG body + sticker meshes against solved, `DL -90°` mid-turn, and post-move (`UBR BL`) reference photographs (`fit-out/butterflower/perspective_layover.png`).
