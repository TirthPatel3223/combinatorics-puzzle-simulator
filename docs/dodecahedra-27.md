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
| `andromeda-dodecahedron` | David Pitcher's, made by GalaxyPuzzle | 60 circles, 61.9°, 112.5°, 123.7°, 174.4° | 302 | 492 * | always |
| `andromeda-dodecahedron-plus` | the unbandaged edition | the same | 362 | 552 * | always |
| `lanlan-12-axis-dodecahedron` | Oskar van Deventer's Crazy Comet | 12 rhombic faces, 70.5°, 109.5°, 180° | 68 | 168 | yes |
| `hanoiminx` | Mai Phu Son's truncated tetrahedron | 4 hexagons and 4 triangles, 120° | 38 | 80 | no |
| `void-hanoiminx` | the same without the four small centres | the same | 34 | 76 | no |
| `mf8-constrained-megaminx` | a Megaminx whose faces are on a leash | 12 faces, 72°, one step either side of home | 62 | 132 | no |
| `aj-split-megaminx` | Megaminx with every corner and edge split in two | 12 faces, and their two half layers when these line up | 112 | 202 | no |
| `mf8-multi-dodecahedron` | Carl Hoff's idea, Tom van der Zanden's design | 12 faces and 6 middle layers, 72° | 184 | 324 | no |
| `mf8-skewby-multi-dodecahedron` | windowed Pentultimate with a Pyraminx Crystal inside | 12 faces, each turns half, 72° | 82 | 192 | no |

\* counting the twelve little stars in the middles of the faces, which are too small for a sticker and stay plain plastic, as on the real one.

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
| Starminx II | √5 − 2 = 0.236 | the same, for face cuts | 0.235, 0.237, 0.239 |
| Multi Dodecahedron | 1 − 2/√5 = 0.106 | twelve cuts of a Master Pentultimate | 0.107 |
| Skewby Multi | 0 | cuts through the middle | −0.0003, 0.0008 |
| Clover | axes at the corners of a truncated dodecahedron, lean 0.1692 rad | all three neighbours of a circle at 19.39° | 0.1711, 0.1712 |
| Andromeda | axes at the corners of a snub dodecahedron | all five neighbours at 26.82° | lines on six photos of both editions |

Two checks on photos that had no part in the fit: a store photo of the black Hanoiminx, fitted freely, gave 1.157 / 0.411 / 0.461 / 0.806 for the four sizes that the model has as 1.158 / 0.408 / 0.464 / 0.808. The five row depths read off CubeIn's Examinx photo are within 0.007 of the model's.

## What is odd about some of them

- **Constrained Megaminx.** `limit: 1`: a face stands in three of its five positions. A blocked turn says that the face is at its stop.
- **AJ Split Megaminx.** Which half of each corner and edge lies on top (`SPLIT_BY`) was read off three photos. A layer comes apart in halves only when all ten pieces round a face are split along it, so on the solved puzzle no half layer can turn. A scramble brings pieces round a face into line on purpose, fourteen times, and turns a half each time.
- **Multi Dodecahedron.** The rings are sunken and hollow, and the ball inside is a real second puzzle: every turn moves both, and undo and "solved" count both.
- **Skewby Multi.** All twelve faces turn, each with half of the outside. The ball inside has three layers per axis where the outside has two, so on the real puzzle one corner of the outside is glued to the ball (`glued` in `specs.ts`): the half that holds it takes the ball's middle layer along (35 of its 50 pieces), any other half only the cap under its face (15). Which faces do so changes as the corner travels. The glued corner is purple, light blue and orange, and in the solved state the faces L, DL, DBL, F, BL and D carry the middle.
  Source: [SuperAntonioVivaldi's solve, part 1](https://www.youtube.com/watch?v=tfTrEXK2nXc), 1:20 to 5:00, who names that corner on his copy ("might be different for yours") and the green, purple, orange and silver faces as ones that hold the middle; the [museum entry](https://twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=9043) also says that the inside had to be bandaged because the outside has one turn per axis. Four corners and three edges of the ball can never leave the glued corner; he shows such pieces that "will never scramble" too. The corner pieces lie a little under the window rings and have a broad bevel along the edges, as a close photo shows.
- **Clover, Andromeda, Andromeda Plus.** No turn keeps the shape. Every move is a jumbling one.
- **Andromeda Plus.** The extra cuts are cones too: a turn by one step carries a neighbour into the gap beside the five, and the maker cut the petals there.
- **Evgeniy Curvy Megaminx.** The cut is a turned profile (flat, then a ridge), one shape for all twelve faces.

## Scrambles

A scramble starts from solved, is listed in full and every move of it is played. Where random turns alone leave neighbours together, sequences that part them are mixed in (`algorithms.ts`, found by `deep.gen.ts` and checked by a test), and jumbling puzzles end with the jumbling walk of [jumbling-scrambles.md](jumbling-scrambles.md). They are made in a Web Worker, one ahead.

Share of solved neighbours still together afterwards (`mix.gen.ts`, 6 or more scrambles each, no illegal turn in any): Lanlan 4-6 %, Split 3-5 %, Helicopter Ball 3-6 %, Bauhinia Rex and Ball 5-9 %, Andromeda 7-10 %, Andromeda Plus 7-8 %, Petal 10-13 %, Clover 11-15 %, Skewby Multi 14-15 %, Helicopter Dodecahedron 18-27 %, Starminx I and Rediminx 10-23 %; the rest 14 % or less. On the last two the corners never leave their places, which sets a floor.

## Layover of the final meshes

`export.gen.ts` writes the app's own meshes, and `layover.py` lays them over the photo with only the camera fitted. Dice compares coloured pixels face by face; the goal is 0.85. "Wrong" is the same puzzle with its cuts about 8 % off, given its own best camera. On stickerless puzzles the colours of the faces say little, so the distance of the photo's dark seams from the model's counts instead (mean, in % of the picture's width). Sheets: `fit-out/dodeca/layover/<key>.png`. The photos marked CubeIn and some store photos were cut out (`cutout.py`) to find the first camera, because their grey backgrounds and shop names mislead it; the score is always taken on the photo itself.

