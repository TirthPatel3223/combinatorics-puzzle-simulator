# Tier 1 Gear Cubes — Engineering & Mechanics Notes

Complete engineering reference for the **22 Tier 1 Gear Cubes** implemented in this simulator (`src/gear3/`, `src/geared-mixup/`, `src/gear-shift/`, `src/bram-gear2/`, `src/gear5/`). Every puzzle uses exact discrete state math, `manifold-3d` CSG geometry verified to **0.00000 solid overlap** across solved, scrambled, and continuous mid-turn states, and real-time meshed Three.js animations.

---

## 1. Unified 3×3×3 Gear Family (`src/gear3/` — 17 Models)

**URL:** `?puzzle=gear-3x3&gear=<id>` (in-place switching via the Puzzle Library or panel selector)

### Exact 20:6 Spherical Bevel-Gear Kinematics
- **Gear Ratio:** `20`-tooth corner bevel rings meshing with `6`-tooth radial edge cogs ($\alpha_e = \arctan(6/20) = 16.70^\circ$, $\alpha_c = 73.30^\circ$).
- **Geared Turn (`R2` = 180° CW):** Outer layer rotates `-180°`, parallel middle slice orbits at exact half speed (`-90°`), and its 4 edge cogs spin `+300°` CCW (`+5 mod 6 = -60°` = 5 corner teeth = 5 edge teeth) about their outward radial axles.
- **Move Order:** $\operatorname{lcm}(2, 4, 6) = \mathbf{12}$ (`R2` and `R2'` are distinct inverses; `R2 L2' = x2`).
- **BFS-Verified State Space (Standard Gear Cube):** Exact **41,472** visual states (`165,888 = 4 × 41,472` distinguishing edge-base flips).
- **Anisotropic Mode (Gear Cube Extreme & Ultimate):** The 4 equatorial `E`-slice edges (`FR, FL, BR, BL`) are smooth non-geared edges; `U` and `D` turn freely in **90°** steps even when `U`/`D` edge cogs are tilted ±60° (verified physically via RedKB's `R2 U D' R2' D R2 U' R2' U R2 U' R2'` and geometrically by exact mid-turn zero-overlap). Ultimate additionally exposes 16 inner edge-base stickers (`~16.3 quadrillion` states).

### All 17 Models Built on `src/gear3/`
- **Core Cubic (5):** Gear Cube, Gear Cube Extreme, Gear Cube Ultimate, Geary Cube (hidden-gear split shells), Valentine Gear Cube (hidden-gear interlocking 4-heart petals).
- **Curved Shape-Mods (4):** Gear Ball (Meffert's 80 mm sphere, 78 photo-fitted tiles; see `gear-ball.md`), Gear Barrel (cylinder with 2 flat caps + 4 curved zones), Gear Egg (monochrome crimson asymmetric ovoid), Gear Mastermorphix (pillowed 4-color tetrahedron, 64 photo-fitted stickers; see `gear-mastermorphix.md`).
- **LanLan shapes (7), rebuilt from photos:** see `lanlan-gear-shapes.md`; they replace the ones of the same name in the next line.
- **Polyhedral Shape-Mods (8):** Gear Octahedron (8 faces), Gear Rhombic Dodecahedron (12), Gear Cuboctahedron (14), Gear Truncated 4 Corners (10), Gear Hexagonal Prism (8), Gear Hexagonal Dipyramid (12), Gear Hexadecahedron (16-face gyroelongated square dipyramid $J_{17}$), Gear Icosahedron (20-face pyritohedral icosahedron).

---

## 2. Geared Mixup (`src/geared-mixup/` — #18)

**URL:** `?puzzle=geared-mixup` · **Designer:** Oskar van Deventer · **Producer:** Meffert's · **Full docs:** [`docs/geared-mixup.md`](geared-mixup.md)

- **Pieces:** 26 exterior pieces = **8 solid geared corners** (outer V-chevron + 3 integral inner diagonal teardrop pins over a recessed spherical octant floor) + **18 four-tooth radial gears** (6 `+` centres + 12 `T`-lobed edges cut from the same 4-tooth gear cone), **78 stickers** (13 per face).
- **Exact 16:4 Kinematics:** Every 90° CW face turn drives the perpendicular middle ring 45° CW (`2` corner-ring teeth) and spins all 8 middle-ring four-tooth gears `+180°` CCW (`+2 mod 4`). Centres and edges freely swap slots; `T`-edges stand ~12 mm proud in centre slots while `+` centres sink deep into edge slots.
- **Move Order:** `8` per face (`U D' = y`, `(R2 U2)3` flips all 8 F/B edges by 180°, `(R4 U R4 U')3` swaps two centres).

---

## 3. Gear Shift (`src/gear-shift/` — #19)

**URL:** `?puzzle=gear-shift` · **Designers:** Oskar van Deventer & Bram Cohen · **Producer:** Meffert's (2011) · **Full docs:** [`docs/gear-shift.md`](gear-shift.md)

- **Pieces:** 8 fixed full-depth corner spherical bevel gears on body diagonals `(±1,±1,±1)/√3` (with flush full-tooth fluorescent stickers & rolling-ball rounded edges) + 3-axis ribbed dark matte sliding core:
  - **4 Large Corners (`UFR, UBL, DFL, DBR`):** `8` teeth ($\alpha_8 = 44.533^\circ$, `45°` per step, phase $p_L = 5/6$ giving 2 symmetric teeth on `F`/`B` and 3 chiral teeth on `U`/`D` and `R`/`L`)
  - **4 Small Corners (`UFL, UBR, DFR, DBL`):** `5` teeth ($\alpha_5 = 25.996^\circ$, `72°` per step, conjugate phase $p_S = 2/3$ with the 5th tooth along Z-parallel edges)
  - Because $8 - 5 = 3$ divides the 3-fold corner symmetry, all 12 adjacent large–small corner pairs satisfy simultaneous exact tooth-to-valley conjugation (5.58° continuous meshing clearance, verified 0.88–0.91 Dice against rectified Meffert's Gear Shift photos).
- **Pull-Apart Mechanics:** Any face move (`U, D, F, B, L, R`) pulls the two 4-corner halves apart along its axis (`±0.26` units), spins that face's 2 large (`+45°`) and 2 small (`-72°`) corners in mesh, and pushes back together. Closed coupled spin `G` spins all 8 gears simultaneously (`U D = F B = R L = G`). Includes animated scrambling and an interactive **Hold Split Open (Closed / X / Y / Z)** toggle.
- **Exact Group Structure (Jaap's Puzzle Page):** Strictly abelian; move order $\operatorname{lcm}(8, 5) = 40$; large-gear sum parity invariant $\sum_{i \in L} \text{ori}_i \equiv 0 \pmod 2 \implies \mathbf{1,280,000}$ reachable states. Classic macros: `U5` (large gears only), `U8` (small gears only), `(F L D')8` (isolates `UFL` via CRT).

---

## 4. Bram & Oskar Gear 2×2 & Plus (`src/bram-gear2/` — #20 & #21)

**URLs:** `?puzzle=brams-gear-2x2` (Original, 2009) · `?puzzle=brams-gear-2x2-plus` (Plus, 2015) · **Designers:** Bram Cohen & Oskar van Deventer · **Producer:** Calvin's Puzzle · **Full docs:** [`docs/bram-gear-2x2.md`](bram-gear-2x2.md)

- **Pieces:** 8 geared 2×2 corners forming a 20-tooth equatorial bevel ring (with flush toothed corner stickers) + 8 flush-cut spherical bevel gears whose asymmetric cube-sliced faces tilt proudly out of the cube as they spin. On **Plus**, 8 exposed curved vertical slider bars ride in the alternating `54°` wide gaps flanking the face centers (Even phase) or corner edges (Odd phase).
- **Exact Differential Bevel-Gear Ratios (multi-photo verified, Dice `0.933–0.942`):**
  - **Original (`20:7`):** 7-tooth gears spaced every `45°` (`±22.5°`) meshing with the 20-tooth corner ring ($\alpha_g = 19.29^\circ$). Each `90°` `U`/`D` turn orbits the 8 gears `45°` (`1/8` turn = `2.5` teeth) and spins each gear `+5/14` turn (`+128.57°` CCW; order of `U` = `56`).
  - **Plus (`20:6` + Sliders):** 6-tooth gears in alternating `54°/36°` pairs (`±27°/±63°` in Even phase, `±18°/±72°` in Odd phase) meshing with the 20-tooth corner ring ($\alpha_g = 16.70^\circ$). Each `90°` `U`/`D` turn orbits gears + sliders `45°` and spins each gear `+5/12` turn (`+150°` CCW; order of `U` = `24`).
  - **Side Flips (`R2, L2, F2, B2`):** 180° flips preserve the horizontal gear track (`order 2`) and invert the 4 affected gears & sliders.
- **Verified Community Algorithms:** `(R2 U2)3` preserves all 8 corners and swaps every gear with its adjacent-face neighbor; `R2 U R2 U R2 U2 R2 U2 R2 U R2 U' R2` preserves all 8 corners while cycling the equatorial gears.

---

## 5. Gear 5×5×5 (`src/gear5/` — #22)

**URL:** `?puzzle=gear-5x5` · **Designer:** Oskar van Deventer (2010) · **Producer:** CubeTwist (`75 mm`, Patent `CN202951232U`)

- **Physical Piece & Carrier Architecture (4-photo D4 verified: `0.9565` consensus Dice, `0.876–0.925` per-photo Dice, `0.00000` solid overlap across all 147 CSG bodies):**
  - `98` base logical pieces (`6` 16-tooth fixed centers `2`, `12` midges `4`, `8` corners `3`, `24` X-centers, `24` T-center carrier rails `5` holding `48` inner `53` bullets, `24` geared 4-flute `T`-wing gears `52`) **plus** `24` arced `wingCarrier` sliders holding `48` outer `53` bullets **plus** `24` spinning 4-petal `+` cross pinions (`51`) mounted on T-carriers `5` — **`146` exterior solids + spherical core** and **`246` stickers** (`41` per face: `9` main squares + `4` X-center squares + `4` `+` crosses + `8` `T`-wings + `16` inner/outer `53` bullet wedges).
- **Solid piece bodies (a deliberate departure from the real mechanism):** the core ball is `r = 0.8`, and every piece except the wing gear and the `+` pinion is a block filling its cell of the 5×5×5 grid from the core up to `0.9` (half-width `1.0`), with its teeth and tiles on top. The real feet, struts and rails are not modelled. The space the wing gears and pinions sweep is cut out of the blocks (`src/gear5/render/pieces.ts`, `SPEC` in `src/gear5/config.ts`).
- **Exact 4:40 Kinematics:** Every `180°` outer turn (`U2, D2, F2, B2, L2, R2`) orbits its adjacent inner wing slice (`u, d, f, b, l, r`) at exact half speed (`90°`), spinning both its 4 wing gears (`52`, leaving `wingCarrier` outer `53` bullets unflipped along the edge track) and its 4 T-center `+` pinions (`51`) `10 / 4 = 2.5` full revolutions (`900° ≡ 180°` wing flip, `+5π·t` on `51`), keeping the 5×5×5 strictly cubic at rest while preserving differential inner-track alignment (`dot` wing-carrier parity invariant).
- **Move Order:** `4` per face (`U2` and `U2'` are distinct inverses; `U4` fixes the outer face and rotates only the inner `u` slice `180°`).

---

## Verification & Favicon Pipeline
- **Unit & Zero-Overlap Geometry Tests:** `tests/gear3/`, `tests/geared-mixup/`, `tests/gear-shift/`, `tests/bram-gear2/`, `tests/gear5/`, and `tests/puzzleTabs.test.ts`.
- **Vector Favicon Generator:** Pure-TypeScript `tools/favicons/gears.gen.ts` (3×3 gear shapes/mods) and face-on raster + OpenCV vectorizer `tools/favicons/render.gen.ts` + `tools/favicons/vectorize.py` (`gear-5x5`, `geared-mixup`, `maltese-gear-cube`, `davids-gear-cube`, `gear-shift`, `brams-gear-2x2`, `brams-gear-2x2-plus`, `curvy-copter`, `tangram-cube`, `cuboids`) trace crisp 64×64 vector SVGs into `public/favicons/`.
