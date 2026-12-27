# Crazy Megaminxes

Thirteen Megaminxes with circles on their faces, on the engine of the [other dodecahedra](dodecahedra-27.md), `src/dodeca/`. What is special about them is in `src/dodeca/crazy.ts`.

When a face of a crazy puzzle turns, some of its circles turn along and some stay where they are. What stays is still carried off by the five faces around it, whose layers cut through every circle. A code says it for each face, one digit per circle from the inside out: **1** turns with the face, **0** stays.

| Puzzle (`?puzzle=`) | Circles | Faces | Pieces | Coloured areas |
|---|---|---|---|---|
| `dayan-crazy-megaminx-mercury` | 1 | white, silver 1; the rest 0 | 182 | 252 |
| `dayan-crazy-megaminx-venus` | 1 | white, pink, light blue 1; the rest 0 | 182 | 252 |
| `dayan-crazy-megaminx-earth` | 1 | white, blue, silver, light blue 1; the rest 0 | 182 | 252 |
| `dayan-crazy-megaminx-mars` | 1 | white, blue, yellow, silver, light blue, light yellow 1; the rest 0 | 182 | 252 |
| `dayan-crazy-megaminx-jupiter` | 1 | white, silver 0; the rest 1 | 182 | 252 |
| `dayan-crazy-megaminx-saturn` | 1 | white, light green, orange, light blue, light yellow, pink 0; the rest 1 | 182 | 252 |
| `dayan-crazy-megaminx-uranus` | 1 | white, blue, silver, light blue 0; the rest 1 | 182 | 252 |
| `dayan-crazy-megaminx-neptune` | 1 | white, yellow, blue, silver, light blue, light yellow 0; the rest 1 | 182 | 252 |
| `shengshou-crazy-megaminx` | 1 | all 0 | 122 | 192 |
| `calvins-crazy-megaminx` | 1 | all 0, a padlock on every middle | 122 | 192 |
| `aj-double-crazy-megaminx` | 2 | four 00, four 01, four 11 | 302 | 372 |
| `mf8-triple-crazy-megaminx` | 3 | 000 red, yellow, light blue; 001 blue, green, silver; 011 purple, light yellow, light green; 111 white, orange, pink | 422 | 492 |
| `mf8-crazy-curvy-megaminx` | 1 | all 0 | 182 | 252 |

A Megaminx has 62 pieces; every circle adds five lens-shaped edges and five small corners on each face. ShengShou and Calvin's leave the small corners out: there one looks into dark pits. The pits are drawn, but count for nothing.

The eight planets share one place in the library; a switch in the panel leads from one to the next.

## Sources

