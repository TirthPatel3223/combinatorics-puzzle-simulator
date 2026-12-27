# Gear Twisty Puzzles — Complete Family Catalog (By Implementation Tier)

Extensive research catalog of the **Gear Cube / Geared Twisty Puzzle** family of combinatorics puzzles, organized by **3D simulator feasibility & implementation tier** for reference when selecting models to build.

---

## Already Implemented in This Simulator

| Puzzle | Designer(s) | Producer(s) | Mechanism & Documentation |
|---|---|---|---|
| **Maltese Gear Cube** | Oskar van Deventer (idea: Bram Cohen) | Meffert's | Geared Mixup + Void Cube: hollow see-through corners, 24 gears spinning 270° and tilting 31°/45° per 90° face turn (`U8` full cycle). See [`docs/maltese-gear-cube.md`](maltese-gear-cube.md) (`src/maltese/`). |
| **David's Gear Cube** | David Tzur & Oskar van Deventer | Meffert's | 2×2×2 face turns (`U, F, L`) + 9:12 spherical bevel-gear turn (`G`) driving all 8 corners 120° and all 6 face centers 90°. See [`docs/davids-gear-cube.md`](davids-gear-cube.md) (`src/david/`). |
| **All 22 Tier 1 Gear Cubes** | Oskar van Deventer, Bram Cohen, David Pitcher | Meffert's, QiYi, LanLan, Calvin's, CubeTwist | **Implemented!** 17 Unified 3×3 Gear Family models (`src/gear3/`), Geared Mixup (`src/geared-mixup/`), Gear Shift (`src/gear-shift/`), Bram & Oskar Gear 2×2 & Plus (`src/bram-gear2/`), and Gear 5×5×5 (`src/gear5/`). See [`docs/tier1-gear-cubes.md`](tier1-gear-cubes.md). |

---

## Tier 1 — 100% Full Functionality, Highest Feasibility & Best ROI (22 Puzzles)

Completely deterministic, well-documented kinematics and clean gear meshing. Can be built with 100% authentic move legality, real-time meshed gear animation, zero-collision `three.js` + `manifold-3d` geometry, authentic scrambling, and solve detection.

### 1A. Unified 3×3×3 Gear Family (17 Puzzles — 1 Shared Engine)

All 17 puzzles share the classic 3-axis cubic gear core pioneered by **Bram Cohen** and **Oskar van Deventer** (12 geared edges with 180°-only turns driving the middle slice 90° and spinning edge cogs 60°, or 8 geared + 4 plain edges on Extreme/Ultimate). Using `manifold-3d` booleans, the same core gear assembly can be cleanly shaped into all 12 curved and polyhedral mods.

#### Core Cubic (5)

| # | Puzzle | Designer(s) | Producer(s) | Mechanism & Allowed Moves | Complexity / Notes |
|---|---|---|---|---|---|
| 1 | **Gear Cube** *(orig. Caution Cube; also Gear Cube XXL)* | Oskar van Deventer (idea: Bram Cohen) | Meffert's, QiYi, LanLan, FanXin, Z-Cube | All **12 edges** are exposed gears. **180° turns only** on all 6 faces (90° turns jam the teeth). A 180° outer turn rotates the parallel middle slice **90°** and spins its 4 edge gears **60°** (`U6` = full cycle). | ~41,472 states. Iconic baseline of the entire family. |
| 2 | **Gear Cube Extreme** *(Anisotropic Gear Cube)* | Oskar van Deventer | Meffert's | **8 geared edges** + **4 standard (non-geared) 3×3 edges** on one equatorial belt. **U/D** turn freely in **90°** steps; the 4 side faces remain **180°-only**. | ~127 trillion states. Mixes standard 3×3 face turns with geared sides. |
| 3 | **Gear Cube Ultimate** | Oskar van Deventer | Meffert's | Identical mechanism to **Gear Cube Extreme** (8 geared + 4 plain edges, 90° on U/D, 180° on sides), plus **stickers on the non-rotating base bodies** of the geared edges. | ~16.3 quadrillion states. Exposes edge-base orientation and adds parity steps. |
| 4 | **Geary Cube** *(Hidden Gear Cube)* | Bram Cohen (3D print: George Miller) | LanLan | Internal 3×3 gear mechanism hidden behind flush cubic exterior tiles; edge caps spin in place while the outer cube stays smooth. | Mechanically equivalent to the standard Gear Cube with a sleek non-cogged exterior. |
| 5 | **Valentine Gear Cube** *(Heart Petal Gear Cube)* | David Pitcher | LanLan | Hidden-gear 3×3 core skinned with interlocking heart-shaped petals that split, rotate, and re-form dynamically on every turn. | Supercube-style skin over the 3×3 gear mechanism. |

