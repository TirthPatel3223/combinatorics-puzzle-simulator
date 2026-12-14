# Twisty puzzles: 3D simulators

Interactive 3D recreations of real twisty puzzles in the browser (three.js). Pick a puzzle from the bar above the 3D view:

| Tab | Puzzle | What makes it special |
|---|---|---|
| **Tangram Cube Extreme** | DaYan Tangram Cube Extreme (design by Daqing Bao) | 60° corner turns that shape-shift, edge flips |
| **Tangram Cube** | The original DaYan Tangram Cube | 120° corner turns and edge flips; always stays a cube |
| **Curvy Copter Plus** | Meffert's Curvy Copter Plus | Split X-pieces: small "inner corner" triangles swap with corners; real bandaging |
| **Curvy Copter** | Meffert's Curvy Copter (design by Tom van der Zanden) | Curved (conical) cuts, 12 edges turning 180°, jumbling |
| **Maltese Gear Cube** | Meffert's Maltese Gear Cube (design by Oskar van Deventer) | 90° face turns gear the middle layer 45°: centres and edges trade places, 24 gears spin and tilt |
| **David's Gear Cube** | Meffert's David's Gear Cube (David Tzur & Oskar van Deventer) | 2×2×2 face turns (`U`, `F`, `L`) plus a 9:12 corner gear turn (`G`) driving all 8 corners 120° and 6 face centres 90° |
| **CrazyBad 4×4×5** | Calvin's CrazyBad 4×4×5 Cuboid (Dan Fast / CrazyBadCuber, on TomZ's 4×4×6 mechanism) | Center-shifted 4×4×5 cuboid: rotating a 4×5 side face swings the 5th top layer out of the puzzle and dynamically bandages `U` / `2U` |
| **Carl's Bubbloid 5×5×4** | Calvin's Puzzle Bubbloid (design by Carl Hoff) | Corner-turning cuboid with spherical cuts: 8 corners turn 120°, 60 moving pieces, never jumbles |
| **Carl's Bubbloid 4×4×5** | Calvin's Puzzle Bubbloid (Carl Hoff's Bubbloid 122) | Corner-turning cuboid with spherical cuts: 8 corners turn 120°, 52 moving pieces, never jumbles |
| **Square-1** | Square-1 (also Back to Square One, Cube 21) | Shape-shifting cube of 30° and 60° pieces with a split middle layer, and WCA random-state scrambles |
| **LanLan Mosaic Cube** | LanLan Mosaic Cube (also sold as the Curvy Mosaic Cube) | Corner-turning cube with two spherical cut depths per corner, 52 moving pieces, never jumbles |
| **MF8 Elite Skewb Cube** | mf8 Elite Skewb (design by Andrew Cormier) | Corner-turning cube with three flat cuts on each of 4 axes, 150 stickers, half / slice / outer turns, never jumbles |
| **MF8 Twins Skewb** | mf8 Twins Cube, Skewb version (design by Mr. Fok) | Jumbling edge turns and skewb half turns, 152 pieces; one extra cut halves the middle edge pieces; shape-shifts |
| **LimCube Skewby Copter Extreme** | LimCube Skewby Copter Extreme (Morpho Aureola, design by Guan Yang) | Jumbling shallow-cone edge turns and skewb half turns, 134 pieces with a small centre square on every face; shape-shifts |
| **YuXin Multi-Skewb Cube** | YuXin Multi Cube (design by Grégoire Pfennig) | A Master Skewb shell with windows onto a ball that turns with it but is cut differently, 58 moving pieces |
| **MF8 Grilles II** | MF8 Grilles Cube II (also sold as Window Grilles II, design by Mr. Fok) | A 3×3 whose corners also turn, at two curved depths; 98 pieces, 29 stickers per face |
| **LanLan Andromeda Cube** | LanLan Andromeda Cube (design by David Pitcher) | 24 snub-cube axes cut by spheres, 116 moving pieces; jumbling only, with real blocking |
| **Galaxy Hexastar Prism** | Galaxy Puzzle Hexastar Prism (design by Wei-Chen Guo, 2025) | Hexagonal prism, 206 pieces, 29 stickers per side face: three 60° layers plus 12 tilted halves that turn to jumbling stops (98.21°, 147.80°, 180°) (see [`docs/hexastar-prism.md`](docs/hexastar-prism.md)) |
| **MF8 DeCETH Cube** | MF8 DeCETH Cube (design by Grégoire Pfennig) | 12 edges cut much deeper than a Helicopter Cube, 98 pieces, 180° turns, jumbling and middle slices |
| **MF8 Quantum Cube V4** | MF8 Quantum Cube V4 (`Quantum Air V4`, `mf8-6-221`) | 251-piece 18-axis hybrid (6 faces 45° + 12 edges jumbling ±70.53°/±90°/±109.47°/180°, chiral D₂ Central-X cuts, 28 shapes/face) and two-stage animated scramble |
| **Cuboids** | Full Cuboid Family Gallery (68 models across 8 families, including the Extended 3×5×7, WitEden 3×3×10–17 I/II, Cube4You Roadblock V1/V2, Camouflage, and Calvin's 3×3×5 Multi-Cap Extensions) | Every major cuboid type: Ideal Cubes & Floppies (`1×1×2`–`1×7×7` & Super Floppy), Dominoes & Camouflage, `2×2×3`–`2×2×7`, `3×3×4`–`3×3×17` (Proportional, Cubic, Split-Center, Rotated-Mid), `4×4×5`–`4×4×6`, Bricks (`2×3×4`, `2×3×5`, `3×4×5`, `4×5×6`, `2×4×6`, **Extended `3×5×7`**), Center-Shifted iCubes, Roadblock V1/V2, and `3×3×5` Multi-Cap Mods (`L`, `T`, `Trio`, `Crossoid`, `Temple`, `Cross`) |

**Live site:** https://tirthpatel3223.github.io/combinatorics-puzzle-simulator/

## Tangram Cube

- **Real cut geometry.** Every piece is generated from the puzzle's actual cut planes. The cut depth was measured from a photo of a real puzzle: 11 shapes per face, 44 visible pieces.
- **Real moves.** The two corner layers turn in 60° steps (120° on the original) and the three edges flip 180°.
- **Shape-shifting.** A 60° corner turn pushes pieces out of the cube outline, exactly as on the physical puzzle.
- **Views.** Corner, Face-on and Edge, like the other puzzles. The Corner view faces the turning corner, and the Edge view faces a flip edge.

See [`docs/tangram-cube.md`](docs/tangram-cube.md).

## Curvy Copter and Curvy Copter Plus

- **Real curved cuts.**
  - Every cut is a cone tilted 32° from the Helicopter Cube's flat cut. Meffert's own description gives this angle, and a fit to a photo of a real puzzle gave 32.5°.
  - The pieces are built with exact mesh booleans (manifold-3d, WebAssembly).
  - **Rounded edges**, like the Tangram's bevels: a rolling ball of 0.55 mm rounds every edge on the outside and 0.3 mm every edge between two cuts (seen mid-turn and when jumbled).
- **Every move the real puzzle allows, and only those.**
  - **180° turns.** Plus jumbling turns to the stops where cuts realign: 70.53° (arccos 1/3), 109.47° and 180°.
  - **Shape-shifting and jumbling.** Corners can end up standing proud in small-triangle slots, triangles sink into corner holes, and petals flip.
  - **Bandaging.** Each turn is swept against the real 3D piece shapes. A turn that would make pieces collide is refused, and the pieces in the way glow red.
- **Controls.**
  - A *180° / Jumble* mode switch, on Jumble when the page opens. In Jumble mode a click turns to the next stop; Shift-click goes anticlockwise.
  - Keys `Q W E R` / `A S D F` / `Z X C V` for the three rows of edges, `J` to toggle Jumble, and `Ctrl+Z` / `Ctrl+Y` to undo and redo.
- **Scramble.** 180° turns, then shape-preserving algorithms in random orientations mixed with 180° turns, then real jumbling. On the Plus these are the user's corner-swap combo and triangle-splitting algorithm, then their shape-shifting algorithm twice, then 15 random jumble stops and 180° turns.

See [`docs/curvy-copter.md`](docs/curvy-copter.md) for the research, the photo fit, the bandaging model and the sources.

## Maltese Gear Cube

- **Real gearing.**
  - A 90° face turn drives the middle layer 45°.
  - That layer's 8 gears each spin three quarters of a turn (270°), counterclockwise as seen from outside (checked on the real puzzle), in step with the face, from the start of the turn to the end.
  - A face needs 8 quarter turns to come back.
- **Mixup and shape-shifting.**
  - Centres and edges share one set of slots.
  - An edge in a centre slot stands 11 mm proud; a centre in an edge slot sinks.
  - Edges can sit turned 90° in their own slots.
  - Each gear is flush in only one of its four orientations, tilting 31° or 45° in the others.
- **Geometry from the user's puzzle.**
  - Gear axes 22.5° off the face normals; star and gear outlines traced from photos.
  - Bevelled edges and hollow, see-through vertices.
  - 60 mm, with the edge-piece profile measured.
- **Exact engine.** Pieces have discrete poses (slot + quarter turns), cross-checked against more than 5,000 macros from the user's own puzzle model.

See [`docs/maltese-gear-cube.md`](docs/maltese-gear-cube.md).

## David's Gear Cube

- **2×2×2 + 9:12 bevel-gear hybrid.**
  - Eight octants, each holding 1 corner gear (9 teeth around its 3-fold body diagonal), 3 face-centre gear sectors (4 sectors per face form a 12-tooth centre gear), and 3 half-edge posts (pairs of rectangular bar stickers `||` at the midpoints of the 12 cube edges).
  - Keeping the `DBR` reference corner fixed preserves perspective during scrambles and solves, leaving the three active 90° face turns `U`, `F` and `L`.
  - The corner gear turn `G` / `G'` (triggered by clicking the opposite control corners `UFL` or `DBR`, or pressing `G`) leaves the 8 octant frames (edge bars) stationary, rotates all 8 corner gears 120° in place, and drives all 6 face-centre gears 90° in the opposite sense.
- **Geometry from reference photography and spherical bevel-gear kinematics.**
  - Conical 9-tooth corner gears and 12-tooth centre sectors fitted to a $D_4$-rectified photo of Meffert's David's Gear Cube, with rolling-ball fillets on every outer crease and zero overlap at rest or mid-turn.
  - Verified against Martywolfman's centre-swapping algorithms `(F G F' G' L2) (G F G' F' L2)` and `(G' F' G F L2) (F' G' F G L2)`.

See [`docs/davids-gear-cube.md`](docs/davids-gear-cube.md).

## CrazyBad 4×4×5 Cuboid (Center-Shifted)

- **Center-shifted 4×4×6 minus one outer layer.**
  - Built on a 4×4×4 Rubik's Revenge core (`56` pieces, always free across all 12 slices) plus `16` extended cap pieces on the 5th top layer (`72` pieces, `112` stickers).
  - The four 4×5 side axes pass through the 4×4×4 core centre (between layers 2 and 3), so `R2` pushes the top layer out below the bottom plane and `R` (90°) swings it out the back face, fully shape-shifting the puzzle.
- **Dynamic bandaging.**
  - `U` (the 5th cap layer alone) and `2U` (2nd layer from top alone) are unlocked only when all 16 cap pieces sit on `+Y` forming a complete 4×4 circular track; moving even 1 cap off top bandages `U` and `2U` while leaving `Uw` and all core slices free.
  - Gathering all 16 caps onto any other face (`D`, `R`, `L`, `F`, `B`) unlocks that face's cap layer (`Dc`, `Rc`, `Lc`, `Fc`, `Bc`).

See [`docs/crazybad-4x4x5.md`](docs/crazybad-4x4x5.md).

## Carl's Bubbloid 5×5×4

- **Geometry.** Every cut is a sphere of radius 2+√2 around a box vertex; the box is (S+1) × S × (S+1) with S = 2(1+√2). 61 pieces, 134 stickers, checked against photos by overlaying the app's own meshes.
- **Moves.** A corner is named by its faces (`UFR`, `DBL`, …) and turns clockwise seen from that corner; `'` turns it back. Click a piece, use the buttons, or keys `1`–`8`.
- **Scramble.** 300 random turns from solved, all listed and played; fewer leave the position visibly non-random.
- **Views.** Corner, Top, Front and Edge.

See [`docs/bubbloid-5x5x4.md`](docs/bubbloid-5x5x4.md).

## Carl's Bubbloid 4×4×5

- **Geometry.** The same spherical cut (radius 2+√2) around the eight vertices of an S × (S+1) × S box, S = 2(1+√2), so the 4×4 faces are top and bottom. The four corners of a 4×4 face share one turning cube, so a turn also carries cuts that no box vertex sits on. 53 pieces (4 shapes), 116 stickers, derived exactly from the turns.
- **Moves.** Same notation and controls as the 5×5×4: `UFR`, `DBL`, …, `'` turns back, keys `1`–`8`.
- **Scramble.** 200 random turns from solved, all listed and played (the group has order 3⁸·(8!/2)²·(14!/2)² ≈ 5.1 × 10³³).
- **Views.** Corner, Top, Front and Edge.

See [`docs/bubbloid-4x4x5.md`](docs/bubbloid-4x4x5.md).

## Square-1

- **Two moves.** Turn the top or bottom layer in 30° steps, and flip the half right of the slice, which is blocked while a corner lies across it. Slicing a layer that is not square changes the cube's shape.
- **Measured.** A 15° slice, a middle layer thinner than the other two, checked by laying the app's meshes over three photos of a real one, including a slice caught half way.
- **Scramble.** Random state, as the WCA does it: a two-phase solver, and every move listed in `(x,y)/` notation and played.

See [`docs/square-1.md`](docs/square-1.md).

## LanLan Mosaic Cube

- **Geometry.** Two spheres centred on each cube corner: radius half an edge cuts the tip, radius √2 half-edges cuts deep. 52 moving pieces, 96 stickers, checked against photos by overlaying the app's own meshes (sticker Dice 0.89–0.94).
- **Moves.** Click a corner piece to twist its tip, any other piece to turn the nearest corner deep. Keys `1`–`8` turn deep and `Q`–`I` turn tips.
- **Scramble.** 120 random turns from solved, all listed and played.

See [`docs/lanlan-mosaic-cube.md`](docs/lanlan-mosaic-cube.md).

## MF8 Twins Skewb

Twelve jumbling edges (as on the Curvy Copter Plus) and eight skewb halves, every cut through the centre.
The twins cut lines up with a skewb cut when an edge is turned 54.7° or 125.3°, and a skewb turn stopped
half way (60°) still lets edges turn. Checked by laying the 3D model over three photos (Dice 0.89 to 0.91).

See [`docs/mf8-twins-skewb.md`](docs/mf8-twins-skewb.md).

## LimCube Skewby Copter Extreme

Twelve jumbling edges with shallow 37.5° cuts (so each face keeps a small centre square) and eight skewb
halves, every cut through the centre; a twin cut halves the middle edge pieces. The cuts were fitted to museum
photos by least squares, not taken from a sibling puzzle. Checked by laying the 3D model over a near face-on
museum photo (Dice 0.895).

See [`docs/limcube-skewby-copter-extreme.md`](docs/limcube-skewby-copter-extreme.md).

## MF8 Elite Skewb Cube

- **Geometry.** Three flat cuts across each body diagonal, at ±0.5 half-edges and through the centre. 156 pieces, 150 stickers, checked by overlaying the app's own meshes on photos (sticker Dice 0.89–0.97), and a real puzzle's photographed position reproduced exactly with two turns.
- **Moves.** Pick a depth (half, slice or outer), then click a sticker or a corner button. Keys `1`–`8` turn halves, `Q`–`I` outer layers, `A`–`K` slices.
- **Scramble.** 100 random turns from solved, all listed and played.

See [`docs/mf8-elite-skewb-cube.md`](docs/mf8-elite-skewb-cube.md).

## YuXin Multi-Skewb Cube

- **A puzzle inside a puzzle.** The shell is cut like a Master Skewb and every face has a window onto a ball cut by cones. The 12 edges belong to both. 58 moving pieces, 132 stickers.
- **Moves.** Eight corners turn 120°; nothing jumbles or blocks. Click a sticker, on the shell or on the ball, or press `1`–`8` (Shift reverses).
- **Scramble.** 80 random turns from solved, all listed and played.

See [`docs/yuxin-multi-skewb-cube.md`](docs/yuxin-multi-skewb-cube.md).

## MF8 Grilles II

- **Cuts fitted to photos.** Face slabs at half the edge distance and two spheres per corner, checked by laying the app's meshes over seven faces of real puzzles (face-on sticker Dice 0.89–0.94) and over a photo taken after a corner turn.
- **Moves.** Face turns, deep corner turns (`UFR`) and tip turns (`ufr`). Click a piece to turn the nearest face or corner.
- **Scramble.** 176 turns: random turns with the solvers' own algorithms mixed in, every one listed and played.

See [`docs/mf8-grilles-2.md`](docs/mf8-grilles-2.md).

## LanLan Andromeda Cube

- **Cuts fitted to photos.** 24 spheres on the axes of a snub cube, checked face-on against the real puzzle (mean sticker Dice 0.91); the pieces a turn carries match a photo with a cap turned.
- **Only the moves the real puzzle allows.** An axis is blocked while a piece lies across its cut; the pieces in the way glow red.
- **Controls.** Choose a stop (`1`, `2`, `3` or the in-between `✱`), then click a piece or an axis button. Shift-click turns the other way.
- **Scramble.** Done as on the real puzzle: dozens of three-piece cycles that keep the cube shape, then jumbling commutators and loose turns. The app has no solver.

See [`docs/andromeda-cube.md`](docs/andromeda-cube.md).

## MF8 DeCETH Cube

- **Flat cuts fitted to photos.** 12 planes at half the edge distance, 21 stickers per face, checked by laying the app's meshes over four photos of the real puzzle (face-on sticker Dice 0.94–0.96).
- **180° turns, jumbling and middle slices.** A turn is blocked while a piece lies across its cut; the pieces in the way glow red.
- **Scramble.** 80 or 81 random 180° turns, as solvers mix the real one, all animated; an optional jumble scramble also shape-shifts it.

See [`docs/deceth-cube.md`](docs/deceth-cube.md).

## LanLan Master Clover Cube

- **Cuts fitted to photos.** Two spheres on each of the 12 edges, checked by laying the app's meshes over four faces of the real puzzle (sticker Dice 0.91–0.93; wrong radii score clearly lower).
- **Outer, wide and jumbling turns.** 180° keeps the cube shape; jumbling to 70.5° or 109.5° shifts it. A turn is blocked while a piece lies across its cut.
- **Controls.** Click a triangle or petal for the outer layer, a centre for the wide turn; `W` switches Outer/Wide and `J` switches 180°/Jumble.
- **Scramble.** Done as on the real puzzle: 180° mixing, then jumble swaps that cross piece orbits, then loose jumbles. Every move is listed and played. The app has no solver.

See [`docs/lanlan-master-clover-cube.md`](docs/lanlan-master-clover-cube.md).

## Cuboids Gallery (68 Models)

- **All 8 cuboid families in one seamless interactive gallery (`?puzzle=cuboids&cuboid=<id>`), accessible from the searchable Puzzle Library switcher (`/` or `Ctrl+K`):**
  - **Bricks & Ultimate Shape-Shifters:** **Extended `3×5×7` (Cube Corners)** (`[3,1,3] × [3,1,1,1,3] × [3,1,1,1,1,1,3]`, `7×9×11` with exact `3×3×3` cube corners and real-time AABB straddle bandaging), **Calvin's Flat `2×4×6`** (`[1,1,1,1] × [1⁶] × [2,2]` on TomZ's `4×4×6` core with straddle & cap bandaging), `2×3×4`, **Maass `2×3×5`**, `3×4×5`, and `4×5×6`.
  - **`2×2×N` Towers:** `2×2×3`, `2×2×4` (Rubik's Tower), `2×2×5`, `2×2×6`, `2×2×7`.
  - **`3×3×N` Towers:** `3×3×4`, `3×3×5` (Proportional & Cubic), `3×3×6`, `3×3×7` (Proportional & Cubic), `3×3×8`, `3×3×9` (Proportional, Cubic I & **WitEden II Split Centers**), and **WitEden `3×3×10`, `3×3×11`, `3×3×13`, `3×3×15`, `3×3×17` Type I & Type II (Rotated Middle)**.
  - **`4×4×N` Cuboids:** `4×4×5` (Ayi Centered), `4×4×6` (TomZ).
  - **Floppies & Ideal Cubes:** **Calvin's Ideal `1×1×2` & `1×1×3`**, `1×2×3`, `2×2×1`, `1×3×3` Floppy, `1×3×3` Super Floppy (90° shape-shifting), `1×4×4`, `1×5×5`, **ZePuzzles `1×6×6` & `1×7×7`**.
  - **Dominoes & Flats:** `3×3×2` (Rubik's Domino), `4×4×2`, **WitEden `4×4×2` Camouflage**, `4×4×3`, `5×5×3` (Kanyon shape-shifting), `5×5×4` (Ayi).
  - **Center-Shifted (iCubes):** `2×2×3` Asymmetric, `2×2×5` Shifted, **WitEden `2×2×6 II` (+1)**, **WitEden `2×2×7` Shifted**, **WitEden `3×3×2` Camouflage**, `3×3×4` i-Cube, `3×3×5 II` (2-layer shifted), `3×3×6 II`, `4×4×5` CrazyBad.
  - **`3×3×5` Mods & Roadblock:** **Cube4You Roadblock `3×3×5` & `3×3×7` V1 & V2**, plus **Calvin's `3×3×5` L-Cube, T-Cube, Trio Cube, Crossoid (X-Cube), Temple Cube, and 6-Arm Cross Cube**.
- **Authentic multi-phase algorithmic scrambling:** uses cuboid-preserving piece-swap algorithms `(R2 U R2 U' R2)`, full-orbit cap J-swaps `(R2 D R2 D2 F2 D R2)`, 4×4 inner wing/center swaps, and `Aa`-perm 3-corner cycles for center-shifted iCubes, split-center & roadblock-unlocking sequences (`F B' 2R2 F' B`, `R2 L2 F2 B2`, C4 pinwheel & rotated-middle unlocks), multi-cap transfer conjugates for Calvin's `3×3×5` extensions, Kevin Sadler's 3-stage `180° → 90° Y-swap → shape-shift` scramble for Calvin's Flat `2×4×6`, and axis-crossing orbit-exchange conjugates `(F B' U2 F' B)` for Extended `3×5×7` & Cubic `3×3×N` before shape-shifting.

See [`docs/cuboids.md`](docs/cuboids.md).

## Common controls

- **Free rotation, anywhere over the puzzle area** (everything except the side panel). There are no angle limits; it rolls over in any direction.
  - Two-finger trackpad swipe, or click-drag / one-finger drag, rotates (a quick flick keeps it spinning briefly).
  - Two-finger touch: move to rotate, pinch to zoom.
  - Trackpad pinch or `Ctrl` + mouse wheel zooms.
- **Click to turn.** Click a piece to turn its highlighted part. Shift-click or right-click turns the other way.
- **Undo/redo, move history, algorithm input and scramble.**
- **Light and dark themes.** Light by default; the button in the top-left corner switches (and remembers the choice).

## Notation

**Tangram Cube.** Hold the puzzle with one turning corner straight up (the corner facing you in the *Corner* view).

| Move | Meaning |
|---|---|
| `U`, `U'`, `U2`, `U2'`, `U3` | Top corner layer, clockwise seen from the top corner. Extreme: 60° per step. Original: 120° (`U`, `U'`). |
| `D`, `D'`, … | Bottom corner layer, clockwise seen from the bottom corner. |
| `F`, `R`, `L` | 180° flips of the front, right-back and left-back edges (self-inverse). |

**Curvy Copter / Plus.** Edges are named by their two faces: `UF UR UB UL FR FL BR BL DF DR DB DL`.

| Move | Meaning |
|---|---|
| `UF` | Turn the UF edge 180°. |
| `UF+` | Turn UF clockwise (seen from outside, looking at the edge) to its next jumble stop. |
| `UF-` | Turn UF anticlockwise to its next stop. |

Example: `UL- FR- UF FR+ UL+` jumbles pieces between orbits and returns a flush cube.

**Maltese Gear Cube.** Faces `U D F B L R`, white on top and green in front.

| Move | Meaning |
|---|---|
| `U` | Top face 90° clockwise seen from above; the middle layer follows 45° and its gears spin. |
| `U'` | Counterclockwise. |
| `U2`, `U2'` | Two quarter turns. They differ: the middle layer ends 90° one way or the other. |
| `U4` | Turns the middle layer half way round and leaves everything flush (`U8` = a full cycle). |

Keys `U D F B L R` turn faces, and `Shift` gives the counterclockwise turn.

**David's Gear Cube.** Active faces `U F L` (the `DBR` reference corner is kept fixed), plus the corner gear turn `G`.

| Move | Meaning |
|---|---|
| `U`, `F`, `L` | 90° clockwise turn of that 2×2×2 half-cube (seen from outside the face); order 4. |
| `G`, `G'` | Corner gear turn (click `UFL` or `DBR` corner): all 8 corners 120° CW/CCW (seen from outside each corner), all 6 face centres 90° CCW/CW (seen from outside each face), edge bars stationary; order 12 (`G3` restores corners, `G4` restores centres). |

Keys `U F L G` trigger moves, and `Shift` gives the `'` turn.

**MF8 DeCETH Cube.** The same edge names as the Curvy Copter.

| Move | Meaning |
|---|---|
| `UF` | Turn the part beyond the UF cut 180°. |
| `UF+`, `UF-` | To the next jumble stop, clockwise or anticlockwise seen from outside the edge. |
| `UF&2` | The middle slice under UF. |

**LanLan Andromeda Cube.** An axis is a face and a quadrant of that face (`Ufr` = Up face, front right).

| Move | Meaning |
|---|---|
| `Ufr`, `Ufr'` | Clockwise (seen from outside) or anticlockwise to stop 1. |
| `Ufr2`, `Ufr3` | To stop 2 or 3. |
| `Ufr*` | To the in-between stop. |

**MF8 Twins Skewb.** `UF` turns an edge 180° and `UFR` / `UFR'` a half 120°. `UF+` / `UF-` go to the next stop,
and a number picks a stop (`UF+55`, `UFR+60`).

**LimCube Skewby Copter Extreme.** Same notation as the Twins Skewb: `UF` turns an edge 180°, `UFR` / `UFR'` a half 120°,
`UF+` / `UF-` go to the next stop and a number picks one (`UF+55`, `UF+71`, `UFR+60`).

**MF8 Elite Skewb Cube.** A corner is named by its faces and turns 120°, clockwise as seen from it.

| Move | Meaning |
|---|---|
| `UFR`, `UFR'` | The corner's half of the cube (the plain Skewb turn). |
| `ufr` | Its outer layer only. |
| `2UFR` | The slice between them, alone. |

**Square-1.** WCA notation; keys `U`/`D` turn a layer to the next cut, `E`/`C` by 30° (Shift reverses), `S` slices.

| Move | Meaning |
|---|---|
| `(x,y)` | Top x and bottom y steps of 30°, each clockwise seen from its own face. |
| `/` | Flip the half right of the slice by 180°. |

**LanLan Mosaic Cube.** A corner is named by its faces; capitals turn deep, lowercase turns only the tip.

| Move | Meaning |
|---|---|
| `UFR`, `UFR'` | Deep turn, 120° clockwise (seen from that corner) or anticlockwise. |
| `ufr`, `ufr'` | The corner tip alone. |

**YuXin Multi-Skewb Cube.** A corner is named by its faces.

| Move | Meaning |
|---|---|
| `UFR`, `UFR'` | 120° clockwise (seen from that corner) or anticlockwise, shell and ball together. |

**MF8 Grilles II.** Faces are `U D F B R L`; a corner is named by its faces.

| Move | Meaning |
|---|---|
| `R`, `R'`, `R2` | Face turn, clockwise seen from that face, anticlockwise, or half. |
| `UFR`, `UFR'` | Deep corner turn, 120° clockwise (seen from that corner) or anticlockwise. |
| `ufr`, `ufr'` | The corner tip alone. `UFR ufr'` turns only the ring between the two cuts. |
| `(…)3`, `[X, Y]` | Repeat; commutator `X Y X' Y'`. |

## Credits

Every puzzle here belongs to its designer and producer. This project rebuilds them from photos and published descriptions so they can be explored in the browser. Please support the creators by buying the real puzzles.

| Puzzle | Designer | Producer |
|---|---|---|
| Tangram Cube Extreme, Tangram Cube | Daqing Bao | DaYan |
| Curvy Copter, Curvy Copter Plus | [Tom van der Zanden](https://www.tomvanderzanden.nl/) (2010) | [Meffert's](https://www.mefferts.com/) |
| Maltese Gear Cube | [Oskar van Deventer](https://oskarvandeventer.nl/) (2013) | [Meffert's](https://www.mefferts.com/) |
| David's Gear Cube | Conceived by David Tzur (Alex Polonsky), engineered by [Oskar van Deventer](https://oskarvandeventer.nl/) (2012) | [Meffert's](https://www.mefferts.com/) |
| CrazyBad 4×4×5 Cuboid | Dan Fast (CrazyBadCuber), on [Tom van der Zanden](https://www.tomvanderzanden.nl/)'s 4×4×6 mechanism | Calvin's Puzzle (2018) |
| MF8 Grilles II | Mr. Fok (2018) | MF8 |
| LanLan Andromeda Cube | David Pitcher (2017) | LanLan |
| Galaxy Hexastar Prism | Wei-Chen Guo (2025) | Galaxy Puzzle |
| Square-1 | Karel Hršel and Vojtěch Kopský (about 1990) | Many makers |
| MF8 Elite Skewb Cube | Andrew Cormier (2009) | MF8 (2018) |
| MF8 Twins Skewb | Mr. Fok (2019) | MF8 (2019) |
| LimCube Skewby Copter Extreme | Guan Yang (2019) | LimCube (2019) |
| LanLan Mosaic Cube | Not named by the sources used | LanLan |
| YuXin Multi-Skewb Cube | Grégoire Pfennig (2014), from an idea by Brandon Enright | YuXin (2017) |
| DeCETH Cube | Grégoire Pfennig (2012) | MF8 (2024) |

This is an unofficial fan project. It is not affiliated with or endorsed by DaYan, Meffert's, Calvin's Puzzle, LanLan, YuXin or the puzzle designers, and it uses no logos or official artwork. Puzzle names and trademarks belong to their owners.

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # engine, notation, history, animator and mesh tests
npm run build      # type-check + production build into dist/
```

URL options:
- `?puzzle=tangram-cube`, `?puzzle=curvy-copter`, `?puzzle=curvy-copter-plus` or `?puzzle=maltese-gear-cube` opens that tab (no parameter: the Tangram Cube Extreme). Older links (`?variant=original`, `?puzzle=tangram`) still work.
- `?theme=dark` or `?theme=light` sets the theme without saving it, for embedding. An embedding page can also switch it later by posting `{ type: 'theme', theme: 'dark' }` to the frame.
- `?s=0.315` overrides the Tangram cut fraction, for calibration.
- `?round=0` builds the Curvy and Maltese pieces with sharp edges, for comparison.

## Project layout

```
src/main.ts      bootstrap: theme toggle, then the app for the selected tab (lazily loaded)
src/apps/        the Tangram app (Extreme and original)
src/puzzle/      Tangram engine: cut planes, convex cells, rotation group, moves, state; generic undo history
src/render/      shared stage, gestures, rolling-ball fillets, and the Tangram's meshes, animator, picking, labels
src/ui/          puzzle selector, the Tangram panel and keyboard
src/curvy/       Curvy Copter engine (cones, pieces, legality, jumble stops, notation, scramble),
                 render/ (manifold-3d meshes and fillets, animator, picking, labels) and ui/ (panel, keyboard)
src/andromeda/   LanLan Andromeda Cube engine (24 axes, ball-cut pieces, legality, stops, notation, scramble),
                 render/ (manifold-3d meshes, animator, picking, labels) and ui/ (panel, keyboard)
src/mosaic/      LanLan Mosaic Cube engine (ball-cut pieces, tip and deep turns, notation, scramble), render/ and ui/
src/eliteskewb/  MF8 Elite Skewb engine (flat-cut convex pieces, three turn depths, notation, scramble), render/ and ui/
src/twinsskewb/  MF8 Twins Skewb engine (spherical regions, jumble stops, notation, algorithm scramble), render/ and ui/
src/skewbyextreme/  LimCube Skewby Copter Extreme engine (Twins engine with fitted 37.5° cones and centre squares), render/ and ui/
src/square1/     Square-1 engine (two 12-slot rings, WCA notation, two-phase random-state scrambler), render/ and ui/
tools/square1/   camera fit and render-over-photo layover check
src/multiskewb/  YuXin Multi-Skewb Cube engine (shell and inner ball, corner turns, notation, scramble), render/ and ui/
src/grilles2/    MF8 Grilles II engine (face-slab and corner-sphere cells, tip and deep turns, notation, scramble), render/ and ui/
src/maltese/     Maltese Gear Cube engine (slots and frames, exact move tables, state, notation, scramble),
                 photo-fitted star sketch and traced gear outline, render/ (manifold-3d cone-shaped piece
                 solids on a hollow core, rounded edges, animator with gear spin, picking, labels) and ui/
src/david/       David's Gear Cube engine (8 octants, 24-element CUBE_GROUP poses, U/F/L + G move tables,
                 state, notation, scramble), fitted 12-tooth centre and 9-tooth corner sketches, render/ and ui/
src/crazybad/    CrazyBad 4×4×5 Cuboid engine (72 pieces, 24-element CUBE_GROUP exact grid poses, dynamic cap
                 bandaging, 2-phase scramble, cuboid notation), rounded cubie & sticker meshes, render/ and ui/
src/quantum4/    MF8 Quantum Cube V4 engine (251 pieces, 18-axis + chiral D₂ Central-X cuts, interned SO(3) poses,
                 exact octahedral jumbling, two-stage scramble), CSG bevel meshes, animator, render/ and ui/
src/cuboids/     Unified 68-cuboid gallery engine (exact integer Box6 AABBs, CUBE_GROUP, parity/cap/straddle/
                 connectivity mechanics, dynamic notation & scrambles), generalized rounded-prism renderer & ui/
tools/maltese/   sticker tools (Python): the star fit to a top-down photo, and the gear traced from a drawing
tools/david/     sticker fitter and clearance checker (Python) for David's Gear Cube
tools/grilles2/  photo fit and render-over-photo layover (Python and Vitest) for the MF8 Grilles II
tools/favicons/  renders each puzzle's scrambled face from its real meshes and traces it into public/favicons/
tests/           Vitest suites (tests/curvy/ and tests/maltese/ for those puzzles)
docs/            research notes and the reusable puzzle-app playbook
.github/         GitHub Pages deployment workflow
```

## Deploy (GitHub Pages)

Every push to `main` runs `.github/workflows/deploy.yml`. It installs the dependencies, runs the tests, builds `dist/` and publishes it to GitHub Pages; the repository's Pages source is set to **GitHub Actions**.

The build uses relative asset paths (`base: './'` in `vite.config.ts`), so the same `dist/` also works from any static host or sub-folder.
