# Eitan & LanLan Edge Turning Octahedron (ETO)

`?puzzle=lanlan-edge-turning-octahedron` · `src/eto`, `tests/eto`, `tools/eto`

## The real puzzle

Designed by Eitan Cher in 2010, mass-produced by LanLan in 2022. An octahedron whose twelve edges turn 180°
and also stop part of the way, where it jumbles. Black body, stickers, 68 mm edge, 143 g.

Sources:

- [Twisty Puzzles museum, pkey 1648](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=1648):
  designer, maker, years, size, the comparison with the Curvy Copter II, photos solved, jumbled and in parts.
- [PuzzleMad, 12 March 2023](https://www.puzzlemad.co.uk/2023/03/an-edge-turner-that-is-not-intuitive.html):
  an owner's review with solved and jumbled photos and two short sequences, used below as checks.
- [TheCubicle](https://www.thecubicle.com/products/eitan-lanlan-edge-turning-octahedron): the first photo.
- [Museum, pkey 10745](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=10745): the ETO++.

**ETO+ and ETO++** (Eitan Cher, 2022, 3D prints) look the same when solved and turn on the same axes. More cuts
are hidden inside (the museum speaks of two levels of unbandaging on the ETO++), so they allow turns after a
jumbling turn that are blocked here. Where those cuts lie was not looked into. This model is the plain ETO. The museum's pkey 10743 is a different
puzzle, the ETO Skewb Plus, which adds the turns of a skewb.

## Pieces and cuts

One flat cut behind every edge, twelve in all: `±x±y = 1/2`, `±y±z = 1/2`, `±z±x = 1/2` in the octahedron
`|x|+|y|+|z| ≤ 1`. Each cut passes through the middles of four other edges, which is why all the grooves run
together there.

| piece | count | stickers each |
|---|---|---|
| corner (a kite on each of four faces) | 6 | 4 |
| wing (small triangles across an edge) | 24 | 2 |
| flat (the long triangle beside a centre) | 24 | 1 |
| centre (the big triangle) | 8 | 1 |
| edge piece, inside, screwed to the core | 12 | 0 |

62 pieces outside, 104 stickers, 13 on a face. The counts agree with the museum's photo of the puzzle in parts.

**The fit** (`tools/eto/fitgrooves.py`): the middles of the grooves on five photos (shop, two from the museum, two
from PuzzleMad) against the model's lines, with a camera for each photo. With the cut at 1/2 the lines are 3.2 to
3.4 px off where a unit is about 500 px. Left free, the cut comes out at 0.502 to 0.510 and the fit hardly
improves. The two kinds of line that one cut draws on the faces give the same depth to within 0.011, so the cut
is a flat plane and not a cone.

## Which turns are possible

- From solved every edge can stop at 70.53° (arccos 1/3), 109.47° and 180°, both ways. The engine finds these
  itself: a stop is an angle where a cut carried by the turning pieces lands on another edge's cut.
- After a part turn, pieces lie across the cuts of other edges. After `UF+`: UF, UL, FR, BL, DR and DB are free;
  UR, FL, UB and DF are blocked; BR and DL can go part of the way.
- An edge with a piece across its cut may still turn if nothing is in the way. The pieces are swept round in 2°
  steps; an overhang into empty space passes, an overlap of more than 0.3 mm stops the turn.

Checks on the real puzzle:

- `(UF UR)x3` changes four wings and four flats, and `FR FL FR FL` moves three corners with six wings, as the
  review says.
- Two photos of jumbled puzzles match states the engine reaches, in shape and in the colours of the stickers
  picked by hand (17 and 11): PuzzleMad's is `UR+ BR+`, the museum's picture 11 is `FR+2`
  (`tools/eto/jumblestate.py`). Museum picture 12 found no convincing match within three turns.

## Colours

White UFR, green UFL, red UBL, purple UBR, blue DFR, grey DFL, yellow DBL, orange DBR. The shop, museum and
PuzzleMad photos agree, handedness included. Museum picture 13 shows a copy with another arrangement. Hex values
are picked by eye.

Every sticker has one even border on all its sides. The border and the radius of the corners differ by kind of
piece, as on the real puzzle. They were fitted on two photos only, the shop's and museum 9, with the cuts kept at 1/2
(`tools/eto/fitlook.py`); each photo alone gives the same borders to within about 0.1 mm:

| | corner | wing | flat | centre |
|---|---|---|---|---|
| border, mm | 1.4 | 1.7 | 1.2 | 2.15 |
| corner radius, mm | 1.75 | 0.7 | 0.4 | 1.9 |

## Moves

- `UF`: that edge 180°. `UF+` / `UF-`: to the first stop, clockwise / anticlockwise seen from outside. `UF+2`: to
  the second. The letters may be in either order.
- Click a piece to turn the edge that lights up; Shift-click or right-click turns it the other way. The switch
  (key `J`) chooses 180° or the next stop. Keys `QWER`, `ASDF`, `ZXCV` are the three rows of buttons.

## Scramble

Half turns alone leave the flats in four sets of six that never mix. The combo `UL- FR- UF FR+ UL+`, known from
the Helicopter Cube family, keeps the shape and moves two flats to other sets.

1. 20 random half turns;
2. 20 combos, each in a random place or mirrored, with one or two half turns after it;
3. the shared jumbling walk (`src/puzzle/jumble.ts`), at most 60 turns, tried again (up to 10 times) until the pieces
   are well broken up and no side of the octahedron keeps its shape.

About 174 moves (149 to 199), all listed and all played from solved. A worker prepares the next one. Over 12 seeds:

| | before the walk | full scramble |
|---|---|---|
| away from home: corner / wing / flat / centre | 78 / 98 / 95 / 88 % | 99 / 99 / 98 / 97 % |
| flats in another set | 67 % | 76 % |
| still together: corner-wing / flat-wing / centre-flat | 3.8 / 3.3 / 3.1 % | 2.4 / 2.6 / 2.4 % |
| commonest colour on the calmest face, mean / worst | 36 / 46 % | 32 / 38 % |
| largest block still in one frame, mean / worst | all (shape whole) | 35 / 45 % |
| stickers on pieces out of shape on the calmest side, mean / worst (60 seeds) | 0 | 44 / 33 % |

Before the walk, random places would give 83 / 96 / 96 / 88 % away from home. At the end about 40 pieces stick out
and 3 edges can turn.

Small blocks alone do not rule out a side that kept its shape: when walks were chosen by blocks only, 2 of 40 scrambles left
a side with 8 % out of shape and 5 more one with under 30 % (`calm` in `tools/eto`). 46 % is the most any walk reached.
Always waiting for the best end would give 7 outlines in 80 scrambles; the rule used gives 19 (`shapes`).

## Layover

The app's own meshes over five photos (`tools/eto/run.py`), Dice of the sticker pixels. "Wrong" has every cut 10 %
further out, with its own camera. The sticker sizes were fitted on the first two photos; the other three were held out.

| photo | whole puzzle | faces seen at under 60° | corner / wing / flat / centre | wrong: whole / under 60° |
|---|---|---|---|---|
| shop | 0.832 | 0.890 | 0.904 / 0.724 / 0.890 / 0.949 | 0.596 / 0.628 |
| museum 9 | 0.874 | 0.909 | 0.947 / 0.801 / 0.857 / 0.962 | 0.632 / 0.652 |
| museum 10 * | 0.884 | 0.916 | 0.954 / 0.866 / 0.881 / 0.929 | 0.612 / 0.611 |
| PuzzleMad, first * | 0.906 | 0.913 | 0.926 / 0.800 / 0.901 / 0.959 | 0.645 / 0.659 |
| PuzzleMad, face-on * | 0.856 | 0.923 | 0.950 / 0.825 / 0.889 / 0.969 | 0.607 / 0.653 |

\* The mask of the photo was corrected, because it was plainly wrong: it lost dark green stickers on museum 10 and
counted granite outside the puzzle as stickers on both PuzzleMad photos. With the masks left as they were, whole and
under 60°: 0.846 / 0.873, 0.897 / 0.912 and 0.785 / 0.916. The corrections (`fix` in `tools/eto/photos.json`) use only
the photo: a colour threshold, and an outline drawn by hand.

The target of 0.85 on the whole puzzle is met on four photos and missed on the shop's, where the blue face on top and
the one on the right are seen almost edge-on. On the faces turned towards the camera all five meet it. The wings
are the weakest: the real ones do not sit in the middle of their plastic, the model's do on purpose.

## Guesses

- The shape of the hidden feet and the core. What passes an overhang on the real puzzle depends on them; the
  model only knows the pieces' cut shapes and leaves 0.3 mm of play.
- The tilt of the cuts inside is taken from their straight traces, not from a measured piece.
- There is no solver ladder for this puzzle.
