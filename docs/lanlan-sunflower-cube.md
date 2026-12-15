# LanLan Sunflower Cube

Interactive 3D simulator for the **LanLan Sunflower Cube** (designed by Runchuan Lan, 2020; `?puzzle=lanlan-sunflower-cube`).

## Puzzle Geometry & Piece Inventory

The LanLan Sunflower Cube is a cornerless, 24-axis spherical-cut edge-turning jumbling puzzle built on a triakis-octahedron axis lattice (`a = √2 − 1 ≈ 0.414214`). On each of the 12 cube edges, two symmetric axes sit at `(±a, ±1, ±1)` normalized, cutting spheres centered at distance `D = 1.34100` with radius `R = 0.58700` on a `57 mm` cube (`[-1, 1]^3`, central core radius `0.52`).

Every turn revolves a cap of **5 pieces** (`1 wing`, `1 edge`, `2 leaves`, `1 internal corner-hidden`) around its axis:

| Piece Family | Count | Stickers / Piece | Total Stickers | Behaviour |
| --- | ---: | ---: | ---: | --- |
| `center-core` | 1 | 6 | 6 | Fixed 6-armed central star |
| `wing` (`Flügel`) | 24 | 2 | 48 | Flared axis caps rotated by their own axis |
| `edge` (`Kantenstein`) | 12 | 2 | 24 | Edge teardrops sitting inside each edge-mate pair |
| `leaf` (`Blättchen`) | 24 | 1 | 24 | Corner-adjacent face petals (`1` leaf per corner-edge half) |
| `corner-hidden` | 8 | 0 | 0 | Internal corner blocks carrying no external stickers |
| **Total** | **69** | — | **102 (17 / face)** | `68` moving pieces + `1` fixed core |

Standard Western BOY color scheme: `U` White, `D` Yellow, `F` Green, `B` Blue, `R` Red, `L` Orange.

## Kinematics & Scrambling

For `a = √2 − 1`, the three neighbours of each axis (its edge-mate and two corner-side neighbours) sit equidistantly at `32.650°`, at azimuths `0°` and `±148.6003°` around the axis. From solved, each axis has exact legal stops at:

- **`±62.7994°`** (*Shallow* stop): aligns 1 corner-side neighbour cut cleanly (frees 1 neighbour axis, blocks 2) and immediately shape-shifts.
- **`±148.6003°`** (*Deep* stop): aligns the edge-mate and 1 corner-side neighbour (frees 2 neighbours, blocks 1).
- `180°` is **not** a legal cut stop (it straddles neighbouring spheres).

Because simple random turns bandage quickly or leave `wing` (`Flügel`) caps and `leaf` / `edge` orbits under-mixed, the background Web Worker scrambler (`src/sunflower/scramble.ts`, `src/sunflower/scrambler.ts`) uses four stages:

1. **Kantenstein 3-cycles** (`URF2' FLU2' UFR2' UFL2' UFR2 UFL2 FLU2 URF2` and its reverse) conjugated across all 24 proper octahedral symmetries (`CUBE_ROTATIONS`) while keeping cube shape (`24/24` axes free).
2. **Leaf + internal corner 3-cycles** (`URB2 FRD2' URF2 FRU2' URF2' FRU2 FRD2 URB2'`, etc.) across all 24 orientations in cube shape.
3. **Orbit-crossing commutators** (`UFR2' UFL2' UFR2 UFL2`) to mix `leaf` and `edge` orbits across face colors.
4. **Controlled free jumbling** (preferring un-turned `wing` axes and both `~62.8°` shallow and `~148.6°` deep stops while keeping at least `10/24` axes mobile).

## CSG & 3D Layover Verification

Watertight rounded solids and lifted vinyl stickers (`LOOK.gapMm = 0.34`, `LOOK.bevelMm = 0.42`, `LOOK.outerEdgeBevelMm = 1.05`, `LOOK.stickerInsetMm = 0.72`, `LOOK.stickerCornerMm = 0.62`, `LOOK.stickerLiftMm = 0.08`) are built with `manifold-3d` (`src/sunflower/render/csg.ts`) and verified against reference photography:

```sh
npx vitest run tests/sunflower/engine.test.ts tests/sunflower/meshes.test.ts
npx vitest run -c tools/sunflower/vitest.config.ts export_mesh favicon
python -u -I tools/sunflower/layover.py
python -u -I tools/sunflower/perspective_check.py
```

Orthographic layover results against real face-on photos (`tools/sunflower/layover.py`):

- `17` connected front-face stickers matching `D4` face symmetry.
- `blog_structure.jpg` (`abnormalcube`): `Dice = 0.9006`
- `ziicube_orig_2.jpg` (White face): `Dice = 0.9197` (`center-core = 0.811`, `edge = 0.878`, `leaf = 0.920`, `wing = 0.811`)
- `ziicube_orig_0.jpg` (Yellow face): `Dice = 0.9309`
- **Mean 3-photo CSG layover `Dice = 0.9171`**

Perspective 3D CSG overlays (`tools/sunflower/perspective_check.py`) also confirm solved 3-face corner alignment (`cubezz_1.jpg`) and the `62.8°` single-cap turned state (`ziicube_orig_3.jpg`).
