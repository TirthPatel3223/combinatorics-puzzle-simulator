# YuXin Multi-Skewb Cube

`?puzzle=yuxin-multi-skewb-cube`. Sold as the YuXin Multi Cube or Multi-Skewb. Code in
`src/multiskewb/`, laid out like the LanLan Mosaic Cube's.

Design by Grégoire Pfennig, from an idea by Brandon Enright and inspired by Tom van der Zanden's
Multi-Dodecahedron: prototype 2014, YuXin mass production 2017, 60 mm.

## Sources

- TwistyPuzzles museum entry (piece list and photos, including one after a single turn):
  <https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=4888>
- The designer's video: <https://www.youtube.com/watch?v=0u6YsuEowrI>. At 3:00–3:25 he calls it a
  combination of a Dino cube and a Master Skewb, with the inner puzzle scrambled differently from the
  outer one by the same turns.
- Gadi Rubik's tutorial (Spanish): <https://www.youtube.com/watch?v=4pfbzYwpeRQ>. The inner face
  centres never move (1:09), and an inner edge sticker is one piece with the small outer triangle next
  to it (2:43).
- Puzzle Master product photos:
  <https://www.puzzlemaster.ca/browse/cubepuzzle/otherrubiks/12002-yuxin-multi-cube-black-body>
- Cubezz listing, which has a photo of the mechanism with the shell off.

The photos are not in the repository.

## Moves

Eight corner turns of ±120°, clockwise as seen from the corner. One turn moves the corner's layer of
the shell and of the ball together. The puzzle is doctrinaire: it keeps its shape, never jumbles and
never blocks.

The middle slice can also be turned on the real puzzle. That is the same as turning the two opposite
corners of its axis and then rotating the whole cube, so it is not a separate move here (`UFR DBL'`
shows it).

No source found by this project states the legal moves in words. They were read from the videos and
the museum's photos, and the tests check the one-slice position against the museum photo.

## Pieces

A piece is described by the set of corners whose turn carries it.

| Corners | Piece | Count | Where it is | Stickers |
| --- | --- | --- | --- | --- |
| 0 | core (never moves) | 1 | ball | 6 |
| 1 | ball corner (twists in place) | 8 | ball | 3 |
| 2 | edge | 12 | shell and ball | 2 + 2 |
| 3 | bar | 24 | shell | 1 |
| 4 (a face) | centre, with the window | 6 | shell | 1 |
| 4 (a corner and its neighbours) | corner | 8 | shell | 3 |

59 pieces, 58 of them moving, and 132 stickers: 13 a face on the shell and 9 on the ball. One turn
moves 20 pieces. Under each window the face's nine inner stickers are the fixed centre square, four
ball corners and four edges.

`tools/multiskewb/mixing.py` counts the positions with the permutation group of the eight turns
(sympy's Schreier–Sims): about 3.7 × 10³², with same-coloured bars counted as identical. It also shows
that 80 random turns leave every kind of piece uniformly placed within sampling noise, which is the
scramble's length.

Colours are the standard scheme: white up, yellow down, green front, blue back, red right, orange left.

## Geometry

The cube is `[-1, 1]³`. None of these numbers is published; all but the last were fitted to photos and
video frames.

| Value | Setting | Fitted to |
| --- | --- | --- |
| shell cuts | planes `s·p = 0.22` for the eight `s = (±1, ±1, ±1)` | face-on video frame |
| ball radius | 0.76 | the ball seen through a window at an angle (Puzzle Master photo) |
| ball cuts | cones of half-angle 48.24° about the body diagonals | mechanism photo |
| window | square turned 45°, half side 0.29, corner radius 0.11 | face-on frame |
| shell's inner radius | 0.78 | not fitted: set just clear of the ball |

The ball's cuts do not have to match the shell's, because both turn about the same axes.

The radius has to come from an angled view, where it moves the ball sideways against the window. A
head-on view barely changes with it: an earlier fit on the face-on frame gave 0.65, which the angled
photo rules out (Dice through the window 0.26 at 0.65, 0.63 at 0.73, 0.78 at 0.76, 0.76 at 0.79,
0.61 at 0.82).

The real puzzle is closed under its grooves: the ball can only be seen through the windows. Each shell
piece therefore carries a thin dark floor between the ball and itself, 0.02 wider than the piece on
every side, so that neighbouring floors overlap under each groove. The floors turn with their pieces.

The window walls and these floors are simplifications: the real mechanism's tracks are not modelled.

Shell stickers keep 1.35 mm of black plastic on every side. `tests/multiskewb/mesh.test.ts` checks
that, that no two pieces overlap at rest or part way through a turn (the floors aside), and, by drawing
the meshes from fifteen directions, that no ball sticker shows except through a window and that the
background never shows through one.

## Layover check

The app's own sticker meshes are drawn through a camera solved from each photo; only the camera is
fitted.

```
npx vitest run -c tools/multiskewb/vitest.config.ts export
python -I tools/multiskewb/layover.py <photo folder>
```

| Photo | Shell stickers (Dice) | Ball in the window (Dice) |
| --- | --- | --- |
| designer's video at 3:05, one face | 0.96 | 0.75 |
| Puzzle Master, three faces | 0.87 | 0.78 (front window) |

The shell cuts and window were fitted on the one-face frame and the ball radius on the front window of
the three-face photo, so the independent check is the shell on the three-face photo. The ball's
stickers are small and shaded, so a pixel of offset costs much more there than on the shell.
