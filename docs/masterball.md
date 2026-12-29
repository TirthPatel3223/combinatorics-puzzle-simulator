# Masterball: research notes

Géza Gyovai's ball of 32 pieces (US patent 4,856,786, 15 August 1989), sold from 1992 on as the Masterball, the Rainbow or the Geomaster.
Built in `src/masterball/`, a small engine of its own; the page, the panel, the notation reader and the scramble box are the shared ones.
No puzzle in the app has the same pieces and turns.

## What is known

- Eight segments like those of an orange, cut into four layers: 32 pieces. Each layer turns by eighths, and half the ball turns by 180°
  along any of the seams ([Jaap's page](https://www.jaapsch.net/puzzles/master.htm)).
- All 16!² = 437,763,136,697,395,052,544,000,000 arrangements can be reached (Jaap). `tools/masterball/group.py` finds the same number
  from the turns of this engine.
- The Rainbow has eight colours, one per segment. 80 mm across, 149 g, made by Gawela AG in 1992. The layers click at eight places, and
  all four have to be on a click before a half can turn ([Twisty Puzzles museum](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=570)).
- Inside are thin shell pieces on rails round a ball in two parts ([museum, the mechanism](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=5536)).
  Nothing of it shows, at rest or during a turn: the ball stays a ball.
- The Logi-Vip ball is another, simpler puzzle (Jaap).

hknowstore.com was not opened. That the one it sells is the Rainbow is assumed from its name.

## The model

| Part | Count | Notes |
|---|---|---|
| Cap piece | 16 | from a pole to 45° of latitude, 45° wide |
| Band piece | 16 | from 45° of latitude to the equator, 45° wide |

- A layer turns by 45° a step, a half flips by 180° about the line square to its seam. The app only stops on clicks, so every turn is
  legal at any time: nothing blocks, sticks or changes shape. A cap piece stays a cap piece.
- The two pieces of one colour in the caps are alike, as are the two in the bands. The state is a permutation of the 32 places; a place
  fixes how its piece lies.
- Solved: every segment has one colour and the colours are in order, in any of the 16 ways of holding the ball.
- Coloured plastic right through, without stickers or black borders, like the real one. The grooves are a darker shade of the piece.

### Notation

`N n s S` are the layers from the top down, 45° clockwise: `N n` seen from above, `s S` from below. `'` is anticlockwise, `n3` three steps.
`A` to `H` flip half the ball: `A` the four segments to the right of the front seam, `B` those one place further round, and so on.
`(A N) x 3` repeats, `[A N]'` undoes. `A` to `D` are Jaap's; `E` to `H`, the halves opposite them, were added. His sequences and tables are
in the tests.

### Scramble

40 random turns from solved, none of them wasted; all are listed and played, and undoing them solves the ball. Random turns are enough
here, since no turn is ever blocked and they reach everything. Shares over many scrambles (`tools/masterball/favicon.gen.ts`):

| Turns | Pieces of one colour parted | Cap and band piece parted | Neighbours still side by side | Pieces the other way up |
|---|---|---|---|---|
| 8 | 0.879 | 0.844 | 0.415 | 0.504 |
| 16 | 0.927 | 0.876 | 0.242 | 0.502 |
| 24 | 0.930 | 0.874 | 0.176 | 0.498 |
| 32 | 0.932 | 0.874 | 0.151 | 0.502 |
| **40** | 0.934 | 0.877 | 0.140 | 0.501 |
| 60 | 0.930 | 0.877 | 0.133 | 0.497 |
| 100 | 0.933 | 0.877 | 0.132 | 0.497 |
| by chance | 0.933 | 0.875 | 0.133 | 0.500 |

## The fit

`tools/masterball/fit.py` finds a camera and the latitude of the cap cut for each photo of the museum's page 570, from points picked by
hand and then from the lines of the photo:

| Photo | Cap cut | Mean distance to the photo's lines (ball radius about 348 px) |
|---|---|---|
| tp570-01, solved | 45.67° | 3.1 px |
| tp570-03, solved | 44.93° | 3.3 px |
| tp570-04, turned | 45.06° | 3.2 px |
| tp570-08, turned | 45.01° | 3.0 px |

So 45° is used.

## Layover

`tools/masterball/layover.py` draws the app's own meshes through those cameras, fitted for this to the seams and the equator only, so that
where the caps end is tested. Dice compares the areas of the colours (IoU in brackets). The wrong model has its caps cut 4° too high.
Sheets: `fit-out/masterball/layover-<photo>.png`.

| Photo | Model | All colours | Cap pieces | Band pieces | Cap cut to the photo's line |
|---|---|---|---|---|---|
| tp570-04, turned | app | **0.896** (0.833) | 0.953 (0.911) | 0.878 (0.822) | 2.5 px |
| | wrong | 0.864 (0.779) | 0.905 (0.828) | 0.767 (0.690) | 8.0 px |
| tp570-08, turned | app | **0.945** (0.899) | 0.963 (0.930) | 0.923 (0.878) | 3.2 px |
| | wrong | 0.900 (0.822) | 0.904 (0.825) | 0.860 (0.781) | 8.0 px |
| tp570-01, solved | app | 0.975 (0.952) | | | 3.3 px |
| | wrong | 0.975 (0.952) | | | 8.0 px |
| tp570-03, solved | app | 0.925 (0.871) | | | 2.8 px |
| | wrong | 0.924 (0.870) | | | 8.0 px |

What these numbers do not show:

- On a solved ball the cap cut parts nothing by colour, so Dice there says something about the seams only; the last column tests the cut.
- No photo is quite face-on, and no photo was kept out of the fit: each has its own camera. All four are of the museum's page 570.
- Which colour stands where on a turned ball was read off the photo by hand. The outer 4 % of the ball and colours of which the model
  shows less than 1500 pixels are left out. That second rule came after a first run in which slivers at the rim pulled tp570-03 down to
  0.693; the scores of the two turned balls for all colours were the same in both runs.
- The hue of 52 of the 54 samples is nearest to the app's colour of the same name. The other two are light green on tp570-03.

## Guesses

- The gap between the pieces, the roundness of their edges and the small hole at the poles are by eye.
- The colours are chosen by eye after the photos, whose light differs from one to the next.
- The word MASTERBALL on one yellow cap piece is left off.
- The inside is simplified to a dark ball under the grooves; it cannot be seen.

Other colourings of the ball, such as the Duomaster, were not built.

The solving pipeline has no ladder for it yet (`WITHOUT_LADDER` in `src/rungs/data.ts`), so its page has no "Solver rungs" button.