#### Curved & Rounded 3×3 Shape-Mods (4)

| # | Puzzle | Designer(s) | Producer(s) | Outer Geometry & Visual Behavior | Complexity / Notes |
|---|---|---|---|---|---|
| 6 | **Gear Ball** *(Meffert's Gear Ball)* | Oskar van Deventer | Meffert's (Christmas 2012) | The Gear Cube mechanism in an 80 mm sphere; every face shows a domed centre, four Π edge-base tiles, four three-tooth cog crowns and four corner crosses (13 tiles/face, 78 total). Black apex balls on the corners and hub balls on the edges. See `gear-ball.md`. | Same move group as Gear Cube, but the Π edge bases carry colour, so all **165,888** states are visually distinct (4× the Gear Cube). |
| 7 | **Gear Barrel / Gear Cylinder** *(Gear Octagonal Prism)* | Oskar van Deventer | Meffert's, QiYi, LanLan | Cylindrical (QiYi Gear Cylinder) or chamfered octagonal-barrel (Meffert's / LanLan) shape-mod of the 3×3 Gear Cube. | Vertical corner edges are rounded/beveled into a smooth column; QiYi features curved outer gear tracks. |
| 8 | **Gear Egg** | Oskar van Deventer / LanLan | LanLan | Asymmetric ovoid (egg-shaped) shape-mod of the 3×3 Gear Cube. | Heavy asymmetric shape-shifting when scrambled; piece curvature identifies layer position. |
| 9 | **Gear Mastermorphix** | Oskar van Deventer | Meffert's, LanLan | The Gear Cube mechanism in a pillowed **4-color tetrahedron**, 82.5 mm high, 16 stickers per face. See `gear-mastermorphix.md`. | Centres and edge bases both show how they stand: **1,327,104** states (8× the Gear Ball). Shape-shifts dramatically into spiky forms. |

#### Polyhedral 3×3 Shape-Mods — LanLan / Oskar Series (8)

Numbers 10, 11, 12, 14, 15 and 16 and the LanLan Gear Tetra Pyramid are built from photos; see `lanlan-gear-shapes.md`.

| # | Puzzle | Faces | Producer(s) | Geometry & Shape-Shifting Behavior |
|---|---|---|---|---|
| 10 | **Gear Octahedron** *(3×3-based)* | 8 (triangles) | LanLan | Regular octahedron mapped onto the 3×3 Gear Cube axes (turns around the 6 vertices); distorts heavily when scrambled. |
| 11 | **Gear Rhombic Dodecahedron** | 12 (rhombi) | LanLan | Convex 12-faced rhombic dodecahedron whose faces align with the 12 edges of the underlying 3×3 Gear Cube. |
| 12 | **Gear Cuboctahedron** *(Truncated Cube / Tetrakaidecahedron)* | 14 (6 squares + 8 triangles) | LanLan | Cube with corners deeply truncated to edge midpoints, exposing triangular corner facets alongside square centers. |
| 13 | **Gear Truncated 4 Corners** | 10 | LanLan | Asymmetric tetrahedral truncation of a 3×3 Gear Cube (4 alternating corners truncated). |
| 14 | **Gear Hexagonal Prism** *(Hexagonal Pillar)* | 8 (2 hexagons + 6 rectangles) | LanLan | 6-sided columnar prism shape-mod on the 3×3 Gear Cube core. |
| 15 | **Gear Hexagonal Dipyramid** | 12 (isosceles triangles) | LanLan | Tapered double-pyramid (spindle/star-like 12-faced polyhedron) that scrambles into jagged spiky shapes. |
| 16 | **Gear Hexadecahedron** | 14 (8 hexagons + 6 squares) | LanLan | Despite the name a truncated octahedron, as the product photos show. |
| 17 | **Gear Icosahedron** | 20 (triangles) | LanLan | 20-faced icosahedral shape-mod wrapping the gear mechanism into a near-spherical multi-faceted body. |