<!-- layover -->
| Puzzle | Photo | Dice | Dice, wrong cuts | Seams, right / wrong |
|---|---|---|---|---|
| aj-split-megaminx | museum 12479-01 | 0.910 | 0.656 |  |
| aj-split-megaminx | museum 12479-02 | 0.931 | 0.669 |  |
| aj-split-megaminx | museum 12479-04 | 0.923 | 0.658 |  |
| andromeda-dodecahedron | CubeIn andro-02 | 0.933 | 0.762 |  |
| andromeda-dodecahedron | CubeIn andro-06 | 0.934 | 0.757 |  |
| andromeda-dodecahedron | store andromeda-dodecahedron/00 | 0.905 | 0.767 |  |
| andromeda-dodecahedron-plus | CubeIn plus-02 | 0.917 | 0.770 |  |
| andromeda-dodecahedron-plus | CubeIn plus-06 | 0.918 | 0.765 |  |
| andromeda-dodecahedron-plus | store andromeda-dodecahedron-plus/00 | 0.915 | 0.746 |  |
| evgeniy-curvy-megaminx | store evgeniy-curvy-megaminx/00 | 0.893 | 0.744 |  |
| evgeniy-curvy-megaminx | store evgeniy-curvy-megaminx/01 | 0.899 | 0.741 |  |
| hanoiminx | museum 05279-06 | 0.897 | 0.715 |  |
| hanoiminx | store hanoi-black | 0.893 | 0.717 |  |
| lanlan-12-axis-dodecahedron | museum 01523-05 | 0.895 | 0.721 |  |
| lanlan-12-axis-dodecahedron | museum 01523-07 | 0.876 | 0.737 |  |
| lanlan-12-axis-dodecahedron | museum 01523-09 | 0.847 | 0.741 |  |
| meilong-rediminx | museum 07436-04 | 0.941 | 0.912 | 0.34 % / 1.53 % |
| meilong-rediminx | store mfjs-meilong-rediminx/00 | 0.934 | 0.922 | 0.47 % / 1.84 % |
| mf8-bauhinia-ball | museum 08573-05 | 0.890 | 0.583 |  |
| mf8-bauhinia-ball | museum 08573-06 | 0.898 | 0.592 |  |
| mf8-bauhinia-rex-dodecahedron | museum 03423-01 | 0.911 | 0.630 |  |
| mf8-bauhinia-rex-dodecahedron | museum 03423-04 | 0.926 | 0.686 |  |
| mf8-constrained-megaminx | museum 04058-01 | 0.969 | 0.924 | 0.44 % / 2.68 % |
| mf8-constrained-megaminx | museum 04058-02 | 0.969 | 0.881 | 0.34 % / 1.41 % |
| mf8-curvy-starminx | museum 04344-01 | 0.942 | 0.631 |  |
| mf8-curvy-starminx | museum 04344-03 | 0.857 | 0.657 |  |
| mf8-helicopter-ball | store mf8-helicopter-ball/00 | 0.882 | 0.728 |  |
| mf8-helicopter-dodecahedron | museum 02318-01 | 0.884 | 0.693 |  |
| mf8-helicopter-dodecahedron | museum 02318-03 | 0.859 | 0.730 |  |
| mf8-multi-dodecahedron | museum 06671-01 | 0.775 | 0.629 |  |
| mf8-multi-dodecahedron | museum 06671-04 | 0.891 | 0.627 |  |
| mf8-multi-dodecahedron | museum 06671-06 | 0.805 | 0.686 |  |
| mf8-multi-dodecahedron | store multi-black | 0.851 | 0.623 |  |
| mf8-skewby-multi-dodecahedron | museum 09043-01 | 0.857 | 0.457 |  |
| mf8-skewby-multi-dodecahedron | museum 09043-02 | 0.843 | 0.477 |  |
| mf8-skewby-multi-dodecahedron | CubeIn skewby-02 | 0.849 | 0.519 |  |
| mf8-skewby-multi-dodecahedron | CubeIn skewby-03 | 0.810 | 0.525 |  |
| mf8-skewby-multi-dodecahedron | store mf8-skewby-multi-dodecahedron/00 | 0.821 | 0.525 |  |
| mf8-starminx-1 | museum 01760-01 | 0.857 | 0.616 |  |
| mf8-starminx-1 | museum 01760-04 | 0.859 | 0.610 |  |
| mf8-starminx-1 | museum 01760-07 | 0.871 | 0.590 |  |
| mf8-starminx-1 | museum 02007-01 | 0.843 | 0.636 |  |
| mf8-starminx-2 | museum 01759-01 | 0.909 | 0.650 |  |
| mf8-starminx-2 | CubeIn star2-01 | 0.880 | 0.625 |  |
| mf8-starminx-2 | CubeIn star2-04 | 0.898 | 0.629 |  |
| pyraminx-crystal | museum 00652-01 | 0.877 | 0.668 |  |
| pyraminx-crystal | museum 00652-03 | 0.843 | 0.649 |  |
| pyraminx-crystal | museum 00652-04 | 0.874 | 0.703 |  |
| verypuzzle-clover-dodecahedron | museum 06084-01 | 0.901 | 0.792 |  |
| verypuzzle-clover-dodecahedron | museum 06084-03 | 0.896 | 0.783 |  |
| void-hanoiminx | museum 05279-05 | 0.895 | 0.718 |  |
| void-hanoiminx | store void-black | 0.886 | 0.748 |  |
| yuxin-petal-dodecahedron | museum 07126-07 | 0.966 | 0.971 | 0.34 % / 0.91 % |
| yuxin-petal-dodecahedron | CubeIn petal-03 | 0.949 | 0.966 | 0.31 % / 0.56 % |
<!-- /layover -->

