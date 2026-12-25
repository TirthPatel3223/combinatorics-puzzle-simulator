# LimCube Hexagram Octahedron

`?puzzle=limcube-hexagram-octahedron` · `src/octahedra` (shared engine), `src/octahedra/puzzles/hexagram.ts`

## The real puzzle

LimCube's Hexagram Octahedron, designed by Guan Yang, 2021. An octahedron with two turning systems: the
3×3×3 of Trajber's Octahedron (corner layers, 90°) and a skewb (halves, 120°). Black body, stickers,
96 mm edge, about 298 g.

Sources:

- [Twisty Puzzles museum, pkey 8687](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=8687):
  designer, maker, year, the two axis systems, piece signature, five photos.
- [ZiiCube](https://www.ziicube.com/limCube-Hexagram-Octahedron): size 96 × 96 × 79 mm, 298 g, nine studio
  photos (02 to 04 solved, 05 and 07 part way through a corner turn and a half turn, 06, 08, 09 turned).
- [TheCubicle](https://www.thecubicle.com/products/limcube-hexagram-octahedron): the photo the job started from.
- [Extremely Puzzling](https://puzzles.schwandtner.info/puzzle_3439.html): designer and maker.

Photos are in `dev-assets/octa6/hexagram/photos/` (gitignored), listed in its `sources.txt`.

## Pieces

Cuts: `x, y, z = ±a` (the 3×3×3) and the four planes through the centre parallel to the faces (the skewb).
Each face shows 16 stickers: a six-pointed star with a hexagon in the middle.

| piece | count | stickers each |
|---|---|---|
| corner (tip of the octahedron) | 6 | 4 |
| edge wing (trapezium beside an edge) | 24 | 2 |
| face centre (hexagon) | 8 | 1 |
| small triangle pointing at a corner of its face | 24 | 1 |
| small triangle pointing at the middle of an edge | 24 | 1 |

86 pieces, 128 stickers. The two kinds of triangle are the same size but can never change places. These are
the five kinds in the museum's signature (F, C, W, T, X).

## It never blocks

Every turn carries the whole set of cut planes onto itself, so no piece can ever lie across a cut: every
turn is free in every position, and the shape never changes. A test checks both the plane set and 20 random
walks. No owner report of a blocked turn was found (they do say it turns roughly).

## Colours

Every pair of neighbouring faces is seen on some photo, so all eight are placed, with handedness:

- white and yellow are opposite, as are red and orange, blue and green, purple and pink;
- round white, seen from outside: blue, orange, purple clockwise.

White is put on UFR. The hex values are picked by eye from the studio photos.

## Moves

- `U D F B R L`: that corner layer, 90° clockwise (seen from the corner).
- `2U 2F 2R`: the middle layer under it.
- `UFR UBL ...` (any of the eight faces): the half of the puzzle on that side, 120° clockwise.
- `'` anticlockwise, `U2` 180°.

`UFR` and `DBL` leave the puzzle the same apart from a turn of the whole puzzle. So `UFR DBL'` turns the
puzzle over, and it still counts as solved. Click modes **Corners** and **Halves** (J switches).

## Scramble

50 random turns of the 17 turning parts, never the same axis twice running (so never a half and then its
opposite half). Mixing over 200 seeds; "home" is taken under whichever turn of the whole puzzle leaves the
most in place, and the last row (300 turns) stands for chance:

| turns | corners home | centres home | wings / triangles home | worst pair kind still together |
|---|---|---|---|---|
| 10 | 0.55 | 0.42 | 0.16 to 0.19 | 0.30 |
| 20 | 0.55 | 0.41 | 0.14 to 0.15 | 0.11 |
| 30 | 0.54 | 0.42 | 0.15 | 0.06 |
| 40 | 0.55 | 0.42 | 0.14 | 0.05 |
| **50** | 0.53 | 0.41 | 0.14 to 0.15 | 0.05 |
| 300 | 0.53 | 0.42 | 0.14 to 0.15 | 0.05 |

With only 6 corners and 8 centres, chance leaves many of them in place under the best whole turn.
Run it: `npx vitest run -c tools/octahedra/vitest.config.ts hexagram-mixing --disableConsoleIntercept`.

## Fit and layover

FIT_SECTION

## Guesses and limits

- The cuts are taken as exactly 1/6 (a regular hexagram). The photos put them within a few thousandths.
- The corner-turn angle, the half-turn angle and the absence of blocking follow from the geometry and the
  mid-turn photos; nobody has tried this model against the puzzle in hand.
- The inside of the puzzle is not modelled; a dark ball hides the view through the two gaps.
- The LimCube logo on the white centre is left off.
