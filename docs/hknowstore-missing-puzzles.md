# HKNowStore puzzles that are not in the app

[HKNowStore](https://www.hknowstore.com) lists **3,746 products**. That counts every colour, box and accessory, so the number of different puzzles is far smaller.
**153 puzzles in 30 chunks** are worth adding: 93 with a new mechanism (chunks 1 to 20) and 60 that put a known mechanism in a new shape.
Collected on 2026-12-27 and compared with the 875 library entries on `main` (38f6198).

**How to use it:** give one chunk to one agent. Its puzzles share a mechanism, so the agent researches it once. An agent should first look at photos of every puzzle in its chunk,
drop any that turns out to have the same pieces and turns as a puzzle in the app, and then start from the code named under "Start from".

**How sure this is:** the store's robots.txt shuts out Claude, so its pages were not opened. Everything here comes from web search results for the store: titles, links and extracts of descriptions.
- The product count is from the search copy of the "All Puzzles" page and may be out of date.
- The list is not certain to be complete. Categories were searched by brand, type, maker and stock code, but not paged through.
- "Same as in the app" was judged from names and descriptions, not from photos.
- A star (\*) means that no product page turned up; the link goes to the store's category. An empty cell means the search results did not say.
- Many of these are sold out. That does not matter for the app, but it can make photos scarce.

| Chunk | New mechanisms | Puzzles |
|---|---|---|
| 1 | Crossing circles, first half | 6 |
| 2 | Crossing circles, second half | 7 |
| 3 | Bermuda Megaminxes | 8 |
| 4 | Fenz's Bermuda shapes | 2 |
| 5 | Large Square-1 relatives | 7 |
| 6 | Duo cubes | 5 |
| 7 | Super Fishers | 4 |
| 8 | Oskar's Sloppy Cube | 1 |
| 9 | Drum octahedra | 3 |
| 10 | Rhombic Tuttminxes and their relatives | 7 |
| 11 | Big Stingray group | 6 |
| 12 | Balls with a cube's axes | 5 |
| 13 | Megaminx balls that do not fit | 2 |
| 14 | Constrained and one-way 3×3s | 8 |
| 15 | Bandaged 4×4 to 6×6 | 10 |
| 16 | Bandaged Gear Orbits | 2 |
| 17 | Camouflage and stealth cuboids | 7 |
| 18 | OS Cube | 1 |
| 19 | Masterball | 1 |
| 20 | Hungarian Rings | 1 |

| Chunk | New shapes | Puzzles |
|---|---|---|
| 21 | Ghosts and an octahedron on 3×3 and 4×4 cores | 8 |
| 22 | Ghosts and mirrors on other cores | 7 |
| 23 | Skewb and Megaminx in other solids | 5 |
| 24 | Large Axis and Fisher cubes | 5 |
| 25 | 3×5×7 mods | 4 |
| 26 | Mirror cubes with a twist | 8 |
| 27 | AJ's prisms and pyramids | 8 |
| 28 | Calvin's houses | 5 |
| 29 | Tony Fisher's overlapping family | 4 |
| 30 | 2×2 cores in new bodies | 6 |

## Part 1: new mechanisms

These have axes, cuts, blocks or stops that no puzzle in the app has. Some have a smaller or simpler relative there. Build these first.

### Chunk 1: Crossing circles, first half (6)

**Turns:** Flat puzzles: two or more circles that share pieces. A turn is blocked while a piece lies across a rim.

**Start from:** `src/rounds` (Geraniums, Hex Shaper, Eliac), docs/rounds.md. Only new cut patterns are needed.

| Puzzle | Code | What is known |
|---|---|---|
| [Arecibo](https://www.hknowstore.com/locale/en-US/product/Arecibo-Puzzle-2-circle-3D-printing-Mod-NS-CB5344) | CB5344 | 2 circles, stops every 120°, 69 pieces in the RingTwist simulator |
| [Arecibo Plus](https://www.hknowstore.com/locale/en-US/product/Arecibo-Plus-Puzzle-3-circle-3D-printing-Mod-NS-CB5345) | CB5345 | 3 circles |
| [Rainbow Arecibo](https://www.hknowstore.com/locale/en-US/product/Rainbow-Arecibo-Puzzle-6-circle-3D-printing-Mod-NS-CB5346) | CB5346 | 6 circles |
| [Rainbow Arecibo Plus](https://www.hknowstore.com/locale/en-US/product/Rainbow-Arecibo-Plus-Puzzle-6-circle-3D-printing-Mod-NS-CB5347) | CB5347 | 6 circles, probably with more cuts |
| [Pyramium](https://www.hknowstore.com/locale/en-US/product/Pyramium-Puzzle-6-circle-3D-printing-Mod-NS-CB5172) | CB5172 | 6 circles |
| [VeryPuzzle Algol](https://www.hknowstore.com/locale/en-US/product/VeryPuzzle-Algol-Intersecting-Circles-Puzzle-limited-edition-NS-CB5196) | CB5196 | crossing circles, limited edition |

### Chunk 2: Crossing circles, second half (7)

**Turns:** As chunk 1.

**Start from:** As chunk 1.

| Puzzle | Code | What is known |
|---|---|---|
| [Pocket Tritium](https://www.hknowstore.com/locale/en-US/product/Pocket-Tritium-Puzzle-3-circle-3D-printing-Mod-NS-CB5068) | CB5068 | 3 circles |
| [Pocket Quatrium](https://www.hknowstore.com/locale/en-US/product/Pocket-Quatrium-Puzzle-2-circle-3D-printing-Mod-NS-CB5066) | CB5066 | 2 circles, stops every 90°, 35 pieces in RingTwist |
| [Bauhinium](https://www.hknowstore.com/locale/en-US/product/Bauhinium-Puzzle-2-circle-3D-printing-Mod-NS-CB5173) | CB5173 | 2 circles, stops at 72° and 180°, 28 pieces in RingTwist |
| [Bauhinium Plus](https://www.hknowstore.com/product/Bauhinium-Plus-Puzzle-3-circle-3D-printing-Mod-NS-CB5174) | CB5174 | 3 circles |
| [Curvystar (Mimosa)](https://www.hknowstore.com/locale/en-US/product/Curvystar-Mimosa-Puzzle-2-circle-3D-printing-Mod-NS-CB5575) | CB5575 | 2 circles |
| [9P-ring](https://www.hknowstore.com/locale/en-US/product/9P-ring-Puzzle-9-circle-3D-printing-Mod-NS-CB5310) | CB5310 | 9 circles |
| [Oskar Screw-Enigma](https://www.hknowstore.com/locale/en-US/product/Oskar-Screw-Enigma-Puzzle-3D-printing-Mod-NS-CB5600) | CB5600 | 2 circles as in Engel's Enigma, but a circle climbs 1 mm for every 60°, so height is part of the state |

### Chunk 3: Bermuda Megaminxes (8)

**Turns:** The Megaminx version of the Bermuda Cubes: large triangle, rhombus and trapezoid middles, so some faces turn by smaller steps. The eight planets differ in which faces have which middle.

**Start from:** The Bermuda Cubes in `src/assorted` (docs/assorted.md) for the idea, `src/dodeca` for the twelve axes. One spec with a table of faces should give all eight.

| Puzzle | Code | What is known |
|---|---|---|
| [Venus](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=nowstore&itemid=b6bc2b83-26bb-4ef5-854b-0930cb043b5c) |  | own product page |
| [Uranus](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=nowstore&itemid=47479a84-91e7-4f03-a9dc-c7cbda5daf0f) |  | own product page |
| [Mercury](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=nowstore&itemid=b6bc2b83-26bb-4ef5-854b-0930cb043b5c) |  | sold in the same set of eight; no page of its own turned up |
| [Earth](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=nowstore&itemid=b6bc2b83-26bb-4ef5-854b-0930cb043b5c) |  | sold in the same set of eight; no page of its own turned up |
| [Mars](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=nowstore&itemid=b6bc2b83-26bb-4ef5-854b-0930cb043b5c) |  | sold in the same set of eight; no page of its own turned up |
| [Jupiter](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=nowstore&itemid=b6bc2b83-26bb-4ef5-854b-0930cb043b5c) |  | sold in the same set of eight; no page of its own turned up |
| [Saturn](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=nowstore&itemid=b6bc2b83-26bb-4ef5-854b-0930cb043b5c) |  | sold in the same set of eight; no page of its own turned up |
| [Neptune](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=nowstore&itemid=b6bc2b83-26bb-4ef5-854b-0930cb043b5c) |  | sold in the same set of eight; no page of its own turned up |

### Chunk 4: Fenz's Bermuda shapes (2)

**Turns:** The Bermuda idea on a tetrahedron and on a flower-shaped body. Hand-made and rare, so photos will be few.

**Start from:** Do this after chunk 3. `src/tetra` for the Pyraminx.

| Puzzle | Code | What is known |
|---|---|---|
| [Fenz Bermuda Pyraminx](https://www.hknowstore.com/locale/en-US/category/Others)\* | CB4221 | sold in planet versions as well; look at photos first |
| [Fenz Bermuda Flower](https://www.hknowstore.com/locale/en-US/category/Others)\* | CB4223 | as above |

### Chunk 5: Large Square-1 relatives (7)

**Turns:** Layers of wedges with a slice through them, but with other wedge angles or more layers than anything in the app.

**Start from:** `src/shapemods/squares.ts` and `mixing.ts`, docs/squares.md. The app has the 3-layer Square-5 and the 2×2 Time Machine to start from.

| Puzzle | Code | What is known |
|---|---|---|
| [Square-8, 3 layers (Ge)](https://www.hknowstore.com/locale/en-US/product/3-Layers-Square-8-Cube-Black-Body-Ge-mod-NS-CB5853) | CB5853 | finer wedges than Square-5 |
| [Square-5, 5 layers (Ge)](https://www.hknowstore.com/locale/en-US/product/5-Layers-Square-5-Cube-Black-Body-Ge-mod-NS-CB5779) | CB5779 | the app's Square-5 with two more layers |
| [Square-5 Plus (Ge)](https://www.hknowstore.com/locale/en-US/category/Hand%20Mod%20Puzzle)\* |  | name seen in the store's list; look at photos |
| [Ghost Square-5 Plus (Ge)](https://www.hknowstore.com/locale/en-US/category/Hand%20Mod%20Puzzle)\* | CB5866 | the same, tilted, one colour |
| [SQ1 Time Machine (Ji)](https://www.hknowstore.com/locale/en-US/product/SQ1-Time-Machine-Cube-Black-Body-Ji-mod-NS-CB5905) | CB5905 | Square-1 core inside the Time Machine's wheels |
| [Dino Square-1 (AJ)](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=N&itemid=42ad865c-f04e-496d-9ae1-8c609ff6f599) |  | Square-1 core, cut like a Dino Cube outside |
| [Ghost Square Golden Egg (Ji)](https://www.hknowstore.com/locale/en-US/product/Ghost-Square-Golden-Egg-Ji-mod-NS-CB5750) | CB5750 | an egg; Ji's Ghost Square is a Square-0, so probably the same core |

### Chunk 6: Duo cubes (5)

**Turns:** A cubic 3×3×5 whose middle-layer edges were swapped with outer ones before the new shell was made. Corners and edges come out cut in two.

**Start from:** `src/duoaxis`, docs/duo-axis-cube.md: same core, other shells.

| Puzzle | Code | What is known |
|---|---|---|
| [Duo Axis Version II (Wu)](https://www.hknowstore.com/locale/en-US/product/Duo-Axis-Version-II-Cube-Primary-Body-Wu-mod-NS-CB5780) | CB5780 | probably split in another way than the app's Duo Axis |
| [Duo Trapezoid Edge (Wu)](https://www.hknowstore.com/locale/en-US/product/Duo-Trapezoid-Edge-Cube-Primary-Body-Wu-mod-NS-CB5788) | CB5788 | 3×3×5 core |
| [Duo Slice (Wu)](https://www.hknowstore.com/locale/en-US/product/Duo-Slice-Cube-Primary-Body-Wu-mod-NS-CB5781) | CB5781 | core not stated |
| [Duo Hexagonal Cylinder (Wu)](https://www.hknowstore.com/locale/en-US/category/Hand%20Mod%20Puzzle)\* | CB5787 | a cylinder instead of a cube |
| [Duo Ghost Cube (AJ)](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=nowstore&itemid=4c838f1d-8e9f-490a-be0f-fda8675b7ca4) |  | 3×3×5 core, made from a scrambled state |

### Chunk 7: Super Fishers (4)

**Turns:** A Fisher Cube with extra deep cuts, so its sides turn as on a Fisher Cube and also as on a Ghost Cube. Calvin's Lite-Super cubes are probably simpler relatives; the store does not say how they are cut.

**Start from:** `src/gridmods` for the Fisher shell, `src/cuboids` (super cuboids) for the extra turning parts.

| Puzzle | Code | What is known |
|---|---|---|
| [Super Fisher 3×3](https://www.hknowstore.com/locale/en-US/product/Super-Fisher-3x3x3-Cube-Black-Body-6-color-stickers-NS-CB5336) | CB5336 | top and bottom are plain Fisher faces, the sides have the deep cuts |
| [Lite-Super Fisher](https://www.hknowstore.com/locale/en-US/product/Calvin-Lite-Super-Fisher-Cube-Black-Body-NS-CB3539S) | CB3539S | 57 mm, changes shape; read its cuts off the photos |
| [Lite-Super Fisher, Type 2](https://www.hknowstore.com/locale/en-US/product/Calvin-Lite-Super-Fisher-Cube-Type-2-Black-Body-NS-CB3539S2) | CB3539S2 | the difference from the first is not described |
| [Lite-Super Star](https://www.hknowstore.com/locale/en-US/category/Calvin's%20Puzzles)\* |  | the same on the Star Cube |

### Chunk 8: Oskar's Sloppy Cube (1)

**Turns:** A 3×3×3 whose axes meet at about 87° instead of 90° (the cubic form of Melty D). All six sides look alike, yet the layers never line up exactly.

**Start from:** `src/assorted` with tilted axes, or the Insanity Cube engine. Nothing in the app has nearly-square axes.

| Puzzle | Code | What is known |
|---|---|---|
| [Sloppy 3×3×3](https://www.hknowstore.com/locale/en-US/product/Oskar-Sloppy-3x3x3-Cube-Black-Body-with-6-Color-Frosted-Tiles-NS-CB5280) | CB5280 | changes shape a little with every turn |

### Chunk 9: Drum octahedra (3)

**Turns:** A truncated tetrahedron (4 triangles, 4 hexagons) that turns by 120° about eight half-axes. The 3-layer one is the Hanoiminx, which the app has.

**Start from:** `hanoiminx` in `src/dodeca` (docs/dodecahedra-27.md), pyramid towers in `src/tetra` for the higher layer counts.

| Puzzle | Code | What is known |
|---|---|---|
| [War-Drum, 2 layers](https://www.hknowstore.com/locale/en-US/product/SengSo-2-Layer-War-Drum-Octahedron-Puzzle-NS-CB5917) | CB5917 | 39 mm edge |
| [War-Drum, 4 layers](https://www.hknowstore.com/locale/en-US/category/SengSo)\* | CB5892 |  |
| [War-Drum, 5 layers](https://www.hknowstore.com/locale/en-US/product/SengSo-5-Layer-War-Drum-Octahedron-Puzzle-NS-CB5893) | CB5893 | 57 mm, stickerless |

### Chunk 10: Rhombic Tuttminxes and their relatives (7)

**Turns:** Balls with 12 pentagon axes and 30 square (edge) axes, where the Tuttminx has 12 and 20. The last two are Tuttminxes with more cuts or more layers.

**Start from:** `src/icosa` (Tuttminx), docs/icosahedra.md.

| Puzzle | Code | What is known |
|---|---|---|
| [Rhombic Tuttminx V1.0 (#63)](https://www.hknowstore.com/locale/en-US/product/VP-Rhombic-Tuttminx-V1.0-DIY-Box-Kit-63-145mm-Dia.-NS-CB5447) | CB5447 | 12 + 30 axes, the plain one: build it first |
| [Rhombic Tuttminx V1.0 F1 (#65)](https://www.hknowstore.com/locale/en-US/category/Very%20Puzzles)\* | CB5449 | extra cuts |
| [Rhombic Tuttminx F2 (#85)](https://www.hknowstore.com/locale/en-US/product/Very-Puzzle-Rhombic-Tuttminx-F2-DIY-Box-Kit-85-145mm-Dia.-NS-CB5584) | CB5584 | extra cuts on the pentagons |
| [Rhombic Tuttminx 66 (#71)](https://www.hknowstore.com/locale/en-US/product/VP-Rhombic-Tuttminx-66-DIY-Box-Kit-71-145mm-Dia.-NS-CB5453) | CB5453 | every pentagon replaced by a six-fold face, so the pieces do not fit exactly |
| [Giga Rhombic Tuttminx (#75)](https://www.hknowstore.com/locale/en-US/product/VP-Giga-Rhombic-Tuttminx-DIY-Box-Kit-75-200mm-Dia.-NS-CB5455) | CB5455 | two layers to a face |
| [Tuttminx F2 (#89)](https://www.hknowstore.com/locale/en-US/product/Very-Puzzle-Tuttminx-F2-DIY-Box-Kit-89-145mm-Dia.-NS-CB5585) | CB5585 | the app's Tuttminx with extra cuts on the pentagons |
| [Gigatuttminx / Rayminx (#61)](https://www.hknowstore.com/locale/en-US/product/Very-Puzzle-Gigatuttminx--Rayminx-DIY-Box-Kit-61-NS-CB5196) | CB5196 | the app's Tuttminx with two layers to a face |

### Chunk 11: Big Stingray group (6)

**Turns:** Balls with 20 hexagon axes and 30 square axes (icosahedron + edges), and two icosahedron balls with extra cuts.

**Start from:** `src/icosa`, after chunk 10. The app's Truncated Icosidodecahedron has these axes plus twelve more.

| Puzzle | Code | What is known |
|---|---|---|
| [Big Stingray / IRT V1.0 (#81)](https://www.hknowstore.com/locale/en-US/category/Very%20Puzzles)\* | CB5018 | 20 + 30 axes: build it first |
| [IRT V1 F1 (#82)](https://www.hknowstore.com/locale/en-US/product/Very-Puzzle-IRT-V1-F1-DIY-Box-Kit-82-195mm-Dia.-NS-CB5582) | CB5582 | extra cuts on the squares |
| [IRT V1 F2 (#83)](https://www.hknowstore.com/locale/en-US/category/Very%20Puzzles)\* | CB5583 | extra cuts on the hexagons |
| [Icosahedron Chaotic (#67)](https://www.hknowstore.com/locale/en-US/category/Very%20Puzzles)\* | CB5015 | 20 axes, three extra cuts on every hexagon; the pentagons cannot turn |
| [Icosahedron 77 (#68)](https://www.hknowstore.com/locale/en-US/category/Very%20Puzzles)\* | CB5450 | no description found; look at photos |
| [Rhombic Triacontahedron V1.0 F1 (#64)](https://www.hknowstore.com/locale/en-US/category/Very%20Puzzles)\* | CB5448 | 30 axes with extra cuts |

### Chunk 12: Balls with a cube's axes (5)

**Turns:** Two or three of a cube's axis families turn on one ball: faces (6), corners (8), edges (12).

**Start from:** `src/assorted` or `src/cubemods`, the Helicopter Ball in `src/dodeca` for the ball shape. **Compare the cut depths** with the Clover Cube Plus, the Tangram Cube, the Unicorn and the YuXin Corner Helicopter 2×2 first: a ball with the same pieces should be dropped.

| Puzzle | Code | What is known |
|---|---|---|
| [Crazy Chopper (#78)](https://www.hknowstore.com/locale/en-US/category/Very%20Puzzles)\* | CB4723 | faces + edges, 18 axes, 92 moving pieces |
| [Crazy Chopper F1 (#79)](https://www.hknowstore.com/locale/en-US/product/VP-Crazy-Chopper-F1-DIY-Box-Kit-79-115mm-Dia.-NS-CB5017) | CB5017 | the same with extra cuts |
| [Stingray (#76)](https://www.hknowstore.com/locale/en-US/product/Very-Puzzle-Stingray-DIY-Box-Kit-76-NS-CB4725) | CB4725 | edges + corners |
| [C1O3-M5 (#86)](https://www.hknowstore.com/locale/en-US/product/VP-C1O3-M5-DIY-Box-Kit-86-95mm-Dia.-NS-CB4722) | CB4722 | faces + corners |
| [CORD V1.0 (#77)](https://www.hknowstore.com/locale/en-US/category/Very%20Puzzles)\* | CB4724 | the name suggests all three families; not confirmed |

### Chunk 13: Megaminx balls that do not fit (2)

**Turns:** A Megaminx ball where some pentagons are hexagons, so the puzzle only closes approximately.

**Start from:** `src/dodeca`, ball shape. Needs a rule for pieces that nearly fit.

| Puzzle | Code | What is known |
|---|---|---|
| [Megaminx Ball V1.0 Plus (#60)](https://www.hknowstore.com/product/Very-Puzzle-Megaminx-Ball-V1.0-Plus-DIY-Box-Kit-60-NS-CB4711) | CB4711 | two opposite pentagons are hexagons |
| [9th Megaminx Ball, D9 (#73)](https://www.hknowstore.com/locale/en-US/product/VP-9th-Megaminx-Ball-D9-DIY-Box-Kit-73-95mm-Dia.-NS-CB5016) | CB5016 | no description found; look at photos |

### Chunk 14: Constrained and one-way 3×3s (8)

**Turns:** A 3×3×3 whose faces have stops. The puzzles differ only in which face has which stop.

**Start from:** `src/bandaged` (Constrained Cubes, Cross-Road, Latch Cubes), docs/bandaged.md. Mostly new rows in a table: a cheap chunk.

| Puzzle | Code | What is known |
|---|---|---|
| [TomZ Constrained Mix I](https://www.hknowstore.com/locale/en-US/Item.aspx?itemid=4A3A0EF4-B170-48C1-B3B4-DD60EE7E9EDD) |  | three 90° faces, three 180° faces |
| [TomZ Constrained Mix II](https://www.hknowstore.com/locale/en-US/category/Calvin's%20Puzzles)\* |  | three 90° faces, three 270° faces |
| [TomZ Constrained Mix III](https://www.hknowstore.com/locale/en-US/product/TomZ-Constrained-Cube-Mix-III-180--270-in-small-clear-box-%E7%B4%B0%E7%9B%92%E8%A3%9D-NS-CB1547) | CB1547 | three 180° faces, three 270° faces |
| [TomZ Constrained 180 & 333 Hybrid](https://www.hknowstore.com/locale/en-US/product/TomZ-Constrained-Cube-180--333-Hybrid-in-small-clear-box-NS-CB5043) | CB5043 | 180° stops mixed with free faces; check which |
| [Evgeniy Edge-Road](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=N&itemid=305742b0-3623-4cad-a89e-f80a569083cd) |  | one face with a road; Cross-Road (in the app) has three |
| [Evgeniy Corner-Road](https://www.hknowstore.com/locale/en-US/category/Bandaged%20Series)\* |  | one face with a road |
| [Evgeniy Belt-Road](https://www.hknowstore.com/locale/en-US/category/Bandaged%20Series)\* |  | one face with a road |
| [Latch Cube, 4 latch faces](https://www.hknowstore.com/product/Latch-Cube-III-4-Latch-Faces-Blue-Body-Mod-NS-CB4749) | CB4749 | the app has the ones with 2 and with 6 |

### Chunk 15: Bandaged 4×4 to 6×6 (10)

**Turns:** Large cubes with cubies joined into fixed blocks.

**Start from:** `src/bandaged` (Bricks 4×4, Fence 4×4, AI Bandaged Cube). Read each block pattern off the photos.

| Puzzle | Code | What is known |
|---|---|---|
| [Master 6×6 AI Bandage](https://www.hknowstore.com/locale/en-US/product/Master-6x6x6-AI-Bandage-Cube-Black-Body-NS-CB5496) | CB5496 | the app's 4×4 AI Bandaged Cube, two sizes up |
| [Burr-Cube-5](https://www.hknowstore.com/locale/en-US/product/Burr-Cube-5-Bandaged-5x5x5-Black-Body-NS-CB4962) | CB4962 | 5×5×5 |
| [CT 4×4 Burr](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=N&itemid=f70d23ae-9e24-4c65-8129-8cc1f1fb43c5) |  |  |
| [CT 4×4 B234](https://www.hknowstore.com/product/4x4x4-B234-Bandage-Cube-Black-Body-NS-CB659) | CB659 |  |
| [CT 4×4 B334](https://www.hknowstore.com/locale/en-US/category/Bandaged%20Series)\* | CB658 |  |
| [CT 4×4 B443A](https://www.hknowstore.com/item.aspx?itemid=9301c364-b815-4fb1-a3f9-263d92076b1e) | CB736 |  |
| [CT 4×4 B244](https://www.hknowstore.com/locale/en-US/category/Bandaged%20Series)\* |  |  |
| [CT 4×4 Bandaged Revenge](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=nowstore&itemid=e837385a-7cc9-445b-8a2a-8b30614caa2f) |  |  |
| [CT 4×4 Wall Cube](https://www.hknowstore.com/locale/en-US/Item.aspx?itemid=4964BB4B-5A16-4ECB-8B88-44B6DFD2981A) |  |  |
| [Evgeniy Dia-Cube-4](https://www.hknowstore.com/locale/en-US/product/Evgeniy-Dia-Cube-4-Bandaged-4x4x4-Black-Body-NS-CB4783) | CB4783 | 4×4×4 |

### Chunk 16: Bandaged Gear Orbits (2)

**Turns:** Sam Jiang's Gear Orbit, with some pieces joined.

**Start from:** `src/gearworks` (`sam-gear-orbit-cube`), docs/gearworks.md.

| Puzzle | Code | What is known |
|---|---|---|
| [Gear Orbit Bandaged-2](https://www.hknowstore.com/locale/en-US/product/Sam-Gear-Orbit-Bandaged-2-Cube-Black-Body-NS-CB5571B2) | CB5571B2 | the store does not say what is joined |
| [Gear Orbit Bandaged-4](https://www.hknowstore.com/locale/en-US/category/Gear%20Series)\* |  | as above |

### Chunk 17: Camouflage and stealth cuboids (7)

**Turns:** A cuboid with more layers than it shows: some cuts only appear after a turn.

**Start from:** The camouflage and roadblock cuboids in `src/cuboids`, docs/cuboids.md.

| Puzzle | Code | What is known |
|---|---|---|
| [WitEden Camouflage 2×2×3 I](https://www.hknowstore.com/item.aspx?itemid=a359e148-50ef-4333-86b1-07d20223b3f7) |  |  |
| [WitEden Camouflage 2×2×3 II](https://www.hknowstore.com/locale/en-US/category/WitEden)\* |  |  |
| [WitEden Camouflage 3×3×4](https://www.hknowstore.com/locale/en-US/category/WitEden)\* |  |  |
| [Mirror Camouflage 2×3×4 (Xu)](https://www.hknowstore.com/locale/en-US/product/Mirror-Camouflage-2x3x4-Cube-Black-Body-with-Silver-Label-Xu-Mod-NS-CB5023) | CB5023 | camouflage 2×3×4 joined with a mirror 3×3×3 |
| [Stealth 4×4×4 (Xu)](https://www.hknowstore.com/locale/en-US/product/Stealth-4%C3%974%C3%974-Cube-Black-Body-Xu-Mod-NS-CB5156) | CB5156 | 5×5×5 core |
| [Stealth 3×4×5 (Xu)](https://www.hknowstore.com/locale/en-US/product/Stealth-3%C3%974%C3%975-Cube-Black-Body-Xu-Mod-NS-CB5155) | CB5155 | 5×5×5 core |
| [Camouflage Mirror 4×4×4 (Lee)](https://www.hknowstore.com/product/Camouflage-Mirror-4x4x4-Cube-Black-Body-with-Silver-Label-4x4x5-core-cube-Lee-Mod-NS-CB4876) | CB4876 | 4×4×5 core |

### Chunk 18: OS Cube (1)

**Turns:** A 2×2×2 whose eight parts are rings with magnets: a turn makes tiles pull in or push out. Solved when every tile is out, or every tile is in.

**Start from:** A 2×2×2 for the turns; the push and pull of the magnets is new. Designed by Ilya Osipov, prize at the 2021 Nob Yoshigahara competition.

| Puzzle | Code | What is known |
|---|---|---|
| [OS Cube](https://www.hknowstore.com/product/OS-Cube-by-Ilya-Osipov-black-body--6-color-stickers-NS-CB5338) | CB5338 | two solved states |

### Chunk 19: Masterball (1)

**Turns:** A ball in four layers across and eight segments round. The layers turn by 45°, and half the ball flips over by 180°.

**Start from:** No close engine. The nearest are the Cheeses in the Square-1 family, which also flip half the puzzle. The store's other two Masterballs are the same with other pictures.

| Puzzle | Code | What is known |
|---|---|---|
| [Masterball](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=N&itemid=9ba6cd6e-e858-4f6a-8087-105af11835b6) |  | 32 pieces, always a ball |

### Chunk 20: Hungarian Rings (1)

**Turns:** Two rings of coloured balls that cross in two places and slide through each other.

**Start from:** `src/rounds` for the page; the balls move as two crossing cycles, nothing blocks.

| Puzzle | Code | What is known |
|---|---|---|
| [Hungarian Rings](https://www.hknowstore.com/locale/en-US/Item.aspx?itemid=8614AD02-05A2-4FE0-86AE-3B49A56C6AF1) | CB320 | made in Hungary, 1982. The store's "Vintage Double Rings" (CB412) is probably the same puzzle |

## Part 2: new shapes on a mechanism the app has

The turns are known; the body is new. They are no copies of an app puzzle, but if you only want new mechanisms, skip this part.

### Chunk 21: Ghosts and an octahedron on 3×3 and 4×4 cores (8)

**Turns:** A 3×3×3 or 4×4×4 tilted inside another solid, some layers a few degrees askew. One colour, solved by shape. The last one is a plain shape mod.

**Start from:** The ghost cubes in `src/gridmods` and `solids.ts`, `houses.ts` for the hexagon bodies.

| Puzzle | Code | What is known |
|---|---|---|
| [3×3 Hexagonal Ghost](https://www.hknowstore.com/locale/en-US/product/3x3x3-Hexagonal-Ghost-Cube-Blue-Body-Manqube-Mod-NS-CB5512) | CB5512 | hexagonal prism |
| [3×3 Hexagonal Bipyramid Ghost](https://www.hknowstore.com/locale/en-US/product/3x3-Hexagonal-Bipyramid-Ghost-cube-Black-Body-Manqube-Mod-NS-CB5498) | CB5498 |  |
| [4×4 Hexagonal Bipyramid Ghost](https://www.hknowstore.com/locale/en-US/product/4x4-Hexagonal-Bipyramid-Ghost-Cube-Blue-Body-with-Orange-Stickers-Manqube-Mod-NS-CB5554) | CB5554 |  |
| [3×3 Octahedron Ghost](https://www.hknowstore.com/locale/en-US/product/3x3-Octahedron-Ghost-cube-Blue-body-with-yellow-stickers-Manqube-Mod-NS-CB5618) | CB5618 |  |
| [4×4 Octahedron Ghost](https://www.hknowstore.com/locale/en-US/category/Hand%20Mod%20Puzzle)\* |  | name seen in the store's list |
| [4×4 Dodecahedron Ghost](https://www.hknowstore.com/locale/en-US/product/4x4x4-Dodecahedron-Ghost-Cube-Black-Body-with-Blue-Sticker-Manqube-Mod-NS-CB5439) | CB5439 |  |
| [4×4 Icosahedron Ghost](https://www.hknowstore.com/locale/en-US/product/4x4-Icosahedron-Ghost-Cube-Black-body-with-Green-Stickers-Manqube-Mod-NS-CB5530) | CB5530 |  |
| [Dia-in-Dia Octahedron (Ji)](https://www.hknowstore.com/locale/en-US/product/Dia-in-Dia-Octahedron-Black-Body-Ji-mod-NS-CB5815) | CB5815 | 3×3×3 core, an octahedron standing in another |

### Chunk 22: Ghosts and mirrors on other cores (7)

**Turns:** The same treatment for puzzles that are not N×N×N.

**Start from:** Ghost Megaminx and Lee Mirror Kilominx in `src/remold`; `src/assorted` for the Curvy Copter pair.

| Puzzle | Code | What is known |
|---|---|---|
| [Megaminx Mirror](https://www.hknowstore.com/locale/en-US/product/Megaminx-Mirror-Cube-Black-body-with-White-stickers-Manqube-Mod-NS-CB5551) | CB5551 | Megaminx, faces at different depths |
| [Kilohexaminx Mirror](https://www.hknowstore.com/locale/en-US/category/Hand%20Mod%20Puzzle)\* | CB5578 | by its name, a Kilominx in a cube, mirror style |
| [Hexaminx Ghost Curvy](https://www.hknowstore.com/locale/en-US/product/Hexaminx-Ghost-Curvy-Cube-Black-Body-with-Glittering-Golden-Stickers-Manqube-Mod-NS-CB5577) | CB5577 | Megaminx in a cube, tilted |
| [Curvy Copter Ghost](https://www.hknowstore.com/locale/en-US/product/Curvy-Copter-Ghost-cube-Black-Body-with-White-Stickers-Manqube-Mod-NS-CB5616) | CB5616 |  |
| [Curvy Copter Mirror](https://www.hknowstore.com/locale/en-US/product/Curvy-Copter-Mirror-Cube-Purple-Body-with-Black-stickers-Manqube-Mod-NS-CB5581) | CB5581 |  |
| [Rhomdo Ghost Skewb](https://www.hknowstore.com/locale/en-US/category/Hand%20Mod%20Puzzle)\* | CB5963 | by its name, a Skewb in a rhombic dodecahedron |
| [Ghost FTO Dodecahedron (Ji)](https://www.hknowstore.com/locale/en-US/product/Ghost-FTO-Dodecahedron-black-body-with-Silver-LabelJi-mod-NS-CB5708) | CB5708 | face-turning octahedron in a dodecahedron |

### Chunk 23: Skewb and Megaminx in other solids (5)

**Turns:** A Skewb, Kilominx or Megaminx core in a body the app does not have. Coloured, solved by colour.

**Start from:** `src/remold`, docs/remold.md.

| Puzzle | Code | What is known |
|---|---|---|
| [Icosahedron Skewb](https://www.hknowstore.com/locale/en-US/product/Icosahedron-Skewb-Cube-Black-Body-Manqube-Mod-NS-CB5445) | CB5445 |  |
| [Curvy Octahedron Megaminx](https://www.hknowstore.com/locale/en-US/product/Curvy-Octahedron-Megaminx-Black-body-with-Classic-stickers-Manqube-Mod-NS-CB5633) | CB5633 |  |
| [Rhombic Dodecahedron Kilominx](https://www.hknowstore.com/locale/en-US/product/Rhombic-Dodecahedron-Kilominx-White-Body-with-Classic-Stickers-Manqube-Mod-NS-CB5668) | CB5668 |  |
| [Tony Fisher Golden Cube](https://www.hknowstore.com/locale/en-US/Item.aspx?itemid=16D069E5-7BB4-495D-8CC6-259818E4A3CD) |  | Skewb set askew in a cube, one colour |
| [Large Pyramid Pentahedron Tower, Fisher based (Lee)](https://www.hknowstore.com/locale/en-US/product/Large-Pyramid-Pentahedron-Tower-fisher-based-Black-Body-Lee-Mod-NS-CB5270B) | CB5270B | the app has the "3×3 based" one; also a Skewb inside |

### Chunk 24: Large Axis and Fisher cubes (5)

**Turns:** A 5×5×5 or 6×6×6 turned inside a larger cube.

**Start from:** `src/gridmods`: the 4×4 Axis, the 2×2 Dual Fisher and the 5×5 Fisher Cuboid with a larger N.

| Puzzle | Code | What is known |
|---|---|---|
| [Axis 5×5 (Lee)](https://www.hknowstore.com/locale/en-US/product/Axis-5x5x5-Cube-Black-Body-Lee-MOD-NS-CB5647) | CB5647 |  |
| [Axis 6×6 (Lee)](https://www.hknowstore.com/locale/en-US/product/Axis-6x6x6-Cube-Black-Body-Lee-MOD-NS-CB5682) | CB5682 |  |
| [Dual Fisher 5×5 (Lee)](https://www.hknowstore.com/locale/en-US/product/Dual-Fisher-5x5x5-Cube-Black-Body-Lee-MOD-NS-CB5657) | CB5657 | turned about two lines |
| [Dual Fisher 6×6 (Lee)](https://www.hknowstore.com/locale/en-US/product/Dual-Fisher-6x6x6-Cube-Black-Body-Lee-MOD-NS-CB5683) | CB5683 | turned about two lines |
| [Fisher Cuboid 6×6 (Lee)](https://www.hknowstore.com/locale/en-US/product/6x6x6-Fisher-Cuboid-Black-Body-Lee-Mod-NS-CB5849) | CB5849 |  |

### Chunk 25: 3×5×7 mods (4)

**Turns:** A 3×5×7 brick in four other bodies.

**Start from:** The 3×5×7 in `src/cuboids` for the turns, `src/gridmods` for the bodies.

| Puzzle | Code | What is known |
|---|---|---|
| [3×5×7 Axis](https://www.hknowstore.com/locale/en-US/product/3x5x7-Axis-Cube-Black-Body-Manqube-Mod-NS-CB5499) | CB5499 |  |
| [3×5×7 Fisher](https://www.hknowstore.com/locale/en-US/product/3x5x7-Fisher-Cube-Black-Body-Manqube-Mod-NS-CB5513) | CB5513 |  |
| [3×5×7 Mirror](https://www.hknowstore.com/locale/en-US/product/3x5x7-Mirror-Cube-Black-Body-with-Pink-Sticker-Manqube-Mod-NS-CB5428) | CB5428 |  |
| [3×5×7 Curvy Mirror](https://www.hknowstore.com/locale/en-US/product/3x5x7-Curvy-Mirror-Cube-Black-Body-with-Yellow-Stickers-Manqube-Mod-NS-CB5669) | CB5669 | mirror with curved outer faces |

### Chunk 26: Mirror cubes with a twist (8)

**Turns:** Mirror cubes that differ in their cuts or outline from the plain ones in the app.

**Start from:** `src/gridmods` (the plain mirrors are in `specs.ts`); the 3×3×2 pair also needs the crazy circles in `src/assorted/families/crazy.ts`.

| Puzzle | Code | What is known |
|---|---|---|
| [4×4 Burr Mirror](https://www.hknowstore.com/locale/en-US/product/4x4x4-Burr-Mirror-Cube-Grey-body-with-Blue-stickers-Manqube-Mod-NS-CB5643) | CB5643 | outline of a burr puzzle |
| [5×5 Burr Mirror](https://www.hknowstore.com/locale/en-US/product/5x5x5-Burr-Mirror-Cube-Pink-body-with-purple-stickers-Manqube-Mod-NS-CB5608) | CB5608 | the same on a 5×5 |
| [4×4 Curvy Mirror](https://www.hknowstore.com/locale/en-US/product/4x4-Curvy-Mirror-Cube-Bright-Yellow-body-with-Black-Stickers-Manqube-Mod-NS-CB5529) | CB5529 |  |
| [4×4 Penrose Mirror](https://www.hknowstore.com/locale/en-US/product/4x4x4-Penrose-Mirror-Cube-Black-Body-with-3-Color-Sticker-Manqube-Mod-NS-CB5440) | CB5440 |  |
| [Super Mirror 4×4 (Lee)](https://www.hknowstore.com/locale/en-US/product/Super-Mirror-4x4x4-Cube-Black-Body-with-Silver-Label-Lee-Mod-NS-CB5394) | CB5394 | 7×7×7 core although it shows 4×4 |
| [AI Bandaged Mirror 4×4 (Xu)](https://www.hknowstore.com/locale/en-US/product/AI-Bandaged-Mirror-4x4x4-Cube-Black-Body-with-Silver-Label-Xu-Mod-NS-CB4621) | CB4621 | the app's AI Bandaged Cube, one colour |
| [Mirror Crazy 3×3×2 (Lee)](https://www.hknowstore.com/locale/en-US/category/Hand%20Mod%20Puzzle)\* | CB5700 | the app's Crazy 3×3×2 with shifted centres |
| [Ghost Crazy 3×3×2 (Lee)](https://www.hknowstore.com/locale/en-US/product/Ghost-Crazy-3x3x2-cube-Black-Body-with-6-Color-Label-Lee-Mod-NS-CB5717) | CB5717 | the same, tilted |

### Chunk 27: AJ's prisms and pyramids (8)

**Turns:** Cuboid and N×N cores inside triangular and hexagonal prisms and pyramids.

**Start from:** `src/prisms`, and `houses.ts` in `src/gridmods` for the hexagonal prism.

| Puzzle | Code | What is known |
|---|---|---|
| [Tower Triangle Prism](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=nowstore&itemid=58c63756-57d3-40aa-b09c-d208ef420d7a) |  | 2×2×3 core |
| [Triangle Domino](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=nowstore&itemid=50755eee-b627-4336-a814-c134f24429c8) |  | a flat triangular prism |
| [Domino Pyramid](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=nowstore&itemid=72d1ccab-b3b4-4b0c-a478-f7ab33651922) |  | a 3×3×2 in a pyramid |
| [Triangular Prism](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=N&itemid=fe786cca-600e-409f-a715-7275c1dd6787) |  | 3×3×3 core |
| [Master Triangular Prism](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=nowstore&itemid=ddb33deb-22f0-4459-826f-89eb01bdc347) |  | 4×4×4 core |
| [Master Hexagonal Prism](https://www.hknowstore.com/item.aspx?itemid=2f836201-dd10-4589-8524-fc56e5c24997) |  | 4×4×4 in the app's hexagonal prism |
| [Master Hexagonal Prism III](https://www.hknowstore.com/locale/en-US/product/Master-Hexagonal-Prism-III-AJ-MOD-NS-CB5536) | CB5536 | the difference from the first is not described |
| [AJ Pyramid](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=nowstore&itemid=7b9dbfae-bfaa-4309-a5fd-29795234422f) |  | core not stated |

### Chunk 28: Calvin's houses (5)

**Turns:** A 3×3×3 or 4×4×4 with a changed roof or hull.

**Start from:** `src/gridmods` (`specs.ts`, and `houses.ts` for the 3×3 houses); Sydney Opera House 4×4 and both Glassy Houses are there.

| Puzzle | Code | What is known |
|---|---|---|
| [Noah Ark 4×4](https://www.hknowstore.com/product/Calvins-4x4x4-Noah-Ark-Cube-Icy-Speices-Cabin-Blue-Ark-Body-NS-CB4795) | CB4795 | a ship with a cabin; changes shape |
| [Sydney Opera House 3×3 V1](https://www.hknowstore.com/item.aspx?locale=en-US&item=Sydney-Opera-House-3x3x3-Cube-V1-limited-edition-NS-CB5799) | CB5799 | roof on one layer |
| [Sydney Opera House 3×3 V2](https://www.hknowstore.com/locale/en-US/product/Sydney-Opera-House-3x3x3-Cube-V2-limited-edition-NS-CB5800) | CB5800 | roof on two layers |
| [Inverted Glassy House V3, Slim Tower](https://www.hknowstore.com/locale/en-US/product/Calvins-4x4x4-Inverted-Glassy-House-Cube-V3-Slim-Tower-NS-CB4871H3) | CB4871H3 |  |
| [Inverted Glassy House V4, Green House](https://www.hknowstore.com/locale/en-US/product/Calvins-4x4x4-Inverted-Glassy-House-Cube-V4-Green-House-Glassy-Roof-NS-CB4872H4) | CB4872H4 | drop it if only the colours differ from the app's |

### Chunk 29: Tony Fisher's overlapping family (4)

**Turns:** Pieces of a 4×4×4, a 5×5×5 ball and a 5×5×5 joined in different ways.

**Start from:** `tony-overlapping-cube` in `src/bandaged` and the UFO and Pineapple Cubes in `src/gridmods`. The core parts are the same.

| Puzzle | Code | What is known |
|---|---|---|
| [Ball-in-Cube](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=nowstore&itemid=1a6dc77f-47ee-4853-bca3-e7e6c38b76e9) |  |  |
| [V-Dome](https://www.hknowstore.com/product/Tony-V-Dome-Cube-Stickerless-in-Small-Clear-Box-NS-CB4948) | CB4948 |  |
| [V-Robot](https://www.hknowstore.com/locale/en-US/product/Tony-V-Robot-Cube-Stickerless-in-Small-Clear-Box-NS-CB4949) | CB4949 | there is also a V2 |
| [Trophy Infinity](https://www.hknowstore.com/locale/en-US/product/Tony-Trophy-Infinity-Cube-Yellow-Body-limited-edition-NS-CB4950Y) | CB4950Y |  |

### Chunk 30: 2×2 cores in new bodies (6)

**Turns:** 2×2×2 cubes inside 3D-printed shells.

**Start from:** `src/gridmods/twos.ts` and `src/assorted/families/pocket.ts`. **Compare with the DianSheng X2 Cube first** and drop an X-2×2 that has the same cut.

| Puzzle | Code | What is known |
|---|---|---|
| [X-2×2 V1 (Lee & Calvin)](https://www.hknowstore.com/locale/en-US/category/Hand%20Mod%20Puzzle)\* | CB5931X1 | shell not described |
| [X-2×2 V2 (Lee & Calvin)](https://www.hknowstore.com/locale/en-US/category/Hand%20Mod%20Puzzle)\* | CB5931X2 | shell not described |
| [X-2×2 V3 (Lee & Calvin)](https://www.hknowstore.com/locale/en-US/category/Hand%20Mod%20Puzzle)\* | CB5931X3 | shell not described |
| [SQ224 Plus (Ji)](https://www.hknowstore.com/locale/en-US/product/SQ224-Plus-Cube-Black-Body-Ji-mod-NS-CB5867) | CB5867 | 2×2×2 core, 80 mm |
| [Devil Fruit 2×2 V1 (ZePuzzles)](https://www.hknowstore.com/locale/en-US/category/ZePuzzles)\* | CB5983 |  |
| [Devil Fruit 2×2 V2 (ZePuzzles)](https://www.hknowstore.com/locale/en-US/category/ZePuzzles)\* |  |  |

## Look before deciding

These may be new, but the store's text does not say enough. One look at photos settles each. They are not counted above.

| Puzzle | What to check |
|---|---|
| [Solar OctaPrism (Ge)](https://www.hknowstore.com/locale/en-US/product/Solar-OctaPrism-Black-Body-Ge-mod-NS-CB5888), [Throny Octahedral (Ge)](https://www.hknowstore.com/locale/en-US/category/Hand%20Mod%20Puzzle)\* (CB5913) | What turns at all; the OctaPrism has its own printed core |
| [Chino's Split Domino (AJ)](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=N&itemid=ac4212f4-2dd3-4b1c-9e41-c105078b3d79) | Whether it is more than a 3×3×2 with split edges, like Lee's 3×3×2 Split Mirror |
| [Super Square Triangle](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=nowstore&itemid=015988f2-6e06-4fdc-8392-ccbe1ee3b2b1), [Super Square Eye](https://www.hknowstore.com/locale/en-US/Item.aspx?itemid=CB205168-7779-40D3-9BBD-B73F46DEDBCB) | Whether they are the app's 2-layer Cheese or Super Square Star with another outline |
| [Brilicube 2 (Evgeniy)](https://www.hknowstore.com/locale/en-US/item.aspx?itemid=3c301f7f-7686-402b-968f-f10af8355835) | The store calls it a Dino Cube in an unusual shape; only the shape can be new |
| [Prizmix (Evgeniy)](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=nowstore&itemid=ad6d1c7a-6090-4b73-9e0d-d7f7b14c0709) | A 3-layer triangular prism, so probably the app's 3-layer Pentahedron |
| [D&A Hexagonal Prism (AJ)](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=N&itemid=055da00c-c893-4876-9f1d-1277c7eec816) | Which core it has, and whether it belongs in the prism chunk |
| [DaYan Professor Skewb](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=nowstore&itemid=61fc6436-8dc5-47a7-8d0b-bc9ccd40176c) | Whether it is one of the app's Master, Elite or Multi-Skewbs |
| [DaYan Laurustinus Hollow Ball](https://www.hknowstore.com/locale/en-US/product/Dayan-Laurustinus-Hollow-Puzzle-Ball-II-4-color-version-NS-CB4002) | Whether it has the cuts of the app's 12-Axis Puzzle Ball |
| Glassy House 4×4 II (Calvin) | Whether it differs from the app's Glassy House I in more than colour |
| [Shape Shift 3×3×5](https://www.hknowstore.com/product/Shape-Shift-3x3x5-Black-Body-NS-CB1183) | Whether it is a plain 3×3×5 |
| [Flame Mirror](https://www.hknowstore.com/locale/en-US/product/Flame-Mirror-White-Body-NS-CB1292), [Flame Pyraminx](https://www.hknowstore.com/locale/en-US/product/Flame-Pyraminx-Black-Body-NS-CB1289) | Whether only the outline of the tiles differs |

## Left out

**Same puzzle, other maker or name.** The app has the one on the right:

| In the store | In the app |
|---|---|
| Crazy Comet | LanLan 12-Axis Dodecahedron |
| SengSo War-Drum, 3 layers | Hanoiminx |
| [mf8 Rainbow Ball](https://www.hknowstore.com/locale/en-US/product/mf8-Rainbow-Ball-Hybrid-2x2x2--Skewb-Mechanism-in-original-plastic-body-limited-editi-NS-CB5534) (2×2×2 + Skewb) | LimCube SuperZ |
| [Pitcher Valentine Gear Cube](https://www.hknowstore.com/locale/en-US/product/Pitcher-Valentine-Gear-Cube-Black-Body-NS-CB4121) | LanLan Geary Cube |
| Dioctipoid 1.0 and 2.0, LanLan and QiYi FTO | Face-Turning Octahedron |
| Impossiball, [VeryPuzzle Corner Only Megaminx](https://www.hknowstore.com/locale/en-US/product/Very-Puzzle-Corner-Only-Megaminx-D5A1-DIY-Box-Kit-72-NS-CB4726) | Kilominx |
| [VeryPuzzle #80](https://www.hknowstore.com/locale/en-US/product/VP-Dodecahedral-Icosahedral--Rhombic-Triacontahedral-V1.0-DIY-Box-Kit-80-195mm-Dia.-NS-CB5454) (62 axes) | VeryPuzzle Truncated Icosidodecahedron |
| [VeryPuzzle Megaminx Ball V1.0](https://www.hknowstore.com/locale/en-US/product/Very-Puzzle-Megaminx-Ball-V1.0-DIY-Box-Kit-59-NS-CB4709) | Ahsoka Megaminx Ball |
| [VeryPuzzle Icosahedron V1.0](https://www.hknowstore.com/locale/en-US/product/Very-Puzzle-Icosahedron-V1.0-DIY-Box-Kit-66-NS-CB4727), Rhombic Triacontahedron V1.0 | Face-turning icosahedra, edge-turning dodecahedra |
| [Crazy 3×3 Advance](https://www.hknowstore.com/locale/en-US/product/Crazy-3x3x3-Advance-II-4-Center-Locking-Black-Body-NS-CB5230), Crazy Tetrahedron Advance, Super Crazy 3×3, Full Function Crazy Megaminx | The planets and full-function crazy puzzles |
| [Master Axis Cube (AJ)](https://www.hknowstore.com/item.aspx?corpname=nowstore&itemid=e68d4511-8b11-407f-a87f-c9ea77f4c07b), Duo Axis (AJ), Ghost Square-1 (AJ, Ge, Manqube) | 4×4 Axis Cube, mf8 Duo Axis, Kanyon Ghost Square-1 |
| WitEden SQ224 | 2×2×4 |
| Master Pyramorphinx, Royal Pyraminx, Meffert's 14-face Skewb | Megamorphix, 6-layer Pyraminx, Tetrakaidecahedron |
| CT 3×3×3 bandages (3-Slices, Bicube, Fuse, 2-Bar4, Bandaged 3) | CubeTwist Bandaged Kit, which can take any pattern; they could become ready-made patterns of it |
| [Oskar's Treasure Chest](https://www.hknowstore.com/locale/en-US/Item.aspx?itemid=9CE61E2F-8190-4441-B776-EB2FB4C9B0A1), Respect Cube, Escher Cube, Birch Beam Cube | 3×3×3 (a box inside, or other pictures) |
| [Tony Mini 5×5 Ball](https://www.hknowstore.com/locale/en-US/item.aspx?corpname=nowstore&itemid=5a509b81-e3a6-4e8f-b56b-ecd1baa90de6) | 5×5×5 in a round body |
| Pillow Pyraminx Star 2×2 | Pyraminx Star 2×2 |

**A size or detail away from one in the app:** [2×2×30](https://www.hknowstore.com/locale/en-US/product/2%C3%972%C3%9730-Cube-Black-Body-Ge-mod-NS-CB5827), 3×3×9 Roadblock I and II, 3×3×5 Siamese Mirror, Quadruple Cube, Horror Mirror 4×4 and 5×5,
Mirror Camouflage 2×2×3, 2×3×3, 3×3×3 and 3×3×4, Sydney Opera House 4×4 V2 (V1 in other colours).

**Dropped by choice before, for TheCubicle:** Void Cubes (here also the Void Bicube and Holey Skewb), O2 Cube, Babylon Tower, Cracked Egg, Vladi's Seeds.

**No twisty puzzle:** clock calendars, sudoku and picture cubes, keyrings, animal heads, magnetic shape-shifting boxes, steel-ball mazes, sliding balls, Rubik's Orbit and Cage,
snakes, metal puzzles, spinners, timers, spare parts and stickers.
