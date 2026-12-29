# Big Stingrays and three balls beside them (VeryPuzzle)

Six balls in `src/icosa` (`stingrays.ts`): three with 20 hexagon axes and 30 edge axes, one with the edges only, and two with the hexagons only, whose parts do not fit each other.

| Puzzle | `?puzzle=` | Maker's no. | Pieces | Stickers | Colours |
|---|---|---|---|---|---|
| Big Stingray (IRT V1.0) | `verypuzzle-big-stingray` | 81, 2020, 195 mm | 122 | 360 | 60 |
| Big Stingray F1 (IRT V1.0 F1) | `verypuzzle-big-stingray-f1` | 82, 2020, 195 mm | 302 | 390 | 30 |
| Big Stingray F2 (IRT V1.0 F2) | `verypuzzle-big-stingray-f2` | 83, 2020, 195 mm | 302 | 380 | 20 |
| Rhombic Triacontahedron F1 | `verypuzzle-rhombic-triacontahedron-f1` | 64, 2019, 145 mm | 182 | 332 | 32 |
| Icosahedron Chaotic | `verypuzzle-icosahedron-chaotic` | 67, 2019, 145 mm | 182 | 312 | 12 |
| Icosahedron 77 | `verypuzzle-icosahedron-77` | 68, 2019, 145 mm | 206 | 270 | 12 |

## Sources

