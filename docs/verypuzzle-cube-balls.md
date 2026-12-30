# VeryPuzzle's balls with a cube's axes

Four balls made by VeryPuzzle Co. Ltd (Hong Kong) in 2020. Their layers turn about the axes of a cube: six faces, eight corners, twelve edges. They run on the engine of [`src/assorted`](../src/assorted) ([assorted.md](assorted.md)); all of them are in [`families/axisballs.ts`](../src/assorted/families/axisballs.ts).

| Puzzle | App name | What turns | Cuts (degrees from the axis) | Parts | Stickers | Colours | Size |
|---|---|---|---|---|---|---|---|
| [Stingray (#76)](https://verypuzzle.com/product/76-stingray/) | `verypuzzle-stingray` | corners 120°, edges 180° | corners 28, edges 22 | 50 | 144 | 24 | 95 mm |
| [CORD V1.0 (#77)](https://verypuzzle.com/product/77-cord/) | `verypuzzle-cord` | faces 90°, corners 120°, edges 180° | faces 37.5, corners 28, edges 22 | 146 | 204 | 12 | 95 mm |
| [Crazy Chopper (#78)](https://verypuzzle.com/product/78-crazy-chopper/) | `verypuzzle-crazy-chopper` | faces 90°, edges 180° and at 70.53° | faces 39, edges 39 | 98 (92 on the card) | 152 | 8 | 115 mm |
| [Crazy Chopper F1 (#79)](https://verypuzzle.com/product/79-crazy-chopper-f1/) | `verypuzzle-crazy-chopper-f1` | the same | the same, and two more cuts in each of 24 overlaps | 146 | 200 | 8 | 115 mm |

## Left out: C1O3-M5 (#86)

Its card gives faces at 35° and corners at 45°, 74 parts and 132 stickers. That is part for part the Super Gem III Cube Tetradecaminx, which the app has as `super-gem-iii-cube-tetradecaminx`: every part lies in the same set of layers, and the layers turn the same way. Only the shape is a ball. `python tools/cubeballs/same.py` compares the two, and the other four balls with the puzzles nearest to them:

- The **Crazy Chopper** is DaYan's Gem Cube VII with one more kind of part, the six middles of the faces. They show four colours, so their turns count. That makes it a puzzle of its own.
- **Stingray:** the YuXin Corner Helicopter 2×2 also turns corners and edges, but its corners are halves. The Tangram Cube, Flower Copter and Butterflower are cut to other depths.
- **CORD:** no puzzle of the app turns about all 26 axes.

## Where the numbers come from

**Angles.** Every cut is a cone with its tip in the middle of the ball. The maker prints the half angles on the card of each puzzle as a "Topological Print": `C37.5O28RD22` is cube 37.5, octahedron 28, rhombic dodecahedron 22.

The photos agree. `tools/cubeballs/snap.py` finds the middle of the groove beside each point of every cut and solves for the camera, and then once more with the angles free as well:

| Photo | Faces | Corners | Edges |
|---|---|---|---|
| Stingray 76-1, 76-3 | – | 27.8, 27.9 (card 28) | 21.7, 22.0 (card 22) |
| CORD 77-3, 77-4 | 37.5, 37.7 (card 37.5) | 27.9, 28.1 (card 28) | 22.1, 21.9 (card 22) |
| Crazy Chopper 78-1, 78-3 | 39.1, 39.2 (card 39) | – | 39.1, 39.1 (card 39) |
| Crazy Chopper F1 79-1, 79-3 | 39.2, 39.2 (card 39) | – | 39.0, 38.9 (card 39) |

The grooves lie 1.0 to 1.5 pixels (median) from where the card's angles put them, on photos 450 to 520 pixels wide. Every angle is within 0.3° of the card. The model uses the card's numbers.

**Parts and stickers.** The cuts alone give the numbers on the cards, with one difference: the card of the Crazy Chopper says 92 parts and leaves out the six middles of the faces. That of the F1 says 146 and counts them (98 + 48). The cards of both say 12 colours. The photos show eight, one for every corner, and only eight give 152 and 200 stickers.

**The extra cuts of the F1.** Where two edges overlap on a face, two more grooves cross the overlap. Unrolled round the middle of a face, they cross its diagonal at 19.6° and 31.6° (mean of four overlaps on one photo). Two cuts carried along by an edge that turned 70.53° fall there: that of the next edge (39 − 19.47 = 19.53°) and that of a face (70.53 − 39 = 31.53°). Both bend the way the photo shows, and it does not matter which of the two edges turned. So the model has no fitted number here.

**Jumbling.** An edge of the Choppers stops at 180° and also at 70.53° and 109.47° (arccos ±⅓), where its cuts line up with some of its neighbours'. The Stingray and CORD have no such stops.

**Colours.** Photos show 15 of the Stingray's 24 and all eight of the Choppers', each seen from two sides that agree. Three photos of CORD show ten of its twelve. Two of those, grey and silver, shine so much that their exact shade is uncertain.

**Prints.** The outline of a stingray with its tail and the mark beside it are traced off a photo (`tools/cubeballs/trace.py`). So is the black bone on the edges of CORD.

## Guesses

- **Stingray:** the nine colours on the side no photo shows (`STINGRAY_GUESSED`).
- **CORD:** the colours of the edges DL (a brown sliver on the rim of one photo) and DR (on none).
- **Inside:** the pieces are hollow below 0.55 of the radius. No photo shows the inside.
- **Stickers:** the woven pattern of the foil is left out; the colours are plain.

## Scrambles

Every scramble is a list of legal turns played from the solved ball, and undoing them all solves it. Measured over 40 scrambles each with `tools/assorted/mixing.gen.ts`:

| Puzzle | How | Turns | Parts at home at the end of the mixing | Neighbours still together, mean |
|---|---|---|---|---|
| Stingray | random turns | 50 | 58% | 15% |
| CORD V1.0 | random turns | 70 | 24% | 9% |
| Crazy Chopper | algorithms, turns, then a jumbling walk | 78 to 87 | 25% | 7% |
| Crazy Chopper F1 | the same with other algorithms | 121 to 131 | 17% | 10% |

- **Stingray:** 26 of its 50 parts lie on the axes and never leave their place, so 58% is little more than those. Its six middles never move at all.
- **Crazy Chopper:** plain turns leave the 24 parts where two edges overlap outside the faces in four sets of six. `UF+ BL2- UL BL- D UF2+` joins them.
- **Crazy Chopper F1:** plain turns never part the three slices of an overlap. `UF- UR+ FL+ UF FL- UR- UF+` does it along one extra cut. The other cut was found only by setups that a middle turn takes to themselves (`tools/cubeballs/mirror.gen.ts`): `DR- UL- UR+ DL+ UF DF F2 DF UF DL- UR- UL+ DR+`, and `BR2- BL2- DR2+ UL2+ UF DF F2 DF UF UL2- DR2- BL2+ BR2+` for both cuts at once. Each round of the scramble plays the one that parts the most pairs still together. All three also join the four sets of six.
- **The weakest spot:** of the three pairs of slices in an overlap of the F1, one is still together in 65% of the overlaps, the others in 24% and 9%.

## Against the photos

`tools/cubeballs/layover.py` draws the model from the fitted camera and compares its stickers with the coloured parts of the photo (Dice, 1 is a perfect match). The control is the same model with every cut moved.

| Photo | Stickers | Control | Right colour |
|---|---|---|---|
| Stingray 76-1 | 0.89 | 0.71 | 1.00 |
| Stingray 76-3 | 0.87 | 0.72 | 0.99 |
| CORD 77-3 | 0.79 | 0.65 | 0.62 |
| CORD 77-4 | 0.77 | 0.59 | 0.93 |
| Crazy Chopper 78-1 | 0.84 | 0.64 | 0.99 |
| Crazy Chopper 78-3 | 0.92 | 0.71 | 0.86 |
| Crazy Chopper F1 79-1 | 0.93 | 0.67 | 0.98 |
| Crazy Chopper F1 79-3 | 0.88 | 0.63 | 0.79 |

**CORD misses the 0.85 target on both photos**, even though the two edges in grey and silver foil are left out of its scores, because the photo cannot tell them from the glossy black plastic.

Counting only the bright edge that faces the camera gives 0.80 on both (controls 0.63 and 0.64). By eye the grooves and frames lie right; the shine on the black insides of the frames counts as sticker, and the lowest scores are the small parts where three cuts overlap (0.67 and 0.71) and, on 77-4, the face middles (0.62).

The border, ring and taper widths of the stickers were set by hand after a first layover on these same photos, so the scores are not an independent test of those widths. The cut angles come from the maker's cards and were not tuned.

Photos 77-1, 78-2, 79-2 and 79-4 show a layer in mid-turn and are not in the tables. On 77-1 the front face is turned by some 20°, which was noticed only after it had scored 0.65 (control 0.54): the corners, for one, which that layer does not hold, score 0.89, and the parts inside it 0.50 to 0.74.

## Tools

In `tools/cubeballs`: `same.py` (are two puzzles the same part for part), `ball.py fit` and `snap.py` (camera and cut angles from a photo), `ball.py flat` (a photo unrolled round an axis), `extra.py` and `arc.py` (the extra cuts), `part.gen.ts`, `mirror.gen.ts` and `reach.gen.ts` (algorithms for the F1 and where they carry its parts), `trace.py` (the prints), `colors.py` (colours by part), `layover.py`. The photos are not in the repository; they are on the product pages above.