- **Planets** (DaYan + mf8, Daqing Bao, 2010, stickerless, 79 mm): [the maker's chart](https://www.cs.brandeis.edu/~storer/JimPuzzles/RUBIK/MegaminxCrazy/MegaminxCrazyPlanets.jpg) of all eight, on J. Storer's page; the charts of Twisty Puzzles' museum 2890 (Earth), 2891 (Jupiter) and 2892 (Mars) say the same.
- **ShengShou Crazy Megaminx** (first version, stickerless, edge 31 mm): photos of TheCubicle and CubeIn.
- **Calvin's Full-Function, Center-Locking** (2022, edge 31 mm): TheCubicle; museum 10357 shows the "Advance" edition, the same pieces with padlocks on some faces only.
- **AJ Double** (90 mm, purple plastic): TheCubicle's text (four faces turn whole, four leave the inner circle, four leave both) and photos, CubeIn's photos.
- **Triple-Crazy** (mf8, Mr. Fok, 2024, 90 mm): museum 12499, which lists the code of every colour. Its half-turned photos 03 to 05 show how to read the codes: on white (111) all lines run on through the circles, on yellow (000) all three circles are out of line with the rim, on light yellow (011) only the innermost one is.
- **Crazy Curvy, Full-Function** (mf8, 2025, 90 mm): TheCubicle, HKNowStore and CubeIn. The middles can be switched on the real one; here all are at 0, as sold.

## Cuts

Distance from the centre to a face is 1. A layer is cut by a plane or by a ball that crosses the axis at height `d`, with curvature `bend`. A circle is a cone from the centre of the puzzle, of radius `r` on the face. It only divides the layer of its own face. All sizes were fitted together with the camera, freely on every photo (`tools/crazyminx/fit.py`), and are in `FIT.crazy`:

| | Layer | Circles | Single photos gave |
|---|---|---|---|
| Planets | plane, `d` 0.681 | 0.458 | `d` 0.683, 0.681, 0.674; `r` 0.459, 0.459, 0.457 |
| ShengShou, Calvin's | ball, `d` 0.584, `bend` 0.381 | 0.4235 | `d` 0.584, 0.611, 0.61; `bend` 0.38, 0.27, 0.29; `r` 0.424, 0.422, 0.423 |
| AJ Double | ball, `d` 0.44, `bend` 0.544 | 0.376, 0.51 | `d` 0.416, 0.464; `bend` 0.60, 0.49 |
| Triple | ball, `d` 0.361, `bend` 0.692 | 0.330, 0.420, 0.514 | `d` 0.361, 0.364, 0.349, 0.383; `bend` 0.69, 0.68, 0.72, 0.65 |
| Curvy | the same ball | 0.4155 | `d` 0.356, 0.383, 0.331, 0.395; `bend` 0.70, 0.65, 0.75, 0.62; `r` 0.416, 0.417, 0.415, 0.412 |

`d` and `bend` make up for each other, so single photos differ in both while the lines on the faces hardly move. Ball layers fit clearly better than planes (loss 0.125 against 0.149 on the Triple, 0.155 against 0.199 on the Curvy); on the planets the seams are straight.

## Scrambles

None of these puzzles jumbles or changes its shape: every face turns by fifths, from any position, and no turn is ever blocked. No algorithms that part and rejoin a shape are needed, and random face turns can reach every position there is. But 70 turns, enough for a Megaminx, are not enough here:

- **Only a face whose circle stays parts what is inside the circle from what is outside.** Jupiter has two such faces: after 70 random turns half of the corner pieces inside a circle still lay beside the edge or corner that they belong to. Where fewer than half of the faces are of that kind (Jupiter, Uranus) they therefore get every other turn, and the scramble is longer.
- **Where every circle stays, the five lens-shaped edges round a face move with that face only**, as one ring. If the turns of a face add up to nothing, its ring is at home, however long the scramble. On ShengShou, Calvin's and the Curvy the scramble sees to it that no face's turns add up to a multiple of five.

Share of solved neighbours still together, for the kind of pair that is worst off, mean of 12 scrambles (`tools/crazyminx/mix.gen.ts`; chance alone gives about 2 %):

| | 70 turns | As scrambled |
|---|---|---|
| Mercury | 11 % | 7 % (200 turns) |
| Venus | 10 % | 10 % (200) |
| Earth | 6 % | 5 % (160) |
| Mars | 12 % | 4 % (120) |
| Jupiter | 50 % | 11 % (260) |
| Saturn | 15 % | 6 % (160) |
| Uranus | 22 % | 4 % (200) |
| Neptune | 11 % | 3 % (120) |
| AJ Double | 29 % | 6 % (200) |
| Triple | 45 % | 14 % (260) |
| ShengShou, Calvin's, Curvy | 19 %, all of it whole rings | 2 % (120) |

Every move of a scramble is listed and played.

Algorithms to try, from the [forum thread on crazy circles](https://twistypuzzles.com/forum/viewtopic.php?t=40463): `[[R, F'], U]`, that is `R F' R' F U F' R F R' U'`, moves only corners on the Triple: three of the big ones and nine to eighteen of the small ones inside the circles, depending on the codes of the three faces.

## Layover of the final meshes

`python tools/crazyminx/mklayover.py` puts the cameras of the fits into `tools/dodeca/layover.json`; then `export.gen.ts` and `layover.py` of `tools/dodeca/` work as for the other dodecahedra. Only the camera is fitted there. "Wrong" has all cuts about 8 % off and its own best camera; the goal is a Dice of 0.85 on two photos. On stickerless puzzles the distance of the photo's dark seams from the model's says more than the colours (median, in % of the picture's width).

| Puzzle | Photo | Dice | Dice, wrong cuts | Seams, right / wrong | Best and worst face |
|---|---|---|---|---|---|
| planets | museum 02890-02 | 0.965 | 0.940 | 0.5 % / 1.0 % | 0.98 / 0.94 |
| planets | museum 02890-03 | 0.970 | 0.920 | 0.47 % / 0.78 % | 0.98 / 0.90 |
| planets | museum 02890-04 | 0.928 | 0.868 | 0.34 % / 0.84 % | 0.96 / 0.22 |
| shengshou-crazy-megaminx | CubeIn b 04 | 0.926 | 0.908 | 0.31 % / 1.25 % | 0.96 / 0.17 |
| shengshou-crazy-megaminx | CubeIn c 01 | 0.956 | 0.970 | 0.22 % / 1.53 % | 0.96 / 0.91 |
| calvins-crazy-megaminx | store 00 | 0.857 | 0.616 |  | 0.90 / 0.76 |
| calvins-crazy-megaminx | museum 10357, Advance 01 | 0.856 | 0.585 |  | 0.90 / 0.79 |
| calvins-crazy-megaminx | museum 10357, Advance 04 | 0.819 | 0.581 |  | 0.85 / 0.77 |
| aj-double-crazy-megaminx | CubeIn 05 | 0.886 | 0.707 |  | 0.93 / 0.77 |
| aj-double-crazy-megaminx | CubeIn 01 | 0.865 | 0.708 |  | 0.90 / 0.79 |
| mf8-triple-crazy-megaminx | museum 12499-01 | 0.896 | 0.662 |  | 0.93 / 0.80 |
| mf8-triple-crazy-megaminx | museum 12499-02 | 0.915 | 0.658 |  | 0.94 / 0.85 |
| mf8-triple-crazy-megaminx | museum 12499-08 | 0.879 | 0.655 |  | 0.89 / 0.78 |
| mf8-crazy-curvy-megaminx | CubeIn 02 | 0.883 | 0.699 |  | 0.93 / 0.81 |
| mf8-crazy-curvy-megaminx | CubeIn 03 | 0.899 | 0.688 |  | 0.92 / 0.88 |
| mf8-crazy-curvy-megaminx | CubeIn 04 | 0.891 | 0.695 |  | 0.94 / 0.81 |

Sheets: `fit-out/dodeca/layover/<key>.png`. The worst faces are those seen nearly edge-on.

- The planets differ only in how they turn, so one layover stands for all eight. The museum shows the same three photos for Earth, Jupiter and Mars; they are three views of one puzzle.
- **Below the goal:** Calvin's 10357-04 with 0.819; its other two photos pass. Both 10357 pictures are photos of the Advance edition, which look squashed; they were stretched back by the factor that fits best. Its padlocks sit on other faces, so the model without padlocks was laid over them.

## What is a guess, and what is left out

- **AJ Double: which face is of which kind.** TheCubicle says four of each. Half-turned layers on its photos show white, blue and yellow as faces that turn whole. The other nine are a guess: red as the fourth of these, and the four opposite faces as those where both circles stay.
- The sun emblem moulded into the middles of the planets and the makers' logos are not drawn.
- ShengShou's pieces are a little more rounded at the pits than drawn.
- There is no solver ladder (`?rungs=1`) for these puzzles.