- The product cards and photos on [verypuzzle.com](https://verypuzzle.com): year, size, pieces, stickers, colours, the angle of every cut and how far each side turns.
- [globalcube.store](https://globalcube.store/product/verypuzzle-big-stingray-cartoon-alien-ball-childrens-educational-toy-50-axes/) for more of the maker's photos of no. 81.
- HKNowStore lists them ([hknowstore-missing-puzzles.md](hknowstore-missing-puzzles.md)). Its site shuts Claude out and was not opened.

All pieces and stickers are as on the cards, with one exception: the card of the **77** says 202 pieces. The cuts on its photos give 206, and with them exactly the 270 stickers of the card, so 202 looks like a slip.

None of the six is in the app under another name. The nearest is the XJ Curvy Rhombic Triacontahedron Plus: it has the axes of no. 64, but its cuts reach the five-fold corners, which gives 170 other pieces.

## The cuts

Cones with their tips in the middle of the ball, so a cut is an angle from its axis. Fitted to the grooves on the photos (`tools/icosa/stingray.py`, `tools/icosa/seven.py`); the cards print the angle in whole degrees.

| No. | Hexagons | Edges | Card | Also |
|---|---|---|---|---|
| 81 | 17.2° | 15° | I17 RT15 | |
| 82 | 17.2° | 15° | I17 RT15 | the hexagons' cuts a second time in every edge part, turned by 90° |
| 83 | 17.2° | 15° | I17 RT15 | the edges' cuts a second time in every hexagon part, turned by 60° |
| 64 | | 23.5° | RT24 | one more cut in each overlap of two edges, where a neighbour's cut rests after 63.4° |
| 67 | 27.35° | | I27 | six lines in every hexagon part |
| 68 | 27.3° | | I27 | seven lines in twelve parts, six in the other eight |

## Turns

- **81:** hexagons 120°, edges 180°. **82:** hexagons 120°, edges 90°. **83:** hexagons 60°, edges 180°. None of them blocks or changes shape.
- **64** jumbles: an edge stops at 180° and at 63.4° and 116.6° (atan 2), where some of its neighbours are blocked.

### Icosahedron Chaotic

Every hexagon part is cut like a flower with six petals. Two neighbours overlap in one petal, and the cuts of both cannot go on there, so only one of them has its own pattern whole. The arrows on the small triangles point from that one to the other.

- A hexagon always turns by 120°. It turns by 60° only while all three overlaps beside it have its own cuts. The card puts it as "if and only if the edge patterns meet conditions".
- Read off the arrows on two photos: eight hexagons, at the corners of a cube, win all three of their overlaps. The other twelve stand in six pairs, and one of each pair wins the overlap between them. So eight hexagons can turn by 60° when the puzzle is solved.
- The pentagons with a cross never turn.

### Icosahedron 77

- Twelve of the twenty axes carry **heptagons**: seven lines, 51.4° apart. The neighbours stand 120° apart, so a heptagon is in line with only one of them at a time. The next neighbour comes into line every 17.1°, and those are its stops.
- The other eight, at a cube's corners, carry **hexagons**. They turn by 120°, once all three heptagons beside them are in line.
- The heptagons stand in pairs that overlap. One of the two keeps its pattern in the overlap, in its own colour; the other one is in line with it.
- Which one keeps it, and where it points, was read off the maker's photos 2, 4 and 5 (`tools/icosa/seven.py`): the three heptagons round the hexagon in the middle of photo 4 keep theirs, and all three are in line with that hexagon. So this hexagon can turn from solved, and the others on that side cannot. Photo 4 shows just that: it was taken with this hexagon about 20° into a turn. The app has the same round the opposite hexagon, which no photo shows.
- Photo 3 shows the ball after one stop of the green heptagon: it is now in line with its partner, and the partner with its other neighbour. That is what the model does too.
- A heptagon counts as solved in any position in which its colours are right, since they look the same.

## Stickers

- **81.** The outline of a ray (wings, body, bent tail) and its mouth are traced off the maker's photo, unrolled from the ball. The sixty colours are the app's own, chosen so that neighbours differ clearly.
- **82, 83, 68.** Stickers outside the round parts are frames with plastic in the middle. The middles of the heptagons are stars with seven arms.
- **64.** Round bare spots of 4.5° at the edges, where four fields meet.
- **67.** Arrows and crosses are bare plastic. The middles have two stickers to a colour.

## Scrambles

Every scramble is a list of real, legal moves played from the solved puzzle.

- **81, 82, 83** never block, so random turns do: hexagons and edges in turn.
- **64** has pieces that plain half turns never part. After 60 half turns, `eUR2- eUF- eRBR- eUR eRBR+ eUF+ eUR-` (found by search for the Rhombic Tuttminx F1, whose edges are the same) is played up to 40 times where most such pairs are still together. A walk from stop to stop follows and leaves the ball out of shape with something free to turn.
- **67** and **68** need their neighbours lined up first (`src/icosa/petals.ts`): pick a part, turn those beside it that are in its way, then turn it, mostly to a stop between the whole steps, because only those exchange the two kinds of pieces.

Measured over six scrambles each. All moves were legal, and undoing them all gave the solved ball every time.

| No. | Moves | Neighbours still together, by kind |
|---|---|---|
| 81 | 260 | 1 to 11 % |
| 82 | 320 | 0 to 10 % |
| 83 | 320 | 0 to 8 % |
| 64 | 375 to 406, 26 to 31 % of the pieces out of shape | 0 to 2 %, one kind 20 % |
| 67 | 420 | 0 to 13 %, one kind 35 % |
| 68 | 540 to 596 | 0 to 13 % |

Left out of the last column are pieces that only turn on the spot: the middle of an edge stands right again half the time by chance, that of a hexagon a third of the time. In the 68 the middle of a hexagon and the three pieces at its sides can never part, because nothing else holds them.

## Checked against photos

`tools/icosa/layover.py` lays the app's own sticker outlines over the photos. 1 is a perfect match; "wrong" is the same puzzle with its cuts moved by about 3° on purpose.

| No. | Photos | Match | Wrong |
|---|---|---|---|
| 81 | 2 | 0.90, 0.91 | 0.76–0.77 |
| 82 | 2 | 0.85, 0.82 | 0.61–0.64 |
| 83 | 3 | 0.84, 0.84, 0.82 | 0.64–0.66 |
| 64 | 2 | 0.91, 0.89 | 0.77–0.77 |
| 67 | 2 | 0.92, 0.88 | 0.73–0.74 |
| 68 | 3 | 0.86, 0.90, 0.89 | 0.58–0.63 |

The goal of 0.85 on two photos is met by 81, 64, 67 and 68. The 82 meets it on one photo and the 83 on none. Three things hold those two down, as their sheets show:

- One round part stands turned on the photos, and not by a whole step, while the model has every part at home.
- The thin frames round the black fields count for much, and the bare plastic in them shines on the photos.
- Where two colours meet on one piece, the real gap is narrower than elsewhere. The app has the same border on every side.

The comparison allows for two things that are not errors of the model: the crosses of the 67 may stand in any of their five ways, and the hexagon that photo 4 of the 68 shows in the middle of a turn is turned with it (0.90 for that photo, and 0.80 without). The same is allowed to the wrong model.

Photo 3 of the 82 and photo 3 of the 68 show a turned layer and were not used. The second photo of the 81 is a shop's; all others are the maker's.

## Guesses

- **67:** which of two hexagons wins on the side that no photo shows (three of the six pairs).
- **68:** which heptagons keep the shared part on the far side, and that they point to the opposite hexagon. Whether a solved 68 leaves the maker like this is not said anywhere; it is how it lies on three of the maker's photos.
- **68:** 206 pieces, against 202 on the card.
- **All six:** which colour lies where on the far side. The colours are the app's own, only the pattern of fields is the maker's.
- **67:** the cross on a pentagon may stand in any of five ways; on the photos they differ.