**Photos that cannot be scored fairly:** the Crystal in its box (`crystal-s`, plastic reflections), the unstickered black Starminx I (`star1-s`), the glossy Petal of the store (`petal-s`), and the Rediminx `redi-05` (blurred).

**Puzzles that miss the goal of two photos at 0.85:**

- **Skewby Multi:** one of five photos passes (0.857); the others give 0.849, 0.843, 0.821 and 0.810, against 0.46 to 0.53 for wrong cuts. Its corner bevels were chosen by trying sizes on four of these photos, so those four scores are not an independent check of the bevels.
- **Helicopter Ball:** passes on the only usable photo that was found; there is no second one.

The Multi Dodecahedron passes on two of four. Photo 06671-01 shows an edition with star stickers on its core and 06671-06 a white one without the bars in the wells, so both differ from the model there.


## Guesses and limits

- **Skewby Multi:** that four corners and three edges of the ball stay with the glued corner follows from the cuts; no source gives the number.
- **Constrained Megaminx:** that home is the middle one of the three positions is a guess, and the notched groove on the centres is not modelled. The puzzle came with looser and tighter rings; the model has the standard ones.
- **Colours** of faces that no photo shows were filled up from mf8's usual twelve.
- **Insides** seen when a puzzle is turned or jumbled are plain plastic without the real mechanism.
- No solver ladder (`WITHOUT_LADDER` in `src/rungs/data.ts`).

## Changes of 2026-12-26

- **Skewby Multi:** all twelve faces turn. Before, only U F R BR BL L did, and ten pieces of the ball round D never moved. Its turn buttons stand in rings (Top, Up, Low, Bot), each with a stripe in the colour of the centre that lies on that face now (`tinted`).
- **LanLan 12-Axis:** a golden side shows only its four tiles, as in the photo. The balls just meet at the middles of the sides, so the thirty tiny
  pieces that drew a golden plus there are gone, and the tips of the face centres are plain black.
- **Rediminx, Petal and the other stickerless ones** have narrower gaps, and a piece has its colours all through instead of black walls, those hidden inside too.
- **Bauhinia Ball:** black plastic. On slanted cuts the edges are rounded equally far on both sides, which is what centres the stickers.
- The layovers above were made before these changes and were not measured again.