---

### 1B. Standalone Tier 1 Cubic Gear Engines (5 Puzzles)

Each has a clean, well-defined cubic mechanism distinct from the 3×3 Gear Cube.

| # | Puzzle | Designer(s) | Producer(s) | Mechanism & Allowed Moves | Complexity / Notes |
|---|---|---|---|---|---|
| 18 | **Geared Mixup** *(Gear Mixup Cube)* | Oskar van Deventer | Meffert's | Combines **Gear Cube** + **Mixup Cube**. Geared corners drive small **4-tooth gears**, allowing **90° face turns** that rotate the middle slice **45°**, interchanging centers and edges with heavy shape-shifting. | Direct sibling of your existing **Maltese Gear Cube** (`src/maltese/`), with solid corners. |
| 19 | **Gear Shift** *(2×2 Gear Cube / Z 2×2 Gear)* | Oskar van Deventer & Bram Cohen | Meffert's, QiYi, Z-Cube | **8 corner gears** (4 large, 4 small on alternating corners) that **never permute**—they spin in place. A **push-pull core** lets you pull opposite halves apart along an axis to disengage the gear mesh and rotate sections independently. | Shape-shifts out of a cube; solves via gear-ratio parity and *Lights Out* / linear-algebra logic. |
| 20 | **Bram & Oskar Gear 2×2** *(Bram's Cube)* | Bram Cohen & Oskar van Deventer | Calvin's Puzzle | True **2×2×2 Pocket Cube** on 2 axes, combined with an interlocking **7-tooth gear system** on the 3rd axis. | Combines 2×2 permutation with gear-phase orientation. |
| 21 | **Bram & Oskar Gear 2×2 Plus** *(Bram's Cube Plus)* | Bram Cohen & Oskar van Deventer | Calvin's Puzzle | Upgraded version using **6-tooth gears** with **exposed, stickered slider pieces** connecting the gears to the core body. | Adds visible slider-piece permutation and orientation on top of Bram's Cube. |
| 22 | **Gear 5×5×5** *(CubeTwist & Oskar Geared 5×5×5)* | Oskar van Deventer (2010) | CubeTwist | 5-layer cubic gear puzzle where inner wing layers are geared to turn at **half the speed** of outer layers, keeping a cubic silhouette with sprawling multi-layer edge/wing gears. | Iconic mass-produced high-order gear cube; higher piece count, completely deterministic kinematics. |

---

## Tier 2 — 100% Full Functionality Possible, Bespoke Engine per Puzzle (4 Puzzles)

Real, mass-produced puzzles with **native non-cubic turning axes and symmetry groups**. Fully buildable in `three.js` + `manifold-3d`, but each requires its own bespoke symmetry group and custom 3D bevel-gear tooth-clearance fitting (comparable in engineering effort to `src/david/`).

| # | Puzzle | Designer(s) | Producer(s) | Symmetry & Mechanism | Complexity / Notes |
|---|---|---|---|---|---|
| 23 | **Gear Pyraminx / Gear Tetra Pyramid** | Oskar van Deventer / QiYi / LanLan | QiYi, LanLan, Meffert's | **4-axis tetrahedral ($T_d$)** turning (Halpern-Meier / Jing's Pyraminx-like structure on QiYi; direct tetrahedral gear-mesh on LanLan). Turning a tip/face drives interlocking edge gears. | Very clean symmetry; QiYi and LanLan versions differ in cog tooth counts. |
| 24 | **Timur Gear Skewb** *(Gear Skewb)* | Timur Evbatyrov | Calvin's Puzzle | **4-axis deep corner-turning Skewb** integrated with **24 interlocking gears** across centers and corners. Turning a corner spins adjacent center/edge gears simultaneously. | Dramatic shape-shifting; requires careful 3D bevel-gear meshing across 120° turns. |
| 25 | **Gear Corner-Turning Octahedron (GCTO)** | Timur Evbatyrov (2012) | Calvin's Puzzle (2013) | **6-axis vertex-turning octahedron** (axes align with cube face normals) with interlocking gear teeth along the faces/edges. | Heavy shape-shifting; shares core solving principles with a 3×3 plus gear orientation tracking. |
| 26 | **Gear Minx / Gear Megaminx** *(Gear Dodecahedron)* | Oskar van Deventer | Meffert's, LanLan | **12-axis dodecahedral ($A_5$)** gear puzzle. Because gearing more than 12 of the 30 edges locks the puzzle solid, only a **symmetrical subset of edges** carry gears while the rest remain smooth. | Geometrically heaviest (12 faces, 50+ pieces), exists in Gear Minx I & II variants, 100% deterministic. |

---

## Tier 3 — Needs Extra Reference Verification, Custom-Only, or Non-Permutation (5 Entries)

Not recommended as first-priority targets without either reference-photo cut calibration or designing a custom non-standardized mechanism from scratch.

| # | Puzzle / Concept | Status / Why Tier 3 | Mechanism Summary |
|---|---|---|---|
| 27 | **Crazy Gear Cube** *(QiYi)* | **Real & buildable**, needs photo calibration | Offset/tilted-axis (Axis/corner-turning style) gear hybrid with asymmetric shape-shifting cuts; needs reference-photo verification of exact cut-plane angles before modeling. |
| 28 | **Geared 4×4×4** | **Custom / 3D-printed only** | No mainstream mass-produced standard 4×4 gear cube exists; would require designing a custom 4×4 gear train. |
| 29 | **Geared Cuboids** *(Geared 3×3×2 Domino, Geared 2×2×3, Geared 1×3×3 Floppy)* | **Custom / experimental** | Merges cuboid parity restrictions (90°/180° axes) with geared edge tracks; no standardized production versions. |
| 30 | **Geared Corner/Edge-Turners** *(Gear Dino, Gear Redi, Gear Ivy, Gear Helicopter)* | **Custom / conceptual** | Experimental hybrids adding interlocking gears to Dino, Redi, Ivy, or Helicopter axis systems. |
| 31 | **Oskar's Gear Mazes & Kinetic Toys** *(Gear Maze 2×2 / 3×3, Wobbly Planets, Gear Orbit)* | **Non-permutation** | Ball-in-maze and print-in-place planetary gear fidget mechanisms rather than combinatorics twisty puzzles; listed for completeness. |

---

## Quick Engine Architecture Summary

| Engine | Tier | Models Unlocked |
|---|---|---|
| **Unified 3×3 Gear Engine** | Tier 1 | **17 models** (Gear Cube, Extreme, Ultimate, Geary, Valentine, Ball, Barrel/Cylinder, Egg, Mastermorphix, Octahedron, Rhombic Dodecahedron, Cuboctahedron, Truncated 4 Corners, Hexagonal Prism, Hexagonal Dipyramid, Hexadecahedron, Icosahedron) |
| **Geared Mixup Engine** | Tier 1 | **1 model** (Geared Mixup — close sibling of `src/maltese/`) |
| **Push-Pull 2×2 Gear Engine** | Tier 1 | **1 model** (Gear Shift) |
| **2×2 + 1-Axis Gear Engine** | Tier 1 | **2 models** (Bram & Oskar Gear 2×2, Gear 2×2 Plus) |
| **High-Order 5×5 Gear Engine** | Tier 1 | **1 model** (Gear 5×5×5) |
| **Native Polyhedral Engines** | Tier 2 | **4 models** (Gear Pyraminx, Timur Gear Skewb, GCTO, Gear Minx) |
