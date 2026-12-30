# Fenz Bermuda Pyraminx and Flower

DaYan's Bermuda Cubes on other axes: a tetrahedron with four turning faces, and a flower with three. Seven puzzles on [`src/assorted`](../src/assorted) (`families/fenz.ts`).

| Puzzle | `?puzzle=` | Faces turned from the ordinary | Pieces |
|---|---|---|---|
| Fenz Bermuda Pyraminx - Mercury | `fenz-bermuda-pyraminx-mercury` | green: Fisher (60°) | 14 |
| Fenz Bermuda Pyraminx - Venus | `fenz-bermuda-pyraminx-venus` | blue: rhombic, green: Fisher | 14 |
| Fenz Bermuda Pyraminx - Earth | `fenz-bermuda-pyraminx-earth` | blue: rhombic | 14 |
| Fenz Bermuda Flower - Mercury | `fenz-bermuda-flower-mercury` | green by 1 step of 7 | 16 + core |
| Fenz Bermuda Flower - Venus | `fenz-bermuda-flower-venus` | all three by 2 | 16 + core |
| Fenz Bermuda Flower - Earth | `fenz-bermuda-flower-earth` | none | 16 + core |
| Fenz Bermuda Flower - Mars | `fenz-bermuda-flower-mars` | green by 4, blue by 5 | 16 + core |

