# Dodecahedra from TheCubicle

Twenty-one puzzles on one engine, `src/dodeca/`: every axis has a cut (a plane, a ball or a cone), and pieces, stickers, turns and jumbling stops all follow from those cuts. The four large Megaminxes and the 1×1 are in [big-minxes.md](big-minxes.md), and the AJ Bauhinia Dodecahedron II has [its own page](aj-bauhinia-dodecahedron-ii.md).

Tests: `tests/dodeca/`. Fitting, layover, scramble and favicon tools: `tools/dodeca/`. Photos are kept out of git in `dev-assets/dodeca27/`.

## The puzzles

| Puzzle (`?puzzle=`) | What it is | What turns, and where it stops | Pieces | Coloured areas | Jumbles |
|---|---|---|---|---|---|
| `pyraminx-crystal` | Aleh Hladzilin's design of 2006, mass-produced since 2008; QJ's version | 12 faces, 72° | 50 | 120 | no |
| `mf8-starminx-1` | Dino Dodecahedron | 20 corners, 120° | 62 | 132 | no |
| `mf8-starminx-2` | the same stars, faces turn | 12 faces, 72° | 102 | 132 | no |
| `mf8-curvy-starminx` | Starminx II with cuts bent into balls | 12 faces, 72° | 122 | 192 | no |
| `evgeniy-curvy-megaminx` | Megaminx with ridges along the cuts | 12 faces, 72° | 62 | 132 | no |
| `meilong-rediminx` | Justin Costa's Redi Cube and Megaminx mix | 20 corners, 120° | 62 | 132 | no |
| `mf8-bauhinia-rex-dodecahedron` | mf8's Rex Dodecahedron, renamed Bauhinia Dodecahedron in 2012 | 20 corners, 44.5°, 75.5°, 120°, 164.5° | 162 | 192 | yes |
| `mf8-bauhinia-ball` | the same cuts, flat, on a ball | 20 corners, the same stops | 182 | 252 | yes |
| `mf8-helicopter-dodecahedron` | mf8, mid-2011 | 30 edges, 63.4°, 116.6°, 180° | 122 | 192 | yes |
| `mf8-helicopter-ball` | Helicopter Cube as a ball with buttons | 12 edges, 70.5°, 109.5°, 180° | 74 | 102 | yes |
| `yuxin-petal-dodecahedron` | Flower Dodecahedron, made by YuXin | 30 edges, 41.8°, 63.4°, 116.6°, 138.2°, 180° | 122 | 192 | yes |
| `verypuzzle-clover-dodecahedron` | two circles on every edge | 60 circles, 61.0°, 149.5° | 182 | 312 | always |
| `andromeda-dodecahedron` | David Pitcher's, made by GalaxyPuzzle | 60 circles, 61.9°, 112.5°, 123.7°, 174.4° | 302 | 492 | always |
| `andromeda-dodecahedron-plus` | the unbandaged edition | the same | 362 | 552 | always |
| `lanlan-12-axis-dodecahedron` | Oskar van Deventer's Crazy Comet | 12 rhombic faces, 70.5°, 109.5°, 180° | 98 | 210 | yes |
| `hanoiminx` | Mai Phu Son's truncated tetrahedron | 4 hexagons and 4 triangles, 120° | 38 | 80 | no |
| `void-hanoiminx` | the same without the four small centres | the same | 34 | 76 | no |
| `mf8-constrained-megaminx` | a Megaminx whose faces are on a leash | 12 faces, 72°, one step either side of home | 62 | 132 | no |
| `aj-split-megaminx` | Megaminx with every corner and edge split in two | 12 faces, and their two half layers when these line up | 112 | 202 | no |
| `mf8-multi-dodecahedron` | Carl Hoff's idea, Tom van der Zanden's design | 12 faces and 6 middle layers, 72° | 184 | 324 | no |
| `mf8-skewby-multi-dodecahedron` | windowed Pentultimate with a Pyraminx Crystal inside | 6 halves, 72° | 82 | 192 | no |

A jumbling puzzle's list of stops is not stored. `state.ts` finds each stop as an angle where the cuts of the turning part meet those of the rest again, and the ones above are those of the solved puzzle.

