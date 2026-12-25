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
walks. No owner report of a blocked turn was found (they do say it turns roughly). Nothing can
touch part way through a turn either: each turning part is bounded by planes at right angles to its axis.
The mesh tests check that no two drawn pieces overlap, solved or scrambled.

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

One free proportion (`a`), the sticker border and the radius of the sticker corners. `refit.py` fits them
with a perspective camera to each photo's mask of stickers against plastic:

| photo | a (corner = 1) | border | sticker corner radius |
|---|---|---|---|
| ZiiCube 02 | 0.1667 | 1.49 mm | 1.23 mm |
| ZiiCube 03 | 0.1655 | 1.46 mm | 1.14 mm |
| ZiiCube 04 | 0.1648 | 1.49 mm | 1.12 mm |
| ZiiCube 06 | 0.1661 | 1.44 mm | 1.08 mm |
| ZiiCube 09 | 0.1668 | 1.46 mm | 1.06 mm |
| TheCubicle | 0.1681 | 1.43 mm | 1.07 mm |

The model uses `a = 1/6`, a border of 1.47 mm and a radius of 1.1 mm (from the five studio photos; the
TheCubicle photo was fitted afterwards and agrees).

The camera search needs a starting pose. A random search locked onto wrong poses on two photos, so the
search starts from the octahedron's tips picked by hand (`hexagram-start.py`); every score comes from the
camera fitted after that, not from the picked points.

`layover.py` then draws the app's final sticker meshes over each photo, fitting only the camera. "Square"
counts the faces seen at less than 60°. The perturbed control has the 3×3×3 cuts 10% further out, with its
own best camera.

| photo | Dice, all | Dice, square | perturbed, all | perturbed, square |
|---|---|---|---|---|
| ZiiCube 02 | 0.905 | 0.940 | 0.851 | 0.876 |
| ZiiCube 03 | 0.901 | 0.923 | 0.840 | 0.858 |
| ZiiCube 04 | 0.883 | 0.899 | 0.825 | 0.832 |
| ZiiCube 06 (turned) | 0.897 | 0.905 | 0.847 | 0.852 |
| ZiiCube 09 (turned) | 0.908 | 0.930 | 0.851 | 0.868 |
| TheCubicle (held out) | 0.860 | 0.909 | 0.817 | 0.862 |

Six photos from two shops (five studio photos by one photographer, one by another, which a cardboard box
in the background pulls down a little). Per kind of sticker on
the studio photos: corners 0.75 to 0.93, wings 0.91 to 0.95, hexagons 0.94 to 0.97, the two small triangles
0.78 to 0.86 (small stickers, where a pixel of rim weighs more). The low corner figure is ZiiCube 04, where
the shop's watermark band cuts the bottom tip off the photo's mask.

Run it:

```
export OCTA_OUT=fit-out/hexagram OCTA_JOBS=3 PYTHONUTF8=1
python tools/octahedra/hexagram-start.py
python tools/octahedra/refit.py hexagram
npx vitest run -c tools/octahedra/vitest.config.ts export -t limcube-hexagram
python tools/octahedra/layover.py hx-shop hx-z02 hx-z03 hx-z04 hx-z06 hx-z09
```

## Guesses and limits

- The cuts are taken as exactly 1/6 (a regular hexagram). The photos put them within 0.002.
- The corner-turn angle, the half-turn angle and the absence of blocking follow from the geometry and the
  mid-turn photos; nobody has tried this model against the puzzle in hand.
- The inside of the puzzle is not modelled; a dark ball hides the view through the two gaps.
- The LimCube logo on the white centre is left off.
- A score of 0.85 on its own is a loose test here: cuts 10% out still reach 0.82 to 0.85. What shows the
  model right is the gap to the perturbed one, on every photo, and the overlay pictures.
