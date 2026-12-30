# Rhombic Tuttminxes and their relatives (VeryPuzzle)

Five balls with 12 pentagon axes and 30 edge axes, and two bigger relatives of the [Tuttminx](icosahedra.md) with 12 and 20. All are in `src/icosa` (`balls.ts`).

| Puzzle | `?puzzle=` | Maker's no. | Pieces | Stickers | Colours |
|---|---|---|---|---|---|
| Rhombic Tuttminx (V1.0) | `verypuzzle-rhombic-tuttminx` | 63, 2019, 145 mm | 242 | 560 | 80 |
| Rhombic Tuttminx F1 | `verypuzzle-rhombic-tuttminx-f1` | 65, 2019, 145 mm | 362 | 680 | 80 |
| Rhombic Tuttminx F2 | `verypuzzle-rhombic-tuttminx-f2` | 85, 2020, 145 mm | 302 | 452 | 32 |
| Rhombic Tuttminx 66 | `verypuzzle-rhombic-tuttminx-66` | 71, 2019, 145 mm | 266 | 416 | 32 |
| Giga Rhombic Tuttminx | `verypuzzle-giga-rhombic-tuttminx` | 75, 2020, 200 mm | 962 | 1232 | 32 |
| Tuttminx F2 | `verypuzzle-tuttminx-f2` | 89, 2020, 145 mm | 362 | 492 | 12 |
| Rayminx (Gigatuttminx) | `verypuzzle-gigatuttminx` | 61, 2019, 210 mm; Ray Bruner's design of 2013 | 722 | 1112 | 32 |

## Sources

- The product cards and photos on [verypuzzle.com](https://www.verypuzzle.com): year, size, pieces, stickers, the angle of every cut and how far each side turns.
- The Twisty Puzzles museum for names and dates (entries 7517, 7930, 8105 and 4291).
- HKNowStore lists them ([chunk 10](hknowstore-missing-puzzles.md)).

### Where the maker's card is not followed

- **Giga, cuts.** The card gives 24° and 28° for the pentagons. On three photos the grooves are at 19° and 24°, so the model has those.
- **Giga, pieces.** The card says 1097; the cuts give 962. The stickers come out as on the card (1232), so 1097 looks like a slip.
- **F1, stickers.** The card says 580. Its two extra cuts in each of 60 overlaps must add 120 to the plain puzzle's 560, which makes 680. The pieces agree (362).
- **66, edges.** The card also lists 63.4° for the edges. In the model no neighbour can turn after that, so the edges only turn by 180°.

## The cuts

The balls are cut by cones with their tips in the middle, so a cut is just an angle from its axis. The Rayminx has the same cones under the flat sides of a football.

| No. | Pentagons | Edges (E) or hexagons (H) | Also |
|---|---|---|---|
| 63 | 23° | E 23.55° | |
| 65 | 23° | E 23.55° | two cuts in each overlap of two edges, which belong to the edges beside them |
| 85 | 15.05° | E 25.5° | the same kind of cut |
| 71 | 23° | E 23.55° | six lines in every pentagon part instead of five |
| 75 | 19° and 24.05° | E 22.75° and 26.75° | |
| 89 | 27.55° | H 26.65° | cuts in the overlaps of two hexagons |
| 61 | 24.05° and 28.6° | H 28.05° and 32.2° | |

## Turns

- A pentagon stops every 72°. An edge stops at 180°, and at 63.4° and 116.6° (atan 2), where it is out of shape and blocks some of its neighbours: these puzzles jumble. A hexagon of the Tuttminx F2 also stops at 60°.
- The Rayminx has no stops in between.
- **66.** Six parts do not fit five edges. An edge turns only when a line of both pentagons beside it points at it. A pentagon stops every 12°, because that is where the next edge comes into line. When solved, 6 of the 30 edges can turn. A pentagon counts as solved in any position in which its colours are right, since they look the same.

## Scrambles

Random stops alone would soon jam these puzzles, and would never part pieces that only an extra cut parts. So a scramble has up to three steps, all of them real moves that are listed and played:

1. **Turns that keep the shape**, 72° and 180°.
2. **Algorithms** for pairs of pieces that such turns never part (F1, F2 and Tuttminx F2). They were found by search (`tools/icosa/search.gen.ts`), begin and end in shape, and are placed where most pairs are still together:
   - F1 and F2: `eUR2- eUF- eRBR- eUR eRBR+ eUF+ eUR-`
   - F1 also: `eUF- eUR R2' eUF eUR R2 eUR eUF R2' eUR eUF+`
   - Tuttminx F2: `hUF- U2' hUF' U2 hUF U2' hUF+` and `hUF- U2' F2' hUF' U2 F2 hUF' U2' hUF-`
3. **A jumbling walk** from stop to stop, which leaves the puzzle out of shape with something still free to turn.

The 66 has its own: pick an edge, turn both pentagons beside it to line up with it (each by a random one of its six lines), turn the edge, 130 times over; then leave every pentagon at a random stop.

Measured over six scrambles each:

| No. | Moves | Out of shape | Pairs left together that only the extra cut parts |
|---|---|---|---|
| 63 | 160–180 | 51–54 % | |
| 65 | 666–696 | 22–26 % | 6 of 60 |
| 85 | 335–371 | 36–40 % | 7 of 60 |
| 71 | 392–397 | none, it stays a ball | |
| 75 | 307–322 | 52–58 % | |
| 89 | 370–394 | 29–33 % | 3 to 4 of 60 |

F1, F2 and Tuttminx F2 have many small pieces that lie between all cuts even in the middle of a jumble, hence the lower share.

## Checked against photos

`tools/icosa/layover.py` lays the app's own sticker outlines over the maker's photos. 1 is a perfect match; "wrong" is the same puzzle with its cuts moved by about 3° on purpose.

| No. | Photos | Match | Wrong |
|---|---|---|---|
| 63 | 4 | 0.88, 0.87, 0.86, 0.83 | 0.63–0.64 |
| 65 | 3 | 0.84, 0.83, 0.80 | 0.62 |
| 85 | 3 | 0.90, 0.87, 0.85 | 0.70–0.72 |
| 71 | 2 | 0.82, 0.79 | 0.55–0.57 |
| 75 | 2 | 0.85, 0.77 | 0.57 |
| 89 | 2 | 0.85, 0.84 | 0.72–0.73 |
| 61 | 1 | 0.83 | 0.68 |

The goal of 0.85 on two photos is met by 63 and 85 only. The others miss it mostly on narrow stickers, where a pixel or two counts for much. The other two photos of the Rayminx show a layer in the middle of a turn and were not used.

The colours of the 80-colour balls are the app's own, chosen so that neighbours differ clearly.