HKNowStore sells them as "Black Body (Evgeniy Mod)", CB4221 and CB4223: 3D-printed by Evgeniy Grigoriev, after Fenz's Bermuda Zongzi and Bermuda 3.5. The two entries of the list are seven puzzles.
**Sources:** the maker's shop, [grigorusha.com/fenz-puzzles](https://grigorusha.com/fenz-puzzles), with 33 photos; his threads on the Twisty Puzzles forum about the
[Pyraminx](https://twistypuzzles.com/forum/viewtopic.php?t=34033) (16 December 2018) and the [Flower](https://twistypuzzles.com/forum/viewtopic.php?t=34085) (3 January 2019), which give the kinds of faces, the turning angle
of 360/7 and the "hyperbolic cuts to get straight lines".

## Geometry

The middle of the puzzle is 0 and its faces are 1 away. A face can stop at `n` places a turn, 6 or 7, and lines on it look in some of `n` directions. Neighbouring faces stand two steps apart.

- **Axes.** Pyraminx: a tetrahedron's. Flower: for a neighbour to stand two sevenths of a turn from the next one, the axes must be 100.49° apart (cos c = cos A / (1 − cos A) with A = 720/7°). Nothing was left to
  fit: six corners of a photo came out within 0.4 to 1.5 pixels.
- **Cuts.** All of them are one surface turned round different axes. The line it leaves on a face has three straight stretches; it bends one step to either side of its direction and ends one and a half steps from it. So the
  surface is a flat disc and round it a hyperboloid, a straight line turned round an axis it does not meet. How far out the lines bend was fitted to the photos: 0.51 of the way from a face's middle to its side on
  the Pyraminx, 0.54 on the Flower (`KINK`). The Pyraminx's edges are cut in thirds.
- **Lines on a face.** Ordinary Pyraminx face: towards its three neighbours. Fisher: the same turned by 60°. Rhombic: ordinary on one side of the middle, Fisher on the other. Flower: three lines right across, in
  directions 0, 2 and 5, and two that only run beyond another line, 4 beyond 2 and 3 beyond 5; the planets turn this pattern by some steps.
- **Bandaging.** A face turns only while every neighbour has a line along the common edge. At the start that is all three faces of the Flowers Earth and Venus, two of the Pyraminx Earth and of Mars, one of the others.
- **The Flower's body.** Six planes round the middle and three notches at the back. The part that never turns shows there: three triangles beside the notches and a shallow pit of three quads (`PIT`).

New in the engine: a face that runs on over several parts of the body (`Face.same`), and borders measured along the face where cuts bend sharply (`Look.flat`).

## Turning

- Pyraminx: `F L R D`, front, left, right and bottom, by 120°; Fisher and rhombic faces by 60°. Flower: `F L R`, front (blue), left (green) and right (lavender), by 51.4°.
- **Is the turning right?** One photo shows the Flower Earth after a single turn. Of the six turns of the blue face only one fits it:

  | none | F | F2 | F3 | F' | F2' | F3' |
  |---|---|---|---|---|---|---|
  | 0.830 | 0.759 | 0.926 | 0.759 | 0.731 | 0.761 | 0.869 |

- Points all over the bodies were followed through scrambles: none ever lay across a layer that turned (`tools/assorted/clash.gen.ts`, 90 to 123 turns a puzzle).

## Scrambles

Real turns only, each listed and played: 30 on the Pyraminxes, 40 on the Flowers, or up to two more. No layer turns twice in a row: where a stop would leave nothing else free, another stop is taken (new in the
engine, for every bandaged puzzle). Plain turns alone mix these well, so there are no algorithms. Over 40 scrambles a puzzle:

| | Pieces at home | Neighbours still together |
|---|---|---|
| Pyraminxes | 10 to 17% | 3 to 6% |
| Flowers (the core is always at home: 6%) | 11 to 15% | 4 to 5% |

## Layover

The app's meshes over the photos (`tools/gridmods/layover.py`): only the camera is fitted, every pixel near a face goes to the nearest of its colour, the plastic's and the background's, and Dice compares that
with the model. The starting cameras come from marked corners (`tools/fenz/lay.py`). "Wrong" is the same model with its cuts shifted by 0.08. Pictures: `fit-out/gridmods/layover/<id>/`.

| Puzzle, photo | Dice | Wrong | Corners | Edges | Middles |
|---|---|---|---|---|---|
| Pyraminx Mercury, 1 | 0.928 | 0.883 | 0.931 | 0.925 | 0.898 |
| Pyraminx Mercury, 2 | 0.938 | 0.921 | 0.937 | 0.946 | 0.890 |
| Pyraminx Venus, 1 | 0.935 | 0.869 | 0.933 | 0.939 | 0.928 |
| Pyraminx Venus, 2 | 0.934 | 0.917 | 0.946 | 0.919 | 0.875 |
| Pyraminx Earth, 1 | 0.949 | 0.919 | 0.957 | 0.944 | 0.925 |
| Pyraminx Earth, 2 | 0.937 | 0.896 | 0.937 | 0.945 | 0.877 |
| Flower Mercury, 1 | 0.916 | 0.849 | 0.930 | 0.888 | 0.876 |
| Flower Mercury, 2 | 0.931 | 0.875 | 0.943 | 0.869 | 0.910 |
| Flower Mercury, 3 | 0.914 | 0.869 | 0.916 | 0.920 | 0.890 |
| Flower Mercury, 4 | 0.917 | 0.879 | 0.940 | 0.875 | 0.869 |
| Flower Venus, 1 | 0.939 | 0.873 | 0.943 | 0.941 | 0.916 |
| Flower Venus, 2 | 0.919 | 0.881 | 0.932 | 0.930 | 0.837 |
| Flower Earth, 1 | 0.941 | 0.885 | 0.944 | 0.940 | 0.927 |
| Flower Earth, 3 | 0.894 | 0.860 | 0.891 | 0.916 | 0.857 |
| Flower Earth, 2 (back) | 0.910 | 0.872 | 0.921 | – | core 0.849 |
| Flower Mars, 1 | 0.936 | 0.862 | 0.946 | 0.923 | 0.910 |
| Flower Mars, 2 | 0.930 | 0.881 | 0.932 | 0.928 | 0.879 |
| Flower Mars, 3 | 0.929 | 0.874 | 0.931 | 0.933 | 0.916 |

All photos are the maker's. The bend of the lines was fitted on two of them (Flower Earth 1, Pyraminx Earth 2) and the width of the borders set after looking at four (Pyraminx Venus 1, Flower Earth 2, Mars 3,
Mercury 4); the others had no part in the shape. Which way each planet's faces are turned was read from the front views.

## What is a guess

- **The pit at the back of the Flower:** its depth, slope and turn come from a single photo, by eye and a rough fit. The stickers on it lie up to 3% of the puzzle's size off.
- **Hidden sides:** the backs of Venus, Mars and Mercury have the colours of Earth's; the photos of scrambled ones show the same six colours. Their middles are not seen when solved.
- **Shades:** the Earths in the photos have paler stickers than the others. All the models have one set.
- How the pieces look inside, below the stickers.

## Not done

No solver ladder (`?rungs=1`).
