# Galaxy Puzzle Hexastar Prism

Interactive 3D model in `src/hexastar/` (tab `?puzzle=galaxy-hexastar-prism`). Both the geometry and the
dynamic cut-alignment engine match the real puzzle's face-turning hexagonal dipyramid mechanism and stored cuts.

## 1. What the puzzle is (confirmed)

| Fact | Source |
|---|---|
| Galaxy Puzzle **Hexastar Prism**, inventor Wei-Chen Guo, 2025, 78 USD | [Twisty Puzzles museum 13400](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=13400) |
| Mechanism: "Jumbling only axis system (face turning hexagonal dipyramid)", 130 × 130 × 150 mm, ~650 g (side length s = 75 mm -> across flats = height = √3·s = 130 mm, corner-to-corner = 2s = 150 mm) | museum page, [CubeIn](https://cubein.cn/products/galaxy-puzzle-hexastar-prism-cube) |
| Hexagonal prism shape mod of the GuoCube Hexagram Dodecahedron; "horribly jumbling only ... stored cuts"; piece families: short and long diamonds (scrambled by slice turns), two kinds of trapezoids, stored trapezoids; "when scrambled, it resembles a crystal" | Skallos in the [forum thread](https://twistypuzzles.com/forum/viewtopic.php?t=40686) |
| Rails mechanism, void core, noisy, can derail on a half turn | forum, reviews, [unboxing](https://www.youtube.com/watch?v=OemSUtNcOws) |
| Turns chain across axes, some axes block after a turn, "up up down down" gives prism-preserving 3-cycles | [Anacky's review](https://www.youtube.com/watch?v=DM0VikXibp4) |
| **Assembly guide**: splits along a tilted cut into a big half and a small half, each a hollow spherical bowl on a circular rail ("orbit") | manufacturer's PDF "How to assemble the Hexastar cube" (3 pages) |

## 2. Exact geometry (verified against photos)

Units: circumradius = side = 1 (75 mm), apothem = √3/2 (65 mm, 130 mm across flats).

| Part | Exact value | Why |
|---|---|---|
| Prism height | **√3 ≈ 1.732** (130 mm) | Equals 2 × apothem so all 8 outer faces (top, bottom, 6 sides) are tangent to the same inscribed sphere (radius √3/2) and match 130 × 130 × 150 mm |
| 12 primary planes `B1`..`B12` | Azimuths 30°, 90°, …, 330°, tilt **±atan(1/2) ≈ ±26.565°**, offset `CUT_B = 0.07` | Face-turning hexagonal dipyramid where every axis makes the exact same angle `arccos(3/5) = 53.13°` with all three of its neighbours (`B1·B2 = B1·B6 = B1·B7 = 3/5`), and every side face carries a regular 60° hexagram congruent to the end faces |
| 6 parallel middle slices `M1`..`M6` | `-0.07 < n_k · x < +0.07` | Bracketed by the 6 antipodal pairs `(B1, B10)`, `(B2, B11)`, `(B3, B12)`, `(B4, B7)`, `(B5, B8)`, `(B6, B9)` |
| 12 tilted stored-cut planes | Azimuths 30°, 90°, …, 330°, tilt **±atan(2) ≈ ±63.435°**, offset `0.07` | Exact 1-step images of `B1..B12` under a `±104.48°` turn; cut only the 5 inner 1-sticker pieces on each side face (horizontal seams at `z = ±0.3548` and `z = ±0.5113`), leaving all **12 corner pieces completely solid and uncut** |
| Horizontal `U`/`E`/`D` cuts | **None** | The 12 solid corners span continuously to the equator, so top and bottom faces do not rotate in the solved prism state |

Result: **194 surface pieces, 236 stickers**: **43** on top, **43** on bottom, **25** on each of the 6 side faces.

### Layover against the photos (`tools/hexastar/layover.py`, `layover_top.py`)

| Face | Dice |
|---|---|
| side, green / red / purple (3 independent faces of `cubein-3.jpg`) | **0.937** / 0.886 / 0.883 |
| top (white) | **0.908** |

## 3. Moves and dynamic cut-alignment stops

Every turn rotates either a tilted half `B1..B12` (`n · x > +0.07`) or a middle star-band slice `M1..M6`
(`-0.07 < n · x < +0.07`) about its dipyramid axis. A turn is refused while any piece's outer shell (outside
`CORE_RADIUS = 0.75`) straddles its cut plane(s).

* **Fundamental dipyramid angle**: `α = arccos(-1/4) ≈ 104.4775°`. Every canonical alignment stop from solved
  is an exact integer multiple of `α` mod 360°:
  * **±46.57°** (`360° - 3α`): aligns the tilted stored cuts on middle slices `M1..M6` (unlocks 4/12 halves, 2/6 slices).
  * **±104.48°** (`α`): primary dipyramid turn — aligns 6 other planes at once (unlocks **8/12 halves / 4/6 slices** on `B`, **10/12 halves / 5/6 slices** on `M`) and lands 4 outer faces completely flush onto 4 other outer faces (matching the turned museum photos).
  * **±151.05°** (`360° - 2α`): wide stop (unlocks 4/12 halves on `B`, 6/12 on `M`).
* **Dynamic stop discovery (`HexState.stops`)**: in any state (solved or arbitrarily jumbled), the engine
  collects all world-space cut normals carried by the moving pieces, solves for every exact rotation angle that
  lands a moving cut onto any of the 12 fixed `B` planes, and filters for angles where at least one other cut
  axis newly unlocks. This automatically finds every intermediate alignment stop (`46.57°`, `57.91°`, `104.48°`,
  `151.05°`, etc.) so turns chain continuously around all cut combinations.
* **Prism-preserving 3-cycles**: slice commutators such as `M1' M5 M1 M5'` and `M1' M6 M1 M6'` preserve the
  prism shape while executing two 3-cycles (6 pieces moved; order 3).
* **Scramble**: a seeded 3-phase algorithmic scramble (`src/hexastar/scramble.ts`):
  1. *Prism-preserving algorithms* (`12/12` free halves, exact prism shape) conjugated over all 24 $D_{6h}$ symmetries — 3-cycles for diamonds (`M1 M2' M1' M2`), ES edges (`M1 M3' M1' M3`), SS edges (`M1 M6 M1' M6' M1 M6' M1' M6`), Type-A/B trapezoids (`B1 M4' B1' B4' B1 M4 B1' B4`, `M1 B6' M1' B9 M1 B6 M1' B9'`, `B1 M6+151 B1' B9 B1 M6-151 B1' B9'`), and stored-cut size-5 clump extractors (`B1 B4' B1' M4' B1 B4 B1' M4`) that pull stored trapezoids straight out of the side-face clumps.
  2. *Cross-family orbit-swapping algorithms* (`12/12` free halves) — swaps diamonds with SS edges (`M1 M2 M1' M2'`, `M1 M2 M3' M1' M2' M3`), extracts remaining stored trapezoids (`B1 B6' B1' M4 B1 B6 B1' M4'`), and mixes all 9 inner piece families (`B1 M4' B1' M2 B1 M4 B1' M2'`).
  3. *Core-frame shattering & crystal jumbling* — plays a verified B-half frame-shattering maneuver in a legal $D_{6h}$ orientation to separate the 44 core-frame pieces (12 corners, 8 face centers, 24 tiny triangles, including parting side triangles from side centers), followed by controlled dynamic-stop jumbling turns keeping at least 4 halves free. Every move lands on a real cut alignment and the full sequence is 100% undoable.

## 4. Notation

* Axes: `B1`–`B12` (tilted halves), `M1`–`M6` (middle slices).
* Bare / prime (`B1`, `M5'`): primary ±104.48° turn.
* `+` / `-` (`B1+`, `M1-`): next dynamic cut-alignment stop clockwise / anticlockwise.
* `+<deg>` / `-<deg>` (`M1+47`, `B1-151`, `B1+58`): stop matching that degree angle.
* `.1` / `.2` / `.3` (+ optional `'`): canonical stops `46.57°`, `104.48°`, `151.05°`.
