# VeryPuzzle Megaminx Ball C1

Interactive 3D simulator at `?puzzle=verypuzzle-megaminx-ball-c1` (library group *Megaminxes in Other Shapes*). It runs on the
engine of `src/dodeca`; its own code is `src/dodeca/hexball.ts` (cuts, colours, turns) and `src/dodeca/hexmix.ts` (scramble).
Tests: `tests/dodeca/hexball.test.ts`. Tools: `tools/dodeca/c1*.`

## 1. The real puzzle

| Fact | Source |
| --- | --- |
| VeryPuzzle #60, "Megaminx Ball V1.0 - C1"; released 2020/08/12, 95 mm, 12 colours | maker's card |
| Two opposite faces turn by 60°, ten by 72° "when aligned" | maker's card |
| Designer Leslie Le | Twisty Puzzles museum, search extract only |
| How it behaves (section 3) | [PeteTheGeek196's tutorial](https://www.youtube.com/watch?v=tRNa_bR_r_c) |
| Photos | lifestyle.brando.com (5), the maker's own pictures |

HKNowStore sells it as "Megaminx Ball V1.0 Plus (#60)", CB4711. The number and the picture are those of the C1. What "Plus" stands for was not found.

**Not built: 9th Megaminx Ball, D9 (#73), CB5016.** The maker's card gives 122 moving parts, 192 stickers and twelve faces that
turn by 72°. The museum calls it equivalent to the Curvy Starminx, and `mf8-curvy-starminx` in the app has the same 122 pieces, 192
stickers and turns. It is the same puzzle as a ball.

## 2. Model

- The twelve axes of a dodecahedron, each with a flat cut through the ball. All circles have the same size: 0.7535 rad, 43.17°,
  from the axis. They must be equal, or a row of three pieces from a hexagon would not fill the place of one in a pentagon.
- **U and D are the hexagons.** Inside their circles the neighbours' circles stand every 60°, but outside there are still five
  neighbours, every 72°.
- **66 pieces, 126 stickers:** 2 hexagon middles, 12 edges and 12 corners in the hexagons; 10 pentagon middles, 20 edges, 10 corners.
  The maker's card says 70 and 130. Every photo agrees with 66 and 126, so the card's numbers are taken for a slip; not confirmed.
- **Turns:** pentagons 72°. A hexagon is in line with one neighbour at a time. After 60° it is the same neighbour again, and every
  12° another, so a hexagon has 30 places. `U` is 60°, `U+` 12°, `U+7` seven times 12°.

Circles fitted to each photo alone (`c1fit.py`, camera and sizes free):

| Photo | Pentagons | Hexagons | Loss |
| --- | --- | --- | --- |
| Brando 2 (`br2`) | 43.12° | 43.17° | 0.066 |
| Brando 5 (`br5`) | 43.13° | 43.25° | 0.046 |
| Brando 1 (`br1`) | 43.15° | 43.08° | 0.085 |
| maker's picture (`mk1`) | 43.06° | 43.13° | 0.094 |

## 3. Pieces that do not fit: the rule and the tolerance

**The rule is the one every puzzle of this engine has: a face turns only if no piece stands across its circle by more than 0.19 mm**
(`STRADDLE_TOL`, 0.004 of the radius). Nothing was added for pieces that nearly fit, because there are none. A piece either
fits exactly or is far off.

| 3600 looks at a face along three scrambles: about 900 free, 2700 blocked | Across the cut |
| --- | --- |
| faces that can turn | 0.00 mm at most |
| faces that are blocked | 1.96 mm at least, 6.5 mm in the middle of the range |

0.19 mm is what the gap between two pieces of a real puzzle allows. Any tolerance up to about 1.9 mm would give the same puzzle, and
the rounded edges of the pieces are about 1 mm, so the exact value does not matter.

This rule alone gives what the owner of a real one shows in the tutorial. Each line is a test:

- A hexagon can be lined up with only one pentagon at a time, and only that one can then turn.
- Three pieces of a hexagon (corner, edge, corner) that have gone into a pentagon turn with it, but block the faces at both their ends.
- A row of a pentagon that stands in a hexagon turns with the hexagon.
- His three-cycle of corners, `(R' L R L') D (L R' L' R) D'`, runs with a hexagon as the third face and moves three corners and
  nothing else.

## 4. Layover

`sh tools/dodeca/c1lay.sh` renders the app's final meshes, with the hexagon and pentagons turned as on the photo, and fits only the
camera. "Wrong" has cuts 0.08 deeper. Sheets are in `fit-out/dodeca/layover/`.

| Photo | Dice | Wrong cuts |
| --- | --- | --- |
| Brando 1, not used for any size but one\* | 0.947 | 0.709 |
| Brando 2 | 0.941 | 0.685 |
| Brando 5 | 0.954 | 0.711 |
| maker's picture, not used for any size | 0.873 | 0.687 |

\* It was one of three photos for the round black hub in the middle of the pentagons.

The maker's picture scores lower because its hexagon stands halfway between two places in line, and the model's stands at the nearest one, 6° off.

The colours are Brando's. On the maker's own pictures the ten colours lie in another order.

## 5. Scramble

Most faces are blocked most of the time: about three of twelve are free. Plain random turns run to and fro, and after 300 of them
0.41 of the neighbours within a hexagon are still, or again, side by side. A row of three can only leave a hexagon through the one pentagon in line
with it. So a scramble is 300 legal turns, each drawn from all that are possible, weighted by how many faces it opens up, how
seldom those have turned, how many neighbours in the hexagons it parts, and whether the next turn could part some.

Measured over 12 scrambles (`c1mix.gen.ts`), share of neighbours still side by side:

| Neighbours | Plain random turns | Scramble |
| --- | --- | --- |
| hexagon middle and edge | 0.41 | 0.15 |
| hexagon edge and corner | 0.40 | 0.15 |
| pentagon middle and edge | 0.08 | 0.03 |
| pentagon edge and corner | 0.05 | 0.02 |

Every pair was parted in at least 7 of the 12, every face turned at least 9 times in each, and on average 5 of the 24 edges and corners of
the hexagons end in the other hexagon and 8 out in the pentagons. Every turn is legal, listed and played from solved.

## 6. Guesses

- **The inside.** The cuts are taken as flat. Photos show only the outside, and a cone or a ball through the same circle would look and turn the same.
- **Hexagon stops.** Whether a real hexagon clicks at every 12° is not known. Here it stops wherever a neighbour is in line, since no neighbour can turn in between. On the maker's own picture
  a hexagon stands halfway between two such places, so a real one can rest there too.
- The maker's 70 parts and 130 stickers, and the word "Plus" (above).
- Shades of the colours are read off shop photos.
