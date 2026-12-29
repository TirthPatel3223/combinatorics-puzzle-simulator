# Hungarian Rings

Endre Pap's two rings of balls that cross in two places, as Politoys made it in Hungary in 1982. `?puzzle=hungarian-rings`. HKNowStore's chunk 20 (its "Vintage Double Rings" is probably the same puzzle).

It runs on [`src/rounds`](../src/rounds) ([docs/rounds.md](rounds.md)): a ball is a piece with a rotation and a place, and a turn is a rotation about the middle of a ring.

No puzzle in the app has the same pieces and turns: the ring puzzles there are circles of flat tiles.

## The real puzzle

| Source | What it gives |
|---|---|
| [Twisty Puzzles museum, item 1251](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=1251) | A photo of the solved puzzle from above (used for the colours and the layover), the back's label ("© Copyright 1982. E. Pap"), maker Politoys, 40 g, 135 × 90 mm |
| [Jim Storer's archive](https://www.cs.brandeis.edu/~storer/JimPuzzles/ZPAGES/zzzHungarianRings.html) | Two sharp angled photos with different sets of colours (the other two layovers), 4.9 × 3.1 × ½ inch |
| [Jaap's Puzzle Page](https://www.jaapsch.net/puzzles/rings.htm) | 38 balls: two colours of nine, two of ten; four balls between the crossings; solved when every colour is in one row |

Settled by counting on all three photos:

- Twenty places on a ring, two of them the crossings, 38 balls.
- Between the crossings four balls the short way and fourteen the long way. So the crossings are a quarter of a circle apart and the two circles meet at right angles: their middles are √2 radii apart.
  Fitting that distance freely gave 1.402, 1.425 and 1.400 on the three photos.
- Ten red, ten black, nine yellow, nine blue.

## The model

Lengths are in radii of a ring, taken to the middle of its balls (about 32 mm). The numbers are in [`puzzles/hungarian.ts`](../src/rounds/puzzles/hungarian.ts) and [`render/hungarian.ts`](../src/rounds/render/hungarian.ts).

| What | Value | How it was found |
|---|---|---|
| Rings apart | √2 | counts of balls; checked by the camera fit |
| Ball radius | 0.148 | the photos; neighbours are 0.313 apart, and a ball of the other ring is 0.307 from a moving ring's middle line, so nothing can collide |
| Body | stadium, 1.235 from either middle, 0.40 thick | photos, checked by the layover; the thickness from Storer's half inch |
| Grooves, walls, dish, lip | see `PLASTIC` | read off the photos by eye and checked by the layover: **estimates** |

The plastic is the stadium with a groove cut round each ring; the rim, the two wedges, the walls and the lens in the middle are what is left. The left ring has a sunken dish inside, the right one a hole.

## Turns and notation

`L` and `R` turn the left or right ring one ball on, clockwise seen from above; `L'` and `R'` the other way; `L5` five balls on (from one crossing to the other the short way), up to `L10`.
Nothing ever blocks a turn: a ring carries all twenty of its balls, the two at the crossings with it.

Click a ball to turn its ring (Shift-click or right-click anticlockwise). A ball at a crossing turns the ring on the side that was clicked.

**Solved** is any arrangement in which the balls of every colour lie in one unbroken row on one ring, as the real puzzle asks. The app starts from the arrangement of the museum's photo; Storer's blue set is another.

## Scramble

40 turns, the two rings in turn, each 1 to 19 places. Over 3,000 seeds, against the number of turns:

| Turns | Balls at home | Balls on the other ring | Neighbours of one colour |
|---|---|---|---|
| 10 | 3.7% | 29% | 38% |
| 20 | 2.8% | 40% | 27% |
| 40 | 2.6% | 45% | 23% |
| 100 | 2.6% | 45% | 23% |

A random shuffle gives 2.6%, 45% and 23%, so more than 40 turns add nothing. Plain turns reach every arrangement, so no algorithms are needed.

## Layover

LAYOVER_TABLE

## Known limits and guesses

- The widths and heights of the plastic (walls, dish depth, lip) are estimates from photos; there is no measured drawing.
- Which ring has the dish and which the hole is as the museum photo shows it; Storer's photos show the same puzzle turned by half a turn.
- The balls do not roll: they are plain spheres carried round with the ring.
- The label on the back is left off.
