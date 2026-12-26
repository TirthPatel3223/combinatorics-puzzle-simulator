# AJ Bauhinia Dodecahedron II

Interactive 3D simulator at `?puzzle=aj-bauhinia-dodecahedron-ii` (library group *Corner-Turning Dodecahedra*). Code in
`src/bauhinia2/`, tests in `tests/bauhinia2/`, fitting, layover and solver tools in `tools/bauhinia2/`.

## 1. The real puzzle

| Fact | Source |
| --- | --- |
| Edge 40 mm, 90 mm high, 330 g; "slightly different cuts that allow corner pieces to appear" | [CubeIn](https://cubein.cn/products/aj-bauhinia-dodecahedron-ii) |
| Photos of the white face, the grey face, two turns and two jumbled positions | [TheCubicle](https://www.thecubicle.com/products/aj-bauhinia-dodecahedron-ii-1) |
| Black version with sticker sheets | [TheCubicle](https://www.thecubicle.com/products/aj-bauhinia-dodecahedron-ii), [Los Mundos de Rubik](https://www.losmundosderubik.es), Chewies |
| It is the Radiolarian 3 (Jason Smith, March 2010) in a dodecahedron | [Puzzle Forge](https://www.puzzleforge.com/wp/2010/03/08/132/), [forum thread](https://twistypuzzles.com/forum/viewtopic.php?t=40476) |
| 12 centres, 20 corners, 30 edges, 60 + 60 small pieces; it jumbles | YouTube `XcfOpjbfyRk` (jumbling from 7:46), `pGZIRmY_qFo` |

Not this puzzle: mf8's Bauhinia Dodecahedron of 2012 (a Radiolarian 2, no corner pieces), the Pentagram, the Curvy Starminx.
The photos are in the gitignored `dev-assets/bauhinia2/photos/`.

## 2. Model

- Units: the distance from the centre to a face is 1. All constants are in `src/bauhinia2/config.ts`.
- **20 axes**, one through each corner, each with **one cut sphere**: centre 1.42 along the axis, radius 1.077.
- **182 pieces, 252 stickers**, 21 on each face:

| Piece | Count | Caps it is in |
| --- | --- | --- |
| centre | 12 | the 5 round its face |
| corner | 20 | its own and the 3 next to it |
| edge | 30 | the 2 at its ends |
| petal | 60 | 3 |
| triangle | 60 | 4 |

- A turn carries 31 pieces. **120° turns** put every cut back, so with them alone nothing ever blocks and the shape stays.
- **Jumbling stops** from solved: 44.48° and 75.52° (and those plus 120° or 240°). Six of the nine neighbouring corners are then
  blocked and three can turn. More stops, such as 31.04° and 88.96°, appear once it is jumbled. The engine finds
  stops by geometry (`state.ts`), and no list of angles is stored.

### How the sphere was fitted

`fit.py` straightens one face of a photo and fits the arcs. The camera is fitted with it.

| Fit | Centre | Radius |
| --- | --- | --- |
| grey face | 1.415 | 1.074 |
| white face | 1.427 | 1.082 |
| both (used) | 1.421 | 1.078 |
| whole visible puzzle, each photo alone (`free_fit.py`) | 1.420 / 1.445 / 1.428 | 1.077 / 1.093 / 1.082 |

Cones fit clearly worse (cost 87 against 59). The two numbers trade against each other along a line, so a photo fixes
their combination better than either one. The printed sticker template of a shop gives 1.34 and 1.03; it was not used,
because it disagrees with the photos of the real puzzle.

## 3. Layover

`python tools/bauhinia2/layover.py` (about 40 s) renders the app's final meshes with only the camera fitted, and compares the
stickers with the photo. The sheet is `fit-out/bauhinia2/layover.png`. The gate is Dice 0.85.

| Photo | Dice | IoU | corner | edge | petal | triangle | centre | radius -4 % / +4 % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| white face | 0.858 | 0.752 | 0.651 | 0.767 | 0.902 | 0.757 | 0.895 | 0.69 / 0.66 |
| grey face | 0.881 | 0.787 | 0.670 | 0.783 | 0.918 | 0.814 | 0.926 | 0.69 / 0.66 |
| two turns (held out: not used in any fit of the constants) | 0.911 | 0.836 | 0.775 | 0.851 | 0.935 | 0.866 | 0.932 | 0.69 / 0.65 |

The controls are measured with ideal stickers, which score 0.85, 0.87 and 0.91 at the fitted radius. Corner stickers score
lowest: they are small, so an offset of a millimetre costs them most. The render may show the
colours turned by a fifth against the photo, because the comparison ignores colour. All three photos are from one shop
and one session.

## 4. Scramble

Three stages, about 205 to 260 turns. Every turn is listed and played, and undoing them all solves the puzzle.

1. **40 random 120° turns.** They keep the shape and never block.
2. **16 jumbling algorithms** (`src/bauhinia2/algorithms.ts`), each from a random one of the 120 sides (mirrored too), forwards or
   backwards, with two 120° turns after each. All ten are used before any comes back. Each leaves the dodecahedron and returns to it.
3. **The jumbling walk** ([jumbling-scrambles.md](jumbling-scrambles.md)), 40 to 90 turns. It ends at the first shape that is broken up
   well enough (`intactness` 0.22 or less) *and* has at least half the stickers of each of the 12 sides on pieces out of shape.

### The algorithms

No published ones were found. These were found on the engine by `tools/bauhinia2/jumbleAlgs.gen.ts`: two jumbled paths that end in
the same shape with different pieces, or a jumbled setup, a few turns, and the setup undone. Pieces that end in another place:

| Algorithm | Turns | corner | edge | petal | triangle | centre |
| --- | --- | --- | --- | --- | --- | --- |
| Small cycle | `D4+ A4- D A4+ D2+` | 3 | 0 | 3 | 9 | 3 |
| Small split | `D4+ A4- D' A4+ D2+` | 4 | 3 | 10 | 15 | 4 |
| Three corners | `D2- L2- S L4- D-` | 9 | 9 | 27 | 36 | 9 |
| Three corners, near | `D2- F2- D4- N F4-` | 8 | 9 | 26 | 33 | 8 |
| Two corners | `D2- G2- D4- I G-` | 9 | 8 | 23 | 30 | 6 |
| Four corners | `D4+ L A K A' D-` | 9 | 9 | 26 | 31 | 6 |
| Four corners, near | `D4+ F A K A' D-` | 9 | 8 | 24 | 30 | 7 |
| Scattered cap | `E2+ N4- P2+ O P2- N4+ E2-` | 3 | 3 | 9 | 12 | 3 |
| Scattered cap, two setups | `J4+ H' C N C' H J4-` | 3 | 3 | 9 | 12 | 3 |
| Far cycle | `M- F' D E J' E' J D' F M+` | 0 | 3 | 10 | 14 | 4 |

A plain turn moves 31 pieces that all sit under one corner. "Scattered cap" moves as many with 47 % of them under any one corner,
"Three corners" 93 pieces with 33 %.

Jumbling was not found to reach dodecahedron positions that 120° turns do not: the 56 random jumbles that came back to shape were
all even permutations of every kind of piece, with an even number of flipped edges (`jumbleReach.gen.ts`). That is a search, not a proof.

### Numbers

`mixing.gen.ts`, 120 scrambles each:

| | 120 turns + short walk (before) | now |
| --- | --- | --- |
| calmest side: stickers on pieces out of shape, mean | 45 % | 54 % |
| calmest side, worst scramble | 0 % (a whole face) | 50 % |
| scrambles with a side under 50 % | 60 | 0 |
| largest chunk, mean | 28.6 % | 28.5 % |
| different end shapes | 27 | 41 |

- Before the walk 2.8 % of the pieces are in place, 8.8 % of the stickers on their own face (chance: 8.3 %), and 3 % of solved
  neighbours still together.
- 24 % (44 pieces) is about the smallest the largest chunk gets with three corners left free: long guided walks
  (`finale.gen.ts`) got below it only once in a while, to 21 %, with two corners free.
- Building a scramble takes 0.1 to 1.7 s, in a worker, ahead of the click. Playing it takes about 16 s.

## 5. Solver rungs

`public/rungs/aj-bauhinia-dodecahedron-ii.json` is written by `tools/bauhinia2/rungs.gen.ts` from the app's own engine, not by the solving
pipeline. Five rungs, each with one or two short sequences found by `search.gen.ts`, from all 60 sides and backwards:

| Rung | Sequences | Positions |
| --- | --- | --- |
| edges, and the total twist of the corners | `A` | 10^41.3 |
| petals | `A C A' C'`, `A B' A' L A B A' L'` | 10^57.0 |
| centres | `A B A' K A B' A' K'` | 10^8.4 |
| triangles | `A B A' E' F E A B' A' E' F' E` | 10^57.0 |
| corners | `A D A' L A D' A' L'` | 10^27.2 |

`rungs_check.py` checks with group orders that every rung reaches all its positions. The numbers of turns are guesses.

## 6. Guesses and limits

- **Colours:** the order round the white face and round the grey face is read from the photos. How the two halves are turned
  against each other was not checked on a photo that shows both.
- **Inside:** the core and the undersides of the pieces are not from photos. A ball of radius 0.545 stands for the parts no
  visible piece reaches.
- **Look:** gap, bevel and ridge rounding are set by eye. The 1.35 mm border is from the photos (1.3 to 1.4 mm).
- **Stops:** whether the real mechanism clicks at the jumbling angles is unknown; the simulator stops there because the cuts line up.
- The maker's logo on the white centre is left out. The jumbled photos were not laid over.
