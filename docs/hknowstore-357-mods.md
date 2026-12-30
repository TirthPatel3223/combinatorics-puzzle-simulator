# The 3×5×7 mods (HKNowStore chunk 25)

Four of Manqube's 3×5×7 puzzles, on the engine in `src/gridmods` (specs in `mods357.ts`).

| Puzzle | Manqube page | Body |
| --- | --- | --- |
| 3×5×7 Axis Cube | [3x5x7-axis-cube](https://manqube.com/puzzles/3x5x7-axis-cube/) | a cube, the mechanism turned 60° about a long diagonal |
| 3×5×7 Fisher Cube | [3x5x7-fisher-cube](https://manqube.com/puzzles/3x5x7-fisher-cube/) | a square prism, the upright cuts at 45° to its sides |
| 3×5×7 Mirror Cube | [3x5x7-mirror-cube](https://manqube.com/puzzles/3x5x7-mirror-cube/) | a cube, off the mechanism's middle |
| 3×5×7 Curvy Mirror Cube | [3x5x7-twisty-mirror-cube](https://manqube.com/puzzles/3x5x7-twisty-mirror-cube/) | a mirror cube with twisted sides |

The maker sells the last one as the Twisty Mirror Cube; HKNowStore's "Curvy Mirror" is taken to be that puzzle (same
price and photos at other shops). The app's plain 3×5×7 (`src/cuboids`) has none of these bodies, so none was dropped.

## Turns

The mechanism is that of the 3×5×7 in `src/cuboids`: five layers from left to right (thin, thin, thin between two thick
ones), three from bottom to top, seven from back to front. The maker calls it a bandaged 7×7×7. Twelve layers turn:
U, D, R, 2R, L, 2L, F, 2F, 3F, B, 2B, 3B. The three middle slices are not offered, as on the 3×5×7.

A turn is made when no piece lies across its cut, the rule of the 3×5×7 Extended in `src/cuboids`: every layer takes
quarter turns and half turns when nothing is in the way. A thick piece turned into another direction then reaches past a
cut and blocks the layers there, so from a scrambled state some turns are refused. Every layer turns from solved.

## What is measured and what is guessed

Lengths were fitted to the maker's photos, in halves of the body's side or in thin layers. The numbers are the
constants at the top of each body in `mods357.ts`.

- **Mirror** (`MIRROR357`): a thin layer is 0.197 of half the cube's side; the cube's middle lies (−0.152, −0.095,
  −0.069) from the mechanism's. Fitted to the grooves of five photos; the cube came out square to within 0.2%.
- **Fisher** (`FISHER357`): the sides are 10.97 thin layers apart and the top and bottom 8.09, both middles as the
  mechanism's. Fitted to the middles of the stickers of three photos (median miss 2.4 px of about 1600).
- **Axis** (`AXIS357`): the cuts run along (2,2,1), (−2,1,2) and (1,−2,2) thirds of the cube's axes. A thin layer is
  0.157 of half the side and the mechanism sits in the middle. Fitted to the middles of the stickers of three photos,
  each side mapped from its corners (41 to 48 stickers matched a photo, median miss 6 px).
- **Curvy Mirror** (`CURVY`): half the side is 5.879 thin layers. Every side is flat inside four equal arcs, the same
  on all six. Each arc starts in a corner, touching the edge there, with a radius of 2.50 halves of the side; a free
  circle through the traced points (radius 2.05) misses them by 0.10 layers, this one by 0.15. Between the arcs one
  strip per edge leads from side to side, so each side meets the next in a sharp edge along the shallower arc.
  **Guesses:** the shape of the strip's cross-section (taken from the maker's 4×4 Curvy Mirror, which has the same
  body, as measured for chunk 26), and the sixth side, which is in no photo. The maker's M is left out.
- **Colours:** the usual six on the Axis and the Fisher, one yellow on the Curvy Mirror, silver foil on the Mirror as in
  the maker's photos (HKNowStore's listing names a pink sticker on the same cube).

The Curvy Mirror's stickers are painted on the body (`skin: 'paint'`): plates laid on as pieces of their own cut under the
folds of its sides and showed black dashes. `paint.ts` divides their borders a little more coarsely than usual to keep the
mesh small. Its sides are a grid of their own in `csg.ts`, folded along the arcs: points near an
arc are moved onto it and the normals beside it are taken per triangle, or the fold is drawn as a saw.

## Scrambles

Random turns do not mix these: after about six moves thick pieces block most layers and the same few turns are left.
`tools/gridmods/search.gen.ts` found algorithms that part what those turns leave together: 13 commutators of half
turns, such as `[2R2, 2F2]` and `[U D, 2L2]`, shared by all four (`MODS_357` in `algorithms.ts`). A scramble is 8
rounds of set-up turns and one of these, then 24 short runs of turns, each picked because it parts pieces that still sit
together and leaves at least 6 of the 12 layers free; left to the first aim alone it ended with only U and D free. Every
move is listed and played from solved. Turns of one layer that only turns about the same axis lie between are listed as
one (`tidy`).

Over 12 seeds: 53 to 85 moves, all twelve layers turned, 6 or 8 layers free at the end, 23% of the moves quarter turns,
87% of the pieces displaced or turned, 4% of the pairs that only one cut parts still together, and every kind of piece
moves (a face's middle piece can only turn where it is).

## Layover

The app's final meshes laid over the maker's photos with `tools/gridmods/layover.py` (only the camera is fitted), three
photos each. "Wrong" is the first photo with every cut moved by 0.08 of half the side. Sheets and numbers are under
`fit-out/gridmods/layover/<id>/`.

| Puzzle | Dice, three photos | Wrong |
| --- | --- | --- |
| Axis | 0.852, 0.880, 0.863 | 0.793 |
| Fisher | 0.899, 0.911, 0.909 | 0.846 |
| Mirror | 0.933, 0.926, 0.897 | 0.846 |
| Curvy Mirror | 0.894, 0.882, 0.908 | 0.787 |

The photos are the maker's shop pictures, cropped, and are not committed. The borders of the Mirror and the Curvy Mirror
were set to what the layover reads off the photos.
