# Ten puzzles that turn like a 2×2×2

Ten puzzles from TheCubicle with three cuts through the middle in all sorts of solids (the QiYi 2×2 FTO has the four cuts of a Skewb). They run on the engine of
[`src/assorted`](../src/assorted) ([assorted.md](assorted.md)); their cuts and sizes are in [`families/twos.ts`](../src/assorted/families/twos.ts).

The House (Circus) is finished but hidden from the production build (`UNRELEASED_PUZZLE_TABS`).

| Puzzle | `?puzzle=` | What it is | Pieces | Changes shape |
|---|---|---|---|---|
| [QiYi Sail 2×2](https://www.thecubicle.com/products/qiyi-sail-2x2) | `qiyi-sail-2x2` | The plain 2×2×2 | 8 | no |
| [ZePuzzles LevinStone 2×2](https://www.thecubicle.com/products/zepuzzles-levinstone-2x2) | `zepuzzles-levinstone-2x2` | A 2×2×2 leaning in a cube that narrows to one end; designed by Xsquared (裂纹石墩) | 8 | yes |
| [Square Wheel 2×2 (Ji Mod)](https://www.thecubicle.com/products/square-wheel-2x2-ji-mod) | `square-wheel-2x2-ji-mod` | A Square-1 layer on each side of a 2×2×2 | 56 | yes |
| [XingLun Star 2×2](https://www.thecubicle.com/products/xinglun-star-2x2) | `xinglun-star-2x2` | Twelve points, close to Escher's solid | 8 | no |
| [QiYi 2×2 FTO](https://www.thecubicle.com/products/qiyi-2x2-fto) | `qiyi-2x2-fto` | An octahedron that turns like a Skewb (Skewb Diamond) | 14 | no |
| [DianSheng 2×2 House (Circus)](https://www.thecubicle.com/products/diansheng-2x2-house-circus) | `diansheng-2x2-house-circus` | A house whose walls are cut 45° away from its roof | 8 | yes |
| [Lefun 2×2 Dart](https://www.thecubicle.com/products/lefun-2x2-dart) | `lefun-2x2-dart` | A two-layer cheese as a six-pointed star, round a split disc | 14 | no |
| [Calvin's Horror Mirror 2×2](https://www.thecubicle.com/products/calvins-horror-mirror-2x2) | `calvins-horror-mirror-2x2` | A mirror cube with the stickers of a 2×2×2 on the wrong corners (sold elsewhere as SuperSede) | 8 | yes |
| [WitEden 2×2 Megaminx](https://www.thecubicle.com/products/witeden-2x2-megaminx) | `witeden-2x2-megaminx` | A Megaminx round a 2×2×2, whose discs stay put when a side turns | 272 | yes |
| [LanLan 2×2 Dodecahedron](https://www.thecubicle.com/products/lanlan-2x2-dodecahedron) | `lanlan-2x2-dodecahedron` | A 2×2×2 in a dodecahedron | 8 | yes |

## Moves

`U D F B R L` turn a half by 90°. The FTO's halves are named after the octahedron's sides and turn by 120°. Four puzzles have more:

- **House:** `d` turns the walls by 45° under the roof. The shop says it "needs to be offset to be fully functional". In the solved house only `U`, `D` and `d` are free; after `d` all six halves are.
- **Square Wheel:** `wU` and so on turn a Square-1 layer by 15°. In the solved puzzle an edge of every layer lies across a cut, so no half can turn. A half is free once the four layers it cuts are each
  turned to a place where a cut lies along it, as the shop says ("offset each square one layer slightly to make a single turn").
- **WitEden Megaminx:** 24 names of two letters turn a side by 72°. The solid has twelve sides, but a quarter turn of a half puts sides in twelve other places, so there are 24 (`UR` leans from up towards right, `RU` from right towards up).
  It also jumbles: `R+` and `FU5+` turn to the next, or fifth, stop. Its own section is below.
- **Dart:** `U` and `D` turn a ring of six points by 60° and leave the disc behind; `/` turns half the star over, only along the split of the disc.

The app shows blocked turns in red and refuses them. **Check of the drawn pieces:** `tools/assorted/meshclash.gen.ts` plays three scrambles of each puzzle with all vertices of the meshes and looks whether a piece reaches across the cut it has to slide
along. In 878 turns none did.

## Scrambles

Every scramble starts from solved, and lists and plays each turn; undo takes it back to solved. Random turns alone do not work on four of them:

- **House:** `d` first, then 14 halves. It never uses the 45° turn again, so it always ends out of shape.
- **Square Wheel: line up, then turn.** The scramble picks a half, turns each layer that crosses its cut to a random place where it no longer does, then turns the half, and looks one step ahead so that another half can be
  freed afterwards. A way that ends with nothing free but the last turn's inverse is thrown away, and so is one that ends in the solid's own shape. 12 halves. The WitEden had this scramble too, until 2026-12-28.
- **Dart:** both rings by random steps, then `/`, 13 times. The disc is only split along one line, so nothing else would reach the pieces beside it.

40 scrambles each. "At home" is the share of pieces in their place, "together" the share of neighbours that still belong together.

| Puzzle | Turns | At home | Together |
|---|---|---|---|
| Sail | 12 | 0.13 | 0.06 |
| LevinStone | 14 | 0.05 | 0.05 |
| Square Wheel | 52 | 0.02 | 0.05 |
| Star | 12 | 0.13 | 0.06 |
| FTO | 14 | 0.19 | 0.08 |
| House | 15 | 0.03 | 0.01 |
| Dart | 35 | 0.20 | 0.08 |
| Horror Mirror | 14 | 0.05 | 0.06 |
| WitEden Megaminx | 175 | 0.01 | 0.01 |
| LanLan Dodecahedron | 14 | 0.14 | 0.04 |

Random places would leave 1 of 8 corners at home (0.125).

## The WitEden 2×2 Megaminx

The first version (2026-12-26) turned a whole centre with its side. That was wrong: the round disc in the middle does not turn. Corrected on 2026-12-28 from two videos of the real puzzle and the solving thread on the Twisty Puzzles forum.

**What it is made of.** Inside is a 2×2×2. Each of its eight corners carries three half discs, one in the middle of every side it reaches (8 pieces). Round each disc lies a pentagon with a round hole, cut into two along one line, which
turns with the side (24). The edges are cut into four (120), the corners into six (120).

| Evidence | What it shows |
|---|---|
| [Unboxing by twistypuzzling](https://www.youtube.com/watch?v=c9zhvzeQKzM), 5:21 | The green side has turned by 144°. The line of its ring went along; that of its disc still points at the dark blue side, as in the solved puzzle |
| [Unboxing by martywolfman](https://www.youtube.com/watch?v=wGC3FU6kyxc), 17:08 | "matching up the outer centers with the inner centers": what a half needs before it can turn |
| The same, 11:10 to 12:15 | A half turned part way, a side of two colours turned by 180°, the half turned back: the rings have changed halves, the discs have not |
| [Forum thread](https://twistypuzzles.com/forum/viewtopic.php?t=31229) | Halves have twelve stops and sides ten. The model has the same: a half stops at every 90° and 26.6° either side of it, a mixed side every 36° |
| The same, "Rotating centers", 24 turns | Played on the model it turns one ring by itself and moves nothing else. This checks the other cuts; a disc that is one with its ring would pass it too |

**When a half can turn:** when on each of the four sides it runs through the line of the ring matches that of the disc, straight or upside down (a side turned by 180°).
**Stops offered.** From the solved puzzle a half stops at 63.4°, 90°, 116.6° and 180°. At 26.6° nothing new can turn until quarter turns have mixed the 2×2×2; the app offers that stop only where it frees something.
**Left out:** while a half stands part way, the sides that lie wholly in it could turn as well. They are in none of the 24 places then and have no button.

**Why random turns do not scramble it.** Side turns move corners and edges whole. Only a half parts them, and only the four corners and four edges that lie across its cut at that moment; a corner needs three different cuts. The old scramble, 93 turns
on average, left 43 % of the pieces that belong to one corner, edge or centre beside each other. It also never jumbled: halves only turned by 90°,
as the app had none of the stops above.

**The scramble now** ([`halving.ts`](../src/assorted/halving.ts)) searches anew each time:

1. Quarter turns of halves mix the 2×2×2 with its discs and end in the shape of the solid.
2. A beam search. In that shape every turn is a permutation of places, so some 450 sequences are compared each round. One is a few side turns that bring whole corners and edges onto a cut, turns that match its four lines, and then the half: turned over
   (`R2`), or `R+ FU5+ R-`, which swaps half of one side with half of another (`R+ FU5+ BD5+ R-` does two such pairs at once). The five best go on, until no pair is left.
3. A walk over all stops, judged by how much of the outside still belongs to one dodecahedron. It does not bring pairs back together.

| 24 scrambles | Before | Now |
|---|---|---|
| Pieces of one corner, edge or centre still together | 43 % (worst 63 %) | 0.0 % (worst 0.4 %) |
| Edge halves on one side still together | 53 % | 0 % |
| Neighbours in the 2×2×2 still together | 6 % | 0.3 % |
| Sum of squared shares of the outside that is still one dodecahedron | 0.54 | 0.23 |
| Turns | 93 | 175 |

`tools/assorted/minxbase.gen.ts` measures both. In 518 turns of three scrambles no drawn piece reached across a cut.

## Fit and layover

`tools/twos/levinstone.py` and `proportions.py` fitted camera and proportions together to corners marked by hand on shop photos.

| Puzzle | Fitted | Error of the marks |
|---|---|---|
| LevinStone | small end 0.761 of the big one, height 2.025, cuts meet 0.21 below the middle, lean 65.3° | 3.3 px |
| Square Wheel | layers 0.692 wide, 0.374 high, disc 0.97 | 3.4 px |
| Star | hollows at 0.6125 ± 0.012; 0.6 used | 3.6 px |
| House | depth 0.725, base 0.725, walls 0.72 high (half the roof's width is 1) | 4.7 px |
| Dart | thickness 0.364, disc 0.326; the notches fit six points of 60° | 1.7 px |
| Horror Mirror | cuts 0.187, −0.090 and 0.387 from the middle | 3.9 px |
| WitEden | sides cut at 0.694 ± 0.014 of the way out | 3.8 px |

Then `tools/assorted/lay.py` laid the app's **final meshes** over the photos. "Wrong" is the same model with the wrong sizes. Dice, 1 being a perfect match, compares stickers, or whole coloured faces on the stickerless ones. Lines: the share of
lines that have one in the other picture close by. Sheets: `fit-out/<puzzle>/layover.png` (not in git).

| Puzzle | Dice | Wrong | Lines | Lines, wrong |
|---|---|---|---|---|
| Sail | 0.923 | 0.876 | 0.913 | 0.773 |
| LevinStone | 0.940, 0.939, 0.929 | 0.902, 0.886, 0.869 | 0.904, 0.897, 0.893 | 0.788, 0.747, 0.717 |
| Square Wheel | 0.861 | 0.814 | 0.971 | 0.948 |
| Star | 0.925, 0.916 | 0.925, 0.904 | 0.520, 0.553 | 0.301, 0.349 |
| FTO | 0.930, 0.931, 0.918 | 0.817, 0.820, 0.837 | 0.916, 0.925, 0.915 | 0.634, 0.640, 0.684 |
| House | 0.952, 0.944 | 0.926, 0.911 | 0.879, 0.719 | 0.785, 0.604 |
| Dart | 0.952 | 0.945 | 0.499 | 0.172 |
| Horror Mirror | 0.948, 0.912 | 0.935, 0.899 | 0.889, 0.817 | 0.858, 0.790 |
| WitEden | 0.944, 0.919 | 0.936, 0.344 | 0.642, 0.532 | 0.716, 0.607 |
| LanLan | 0.933, 0.901, 0.797 | 0.892, 0.851, 0.781 | 0.963, 0.852, 0.665 | 0.905, 0.748, 0.640 |

- **Sail, Square Wheel and Dart have only one photo** that could be used, so they miss the goal of two.
- **Star and Dart:** whole faces barely tell the right model from the wrong one; the lines do.
- **WitEden:** measured in the first version, which had the same outside; the shop photos were not at hand to lay the new one over them. The size of the disc (0.148) also fits a frame of the video below (0.143).
- **WitEden, first photo:** neither number tells them apart, and the wrong model even has the better lines. The size of its sides rests on the marked corners. The second photo shows a half in mid-turn. The model was
  given the same turn, `U` by 121° (tried in steps of 7°), and shows the same colours in the same places.
- LanLan's third photo is low because a pale sticker melts into the background.

## What is a guess

- **House:** its back was never shown and repeats the front. The clown, banner, door and windows are redrawn simply, not copied.
- **Dart:** nobody describes the disc. That it stays when a ring turns, and that it is split along one line only, comes from the photo and from the DianSheng 2-Layer Super Square Star, which works that way. The colours of the bottom (dark blue) and of the two back points (red, white) are read off thin rims on the photo.
- **Star, LevinStone, LanLan, FTO, WitEden:** colours of sides that no photo shows.
- **Square Wheel:** the layers stop every 15°, the step at which corners of 60° and edges of 30° meet a cut. The real layers may stop anywhere.
- **No solver ladders** for any of the ten.
