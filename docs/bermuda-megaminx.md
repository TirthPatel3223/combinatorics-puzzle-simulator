# Bermuda Megaminxes (DaYan + mf8)

Eight Megaminxes named after the planets, made by mf8 with DaYan in 2013 (80 mm, 177 g, stickered black). They do for the Megaminx what DaYan's [Bermuda Cubes](assorted.md) do for the 3×3×3: on some sides the lines are turned by half a step, so the side has an odd middle and its neighbours cannot turn. Family `src/assorted/families/bermudaminx.ts` on the engine of `src/assorted`; measuring scripts in `tools/bermudaminx`.

| Puzzle | `?puzzle=` | Turned pentagons | Rhombi | Trapezoids | Sides free when solved |
|---|---|---|---|---|---|
| Mercury | `dayan-bermuda-megaminx-mercury` | F D | R BL | BR L | F D |
| Venus | `dayan-bermuda-megaminx-venus` | DBR DBL | U | DR | U DBR DBL |
| Earth | `dayan-bermuda-megaminx-earth` | | BR DL | U D | U BR BL D |
| Mars | `dayan-bermuda-megaminx-mars` | U D | BL DR | R DBL | U D |
| Jupiter | `dayan-bermuda-megaminx-jupiter` | R D | DL B | L DR | R D |
| Saturn | `dayan-bermuda-megaminx-saturn` | B | U | DL | U R DR B DL |
| Uranus | `dayan-bermuda-megaminx-uranus` | | BR D | U DBR | U BR BL D |
| Neptune | `dayan-bermuda-megaminx-neptune` | U D | BL DR | L DBR | U D |

The other sides have the middle of a Megaminx. White is U, green F, red R, blue BR, yellow BL, purple L, grey D, cream DR, pink DBR, light green B, orange DBL, light blue DL.

## Sources

- [ZiiCube's product page](https://www.ziicube.com/mf8-BermudaMinx): mf8's printed nets of all eight, a photo of each from straight above the white side, size and weight.
- [PuzzleMad, "Gone to Bermuda"](https://www.puzzlemad.co.uk/2016/04/gone-to-bermuda.html): how they turn (sides block each other, a rhombus looks the same after 180° and hides that it is the wrong way round), a photo of the whole set and four of Venus.
- [Video review of all eight by R de rubik](https://www.youtube.com/watch?v=xKqUTpuQezk): Mercury from the side.
- HKNowStore lists them ([chunk 3](hknowstore-missing-puzzles.md)). Its text speaks of large triangles; neither the nets nor the photos show any.

## How they work

- **Lines.** A side can have lines at ten directions, 36° apart. The even ones are the neighbours' cuts. The odd ones are the same cuts turned by 36° about the side, and exist only inside its layer. Beyond each line round the middle the next but one to either side ends the edge piece.
- **Middles.** Square pentagon (steps of 72° between lines), turned pentagon (the same, 36° off), rhombus (steps 72, 108, 72, 108) and trapezoid (72, 72, 108, 108).
- **Pieces.** 12 middles, 30 pieces with two colours, 20 with three, as on a Megaminx.
- **Turns.** A plain side turns by 72°, one with an odd middle by 36°. A side turns only if every neighbour has a line along the edge they share. Turning an odd side by 36° frees some neighbours, blocks others and changes the shape.
- Which side has which lines was read off the nets by drawing all possible patterns and comparing (`nets.py`): the best one matched at least 0.95 on all 96 sides, 0.06 or more ahead of the next.

## The cut

The middles have hollow sides, so the cuts are curved. With the eight cameras fitted at the same time, a ball under each side fitted the grooves better than a plane (mean darkness under the lines 0.370 against 0.413; a cone 0.373, hardly worse).

A ball has two numbers. One is not free: straight and turned lines meet an edge in the same two points, 0.2008 from its middle (sides are 1 from the centre), which is where lines at golden-ratio depth would cross. So `BERMUDA_MINX.bend = 0.475` (1 / radius) alone sets the shape; the depth, 0.589, follows. The single planets gave 0.42 to 0.54.

## Scrambles

80 real turns, listed and played. The walk picks the side turned least so far; if it is blocked, a short search finds the turns that free it. Of four such scrambles the one that leaves the fewest pieces at home is played (`spread` in the spec), because beside Uranus's trapezoid a few pieces easily drift back. Over 24 scrambles a planet every side turned in every planet's scrambles, and 0.2% to 1.9% of the pieces with two or three colours ended at home (Uranus most).

## Layover

Final meshes over photos (`tools/bermudaminx/cams.py` for the cameras, `tools/assorted/lay.py` for the scores). Dice of the stickers; "moved" is the same puzzle with all cuts moved by 0.05.

| Puzzle | ZiiCube photo | moved | Second photo | moved |
|---|---|---|---|---|
| Mercury | 0.880 | 0.774 | 0.852 (video, 0:52) | 0.744 |
| Venus | 0.890 | 0.770 | 0.855 (PuzzleMad) | 0.729 |
| Earth | 0.883 | 0.777 | 0.905 (group photo) | 0.761 |
| Mars | 0.883 | 0.780 | 0.907 (group photo) | 0.748 |
| Jupiter | 0.894 | 0.771 | 0.902 (group photo) | 0.773 |
| Saturn | 0.865 | 0.769 | 0.880 (group photo) | 0.750 |
| Uranus | 0.884 | 0.774 | 0.915 (group photo) | 0.768 |
| Neptune | 0.860 | 0.778 | 0.904 (group photo) | 0.752 |

The ZiiCube photos were used to fit the bend. PuzzleMad's and the video were not. In the group photo the puzzles near the rim look slanted, because the lens is wide, so its pictures were first turned to face each puzzle (a pure turn of the camera, focal length found from all six).

## Guesses and limits

- Mercury's second picture is a video frame. The camera is not known, so of five focal lengths the one that fits best was taken. The frame at 0:54, with the blue side in shadow, scored lower: 0.81 to 0.85, depending on the focal length and brightness used.
- The shades of the six colours the photos do not show from above were taken from the nets and PuzzleMad's photos.
- The planet's name on the white middle is left out, as are logos on the other puzzles.
- There is no solver.