Sources: TheCubicle's product pages (`https://www.thecubicle.com/products/<handle>`), CubeIn's for sizes and more photos, and the Twisty Puzzles museum:
[Pyraminx Crystal 652](https://twistypuzzles.com/museum/museum_showitem.php?pkey=652), Starminx II 1759, Starminx I 1760 and 2007, [Helicopter Dodecahedron 2318](https://twistypuzzles.com/museum/museum_showitem.php?pkey=2318), Multi Dodecahedron [2384](https://twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=2384) (prototype) and [6671](https://twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=6671) (mf8), Bauhinia/Rex [3423](https://twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=3423), Constrained Megaminx [4058](https://twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=4058), Curvy Starminx 4344, Hanoiminx 5279, Clover 6084, Andromeda [6728](https://www.twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=6728) and [8329](https://www.twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=8329), Petal 7126, Rediminx 7436, Bauhinia Ball 8573, Skewby Multi [9043](https://twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=9043), Crazy Comet 1523, Split Megaminx 12479. That the Bauhinia jumbles: [SpeedCubeShop](https://speedcubeshop.com/products/mf8-bauhinia-dodecahedron) and TheCubicle both say so.

## Cuts

Frame: that of the Megaminx tab, y up, distance from the centre to a face 1; a ball-shaped puzzle has radius 1. All free sizes are in `FIT` in `src/dodeca/config.ts`, with what each photo gave in brackets. `tools/dodeca/fit.py` fits camera and sizes together from many starting views without hand-picked points; `seams.py` does it for stickerless puzzles from their dark seams.

Where symmetry fixes a size, the exact value is used, and the free fit only confirms it:

| Puzzle | Exact value | Why | Photos gave |
|---|---|---|---|
| Pyraminx Crystal | 1/√5 = 0.447 | cuts run through the middles of the faces | 0.449, 0.450, 0.451, 0.456 |
| Starminx I | 0.938 | cuts run through diagonals of the faces | 0.934, 0.940, 0.944, 0.945, 0.950 |
| Starminx II | √5 − 2 = 0.236 | the same, for face cuts | 0.239 |
| Multi Dodecahedron | 1 − 2/√5 = 0.106 | twelve cuts of a Master Pentultimate | see `config.ts` |
| Clover | axes at the corners of a truncated dodecahedron, lean 0.1692 rad | all three neighbours of a circle at 19.39° | 0.1711, 0.1712 |
| Andromeda | axes at the corners of a snub dodecahedron | all five neighbours at 26.82° | 0.4056 / −0.2287 |

## What is odd about some of them

- **Constrained Megaminx.** `limit: 1`: a face stands in three of its five positions. A blocked turn says that the face is at its stop.
- **AJ Split Megaminx.** Which half of each corner and edge lies on top (`SPLIT_BY`) was read off three photos. A layer comes apart in halves only when all ten pieces round a face are split along it, so on the solved puzzle no half layer can turn. A scramble brings pieces round a face into line on purpose, fourteen times, and turns a half each time.
- **Multi Dodecahedron.** The rings are sunken and hollow, and the ball inside is a real second puzzle: every turn moves both, and undo and "solved" count both.
- **Skewby Multi.** Six cuts through the middle, so opposite halves turn against each other.
- **Clover, Andromeda, Andromeda Plus.** No turn keeps the shape. Every move is a jumbling one.
- **Andromeda Plus.** The extra cuts are cones too: a turn by one step carries a neighbour into the gap beside the five, and the maker cut the petals there.
- **Evgeniy Curvy Megaminx.** The cut is a turned profile (flat, then a ridge), one shape for all twelve faces.

## Scrambles

A scramble starts from solved, is listed in full and every move of it is played. Where random turns alone leave neighbours together, sequences that part them are mixed in (`algorithms.ts`, found by `deep.gen.ts` and checked by a test), and jumbling puzzles end with the jumbling walk of [jumbling-scrambles.md](jumbling-scrambles.md). They are made in a Web Worker, one ahead.

Share of solved neighbours still together afterwards (`mix.gen.ts`, 6 or more scrambles each, no illegal turn in any): Lanlan 4-6 %, Split 3-5 %, Helicopter Ball 3-6 %, Bauhinia Rex and Ball 5-9 %, Andromeda 7-10 %, Andromeda Plus 7-8 %, Petal 10-13 %, Clover 11-15 %, Skewby Multi 18-19 %, Helicopter Dodecahedron 18-27 %, Starminx I and Rediminx 10-23 %; the rest 14 % or less. On the last two the corners never leave their places, which sets a floor.

## Layover of the final meshes

`export.gen.ts` writes the app's own meshes, and `layover.py` lays them over the photo with only the camera fitted. Dice compares coloured pixels face by face; the goal is 0.85. "Wrong" is the same puzzle with its cuts about 8 % off, given its own best camera. On stickerless puzzles the colours of the faces say little, so the distance of the photo's dark seams from the model's counts instead (mean, in % of the picture's width). Sheets: `fit-out/dodeca/layover/<key>.png`.

<!-- layover -->
<!-- /layover -->

**Photos that cannot be scored fairly:** the Crystal in its box (`crystal-s`, plastic reflections), the unstickered black Starminx I (`star1-s`), the glossy Petal of the store (`petal-s`), and the Rediminx `redi-05` (blurred).

## Guesses and limits

- **Skewby Multi:** which six of the twelve cuts turn is not visible on any photo. The model turns U F R BR BL L, so a part of the ball on the far side never moves.
- **Constrained Megaminx:** that home is the middle one of the three positions is a guess, and the notched groove on the centres is not modelled. The puzzle came with looser and tighter rings; the model has the standard ones.
- **Colours** of faces that no photo shows were filled up from mf8's usual twelve.
- **Insides** seen when a puzzle is turned or jumbled are plain plastic without the real mechanism.
- No solver ladder (`WITHOUT_LADDER` in `src/rungs/data.ts`).
