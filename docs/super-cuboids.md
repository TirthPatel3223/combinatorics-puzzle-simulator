# Super cuboids: circles in the faces

`?puzzle=cuboids&cuboid=<id>`, family "Super Cuboids". The engine is that of the other cuboids ([cuboids.md](cuboids.md)); what the
circles add is in `src/cuboids/circles.ts` (rules and shapes) and `src/cuboids/render/circlePieces.ts` (meshes). The SQ2 has a page of
its own: [camouflage-2x2x6-sq2.md](camouflage-2x2x6-sq2.md). The Cube4You Cubic 3×3×4 (`3x3x4-cubic`) and the ZiinA 1×1×4 (`1x1x4`)
came at the same time and need nothing special; their numbers are at the end.

## The puzzles

| Id | Puzzle | Circles |
| --- | --- | --- |
| `2x2x4-super` | WitEden Super 2×2×4 | both ends, tops of the inner cubies |
| `3x3x3-super` | WitEden Super 3×3×3 (2011), also its later edition :00 | white 0, yellow 0 |
| `3x3x4-super` | WitEden Super 3×3×4 (2011) | white 0, yellow 0; layers 3/4 as thick |
| `3x3x4-super-01` | WitEden Super 3×3×4 :01 | white 1, yellow 0 |
| `3x3x5-super-i` / `-ii` | WitEden Super 3×3×5 I / II | white 0 / white 1, yellow end plain |
| `3x3x5-super-00` / `-01` | WitEden Super 3×3×5 :00 / :01 | white 0, yellow 0 / 1 |
| `3x3x6-super` | WitEden Super 3×3×6 | white 0, yellow 0 |
| `3x3x5-super-cuboid` | Calvin's Super 3×3×5 | R L F B; caps U D |
| `3x3x4-super-icube` | Calvin's Super i-Cube | all but U; cap U |
| `3x3x5-super-semi` | Calvin's Semi-Super 3×3×5 | F R only; caps U D |
| `3x3x5-super-l-cube` | Calvin's Super L-Cube | D L F B; caps U R |
| `3x3x5-super-t-cube` | Calvin's Super T-Cube | U F B; caps R L D |
| `3x3x5-super-trio` | Calvin's Super Trio | D L F; caps U R B |
| `3x3x5-super-crossoid` | Calvin's Super Crossoid | F B; caps U D R L |
| `3x3x5-super-temple` | Calvin's Super Temple | F; the other five are caps |
| `4x4x6-super` | TomZ Super 4×4×6 | none: strips on the stickers show which way every centre is turned |

## Three kinds of circle

**WitEden 3×3×N (`locked`).** The centre piece decides what the circle does. Type 0: the core holds it, and the ring turns round it.
Type 1: it goes with the ring. That is what `:00` and `:01` mean. The type belongs to the centre piece, so a half turn that carries a
centre to the other end carries its type there. Whole pieces have no round pocket: one that reaches the level of a circle jams the
layer if the circle would have to stay while the piece moves.

- The 3×3×5 I and II are a 3×3×6 with one end layer left out: the axis is half a cubie off the middle, the white circle is on the
  short side and the yellow end is plain. The `:00` and `:01` are the other way round, white on the long side, circles in both ends.
- After a half turn of a side, pieces stick out past the end. On a `:00` or `:01` they stand on the round track of the circle, and `D+`
  turns what sticks out.
- The Super 3×3×6 is a centre-shifted 3×3×7 without one end layer. Its sides turn 90° and it changes shape.

**Calvin's (`free`).** Every face without a cap has a circle, and that circle is a cap whose height was cut off. It has nine pieces, turns by
itself (`Fo` turns the circle in front, `F` the layer with it), and a cap that lands on the face turns with it. So all these puzzles are the 6-arm
Cross Cube with some arms cut short, and nothing ever locks. The Semi-Super is the exception: it has circles on two faces only, and the
whole pieces of the other two hold a circle or a cap that they reach into.

**WitEden 2×2×4 (`stem`).** A quarter of the circle is the top of the inner cubie under the cap. It needs no rule of its own; it only shows
where the core is.

## Sources

- The 22 product pages on thecubicle.com, listed at the end.
- TwistyPuzzles museum: 7859 (3×3×4 :01), 7860 to 7863 (3×3×5 I, II, :00, :01) with pictures of turned layers, 7864 to 7867, 3567, 3809,
  1755 and 1129. The pictures of 7859 with the white and the yellow end turned are what settles which end is of type 1.
- TwistyPuzzles forum, topic 25893.
- Videos: TWBzkfdh1oM, zZ1tXrbqqD0, Tmfi5fpxRyU, ydEorQfSlaI, jT7IyOwXeEE, OHmFPI3D1_w, sKOg5l4aCQo.

## Geometry

Unit: one cubie. All constants are in `src/cuboids/catalog.ts` (`WITEDEN_RHO`, `CALVIN_RHO`, `STEM_RHO`, `layerHeight`) and `config.ts`.

| What | Value | How it was found |
| --- | --- | --- |
| Radius of WitEden's circle | 1.18 | sweep of the radius against the photos (`tools/super-cuboids/rho.py`) |
| Radius of Calvin's circle | 1.20 | the darkest ring on the rectified faces: 1.18 to 1.25 on the clear photos |
| Radius of the 2×2×4's circle | 0.60 | the same sweep |
| Layers of the 2011 Super 3×3×4 | 0.75 | free layer height (`height.py`): the puzzle is as high as it is wide |
| Cubic 3×3×4 | 1/2, 1, 1, 1/2 | product photo; the control with nearly equal layers scores clearly lower |
| 1×1×4 stickers | margin 0.035, corner radius 0.06 | they fill the faces nearly to the edge |

Stickers next to a circle keep one margin from the straight and from the round sides. The app draws all of them on black plastic.

Inside, a circle piece has a flat foot in a pocket of the pieces round it. The feet are 0.35 cubies deep on WitEden's and 0.28 on
Calvin's: three circles meet at a corner, which leaves no more than 1.5 − 1.2 = 0.3. `tests/cuboids/circles.test.ts` fills every piece with points and checks that no
two pieces share room at rest, 17° and 45° into a turn, for 30 random turns of each puzzle, and that turns the engine refuses do
push pieces through each other.

### Stickers on the hidden sides

Calvin's Supers exist with stickers on black plastic and without stickers, in coloured plastic. The stickered ones are bare black on the sides
that show when the puzzle changes shape (HKNowStore's photos of a turned black Trio, NS-CB1869, and X-Cube, NS-CB1683), and so are WitEden's
(video Vyy7c9nnDg8, 0:35). The stickerless ones are coloured there too. TheCubicle sells seven of the eight only stickerless, so those seven
(`circles.innerStickers`) have black plastic with stickers on the hidden sides as well, in the colours of the stickerless plastic. The
Semi-Super is sold with stickers and stays bare.

The colours are read off the maker's video of the stickerless X-Cube (cYS8XaxCBHs, 0:17 to 0:35) and a solve of the stickerless Super 3×3×5 (Tmfi5fpxRyU):

- A side of a cap piece has the colours of the outer faces it touches. If there are two, they meet on the diagonal from the corner they share.
- The core under a cap has the cap's colour, seen round the circle once flat pieces lie there.
- The underside of a cap piece has no sticker: something always lies under it, and it shows only during a turn.

They do not count for whether the puzzle is solved. `tests/cuboids/innerStickers.test.ts` checks that no bare side shows after any move of a scramble.

## Scramble

Every puzzle has a recipe of its own in `src/cuboids/algorithms.ts`; `src/cuboids/recipeScramble.ts` plays it. Every move is listed and
played from the solved puzzle.

**1. Algorithms.** A layer with a circle turns only while the circle is whole, a cap only while it is complete, and most turns of the
sides end that. Random turns therefore soon move nothing but sides. So the first stage uses algorithms that begin and end with
every layer free and the puzzle in shape. They were found by search (`tools/super-cuboids/algs.gen.ts`), 8 to 14 per puzzle. "Fine" ones move
a few pieces of one or two kinds: three corners, three edges, the pieces of a circle, pieces of a cap for pieces of a circle. "Wide" ones carry big
parts of the puzzle from one end or arm to another. They come in turn, from any side the puzzle looks the same from, forwards or
backwards, with one or two single turns before each.

**2. The jumble.** On the 15 puzzles that change shape, a guided walk of 14 to 26 turns then breaks the outline. At every step it weighs six
possible turns and prefers those that leave fewer boxes in the solved outline and fewer side by side; it always keeps some layers
free. Of four such walks the best is played, slowly enough to follow.

The other puzzles have no shape to lose. On the Super 3×3×3 the walk spreads the circle pieces evenly over all six faces instead, which jams the
circles. The Super 3×3×4, the :01 and the Cubic 3×3×4 never jam, so they end with plain turns. The 1×1×4 is only four cubes that turn on one axis.

How far the outline is broken: first the share of the boxes outside the core that are still where some position of the solved outline has
one, then the contacts between them compared with the solved puzzle. Medians of 16 (`tools/super-cuboids/jumble.gen.ts`):

| Puzzle | Moves | 500 random turns | Scramble |
| --- | --- | --- | --- |
| Super 2×2×4 | 65 + 14 | 50 % / 25 % | 38 % / 0 % |
| Super 3×3×5 I | 107 + 18 | 67 % / 50 % | 56 % / 17 % |
| Super 3×3×5 II | 96 + 17 | 56 % / 50 % | 56 % / 17 % |
| Super 3×3×5 :00 | 115 + 14 | 54 % / 100 % | 56 % / 17 % |
| Super 3×3×5 :01 | 105 + 14 | 55 % / 92 % | 56 % / 0 % |
| Super 3×3×6 | 89 + 15 | 34 % / 64 % | 30 % / 33 % |
| Calvin's Super 3×3×5 | 116 + 21 | 39 % / 33 % | 33 % / 17 % |
| Calvin's Super i-Cube | 122 + 18 | 33 % / 25 % | 22 % / 0 % |
| Calvin's Semi-Super | 140 + 20 | 44 % / 33 % | 33 % / 8 % |
| Calvin's Super L-Cube | 122 + 21 | 44 % / 33 % | 39 % / 21 % |
| Calvin's Super T-Cube | 119 + 22 | 63 % / 53 % | 56 % / 36 % |
| Calvin's Super Trio | 124 + 21 | 59 % / 50 % | 52 % / 36 % |
| Calvin's Super Crossoid | 122 + 21 | 72 % / 67 % | 67 % / 60 % |
| Calvin's Super Temple | 122 + 18 | 87 % / 82 % | 84 % / 82 % |
| TomZ Super 4×4×6 | 146 + 20 | 41 % / 31 % | 34 % / 21 % |

On the 3×3×5s only the nine boxes of one end can stick out, five of nine (56 %) is the least one side can keep. The Crossoid has four caps and the
Temple five, for six faces, so most places are filled whatever one does. The pieces are as mixed as after 700 random turns
(`tests/cuboids/superScramble.test.ts`).

The Semi-Super is the exception to "in shape": its whole pieces hold the circles, and no short algorithm was found that moves the core and
gets back into shape. Three of its algorithms only leave every layer free.

## Photo layover

`python tools/super-cuboids/layover.py` and `boxed.py` fit a camera to each photo, draw the app's own meshes through it and compare
sticker areas (Dice). The control repeats the fit with a wrong dimension: circles of radius 1.02 for WitEden's, other layer heights for the cubic, a slightly
thinner or differently circled puzzle for Calvin's. Sheets are in `fit-out/super-cuboids/`.

| Puzzle | Dice per photo (control) | Inside the circle |
| --- | --- | --- |
| Super 3×3×3 | 0.920 (0.878); 0.915 (0.879) | 0.899, 0.895 |
| The same, photos of the :00 | 0.928 (0.880); 0.915 (0.865) | 0.882, 0.891 |
| Super 3×3×4 | 0.922 (0.885); 0.904 (0.870) | 0.895, 0.926 |
| Super 3×3×4 :01 | 0.885 (0.867); 0.907 (0.871); 0.897 (0.881); 0.903 (0.858) white end half turned; 0.904 (0.861) yellow end half turned | 0.853, 0.936, 0.848, 0.931, 0.905 |
| Super 3×3×5 I | 0.931 (0.913); 0.889 (0.845); 0.912 (0.894); 0.895 (0.845) layer half turned | 0.904, 0.895, 0.860, 0.917 |
| Super 3×3×5 II | 0.901 (0.880); 0.900 (0.866); 0.899 (0.857) layer half turned | 0.885, 0.893, 0.931 |
| Super 3×3×5 :00 | 0.911 (0.898); 0.903 (0.860); 0.910 (0.897); 0.894 (0.855) after R2 L2 | 0.847, 0.927, 0.843, 0.911 |
| Super 3×3×5 :01 | 0.903 (0.888); 0.897 (0.844); 0.915 (0.901); 0.877 (0.848) after R2 L2 | 0.859, 0.934, 0.854, 0.872 |
| Super 3×3×6 | 0.929 (0.915); 0.926 (0.914) | 0.898, 0.875 |
| Cubic 3×3×4 | 0.904 (0.833); 0.864 (0.803) | – |
| Super 2×2×4 | 0.958 (0.956); 0.963 (0.962) | 0.823, 0.820 |
| TomZ Super 4×4×6 | 0.877; 0.842 (0.691) out of focus | – |
| Calvin's Super 3×3×5 | 0.954 (0.936) | – |
| Calvin's Super i-Cube | 0.942 (0.912) | – |
| Calvin's Semi-Super | 0.835 (0.789) black one, behind its box; 0.919 (0.872) white one | – |
| Calvin's Super Crossoid | 0.938 (0.843) | – |
| Calvin's Super Temple | 0.933 (0.838) | – |
| Calvin's Super L-Cube | 0.871 (0.356) | – |
| Calvin's Super T-Cube | 0.851 (0.685) | – |
| Calvin's Super Trio | 0.893 (0.401) | – |
| ZiinA 1×1×4 | 0.966 (0.823); 0.976 (0.894) turned | – |

What the table does not hide:

- Of each of Calvin's puzzles only one photo was found, TheCubicle's. The Semi-Super's shows two specimens.
- The black Semi-Super stands behind the haze of its box, and the second TomZ is out of focus. Both stay a little below 0.85.
- On the 2×2×4 the circle is so small that a wrong radius hardly changes the total; the stickers inside the circle tell the difference
  (0.82 against 0.70 and 0.69).
- On five photos seen at a flat angle, the thin slivers of the edges outside the circle (up to 0.63 to 0.70) are below 0.85 on their own.

## Guesses

- The other five stickerless puzzles have the same colours on their hidden sides as the X-Cube and the Super 3×3×5; the videos show only these two.
- The Super 3×3×6 is of type 0/0. Its page does not say so; the pictures on its box show the bar with two arms.
- The unnumbered Supers of 2011 are of type 0/0. TheCubicle says of the 3×3×3 that only the middle layer turns its circles, which agrees. The :00
  then plays the same, so it has no entry of its own; no source compares the two directly.
- The depth of the feet and pockets inside, and that a ring which is not complete still turns on the round track.
- No solver ladder exists for these puzzles yet, so they have no "Solver rungs" button.

## Product pages

- [Cube4You Cubic 3x3x4](https://www.thecubicle.com/products/cube4you-cubic-3x3x4)
- [Ziina 1x1x4](https://www.thecubicle.com/products/ziina-1x1x4)
- [Ji Camouflage 2x2x6 SQ2](https://www.thecubicle.com/products/ji-camouflage-2x2x6-sq2)
- [WitEden Super 2x2x4 Cuboid](https://www.thecubicle.com/products/witeden-super-2x2x4-cuboid)
- [WitEden Super 3x3x4](https://www.thecubicle.com/products/witeden-super-3x3x4)
- [WitEden Super 3x3x4:01 Cuboid](https://www.thecubicle.com/products/witeden-super-3x3x4-01-cuboid)
- [WitEden Super 3x3:00 Cuboid](https://www.thecubicle.com/products/witeden-super-3x3x3-00-cuboid)
- [WitEden Super 3x3x5 I Cuboid](https://www.thecubicle.com/products/witeden-super-3x3x5-i-cuboid)
- [WitEden Super 3x3x5 II Cuboid](https://www.thecubicle.com/products/witeden-super-3x3x5-ii-cuboid)
- [WitEden Super 3x3x5:00 Cuboid](https://www.thecubicle.com/products/witeden-super-3x3x5-00-cuboid)
- [WitEden Super 3x3x5:01 Cuboid](https://www.thecubicle.com/products/witeden-super-3x3x5-01-cuboid)
- [WitEden Super 3x3x6 Cuboid](https://www.thecubicle.com/products/witeden-super-3x3x6-cuboid)
- [TomZ Super 4x4x6 Cuboid](https://www.thecubicle.com/products/tomz-super-4x4x6-cuboid-1)
- [Calvin's 3x3x5 Super Cuboid](https://www.thecubicle.com/products/calvins-3x3x5-super-cuboid)
- [Calvin's 3x3x5 Semi-Super Cuboid (Adjacent Circles)](https://www.thecubicle.com/products/calvins-3x3x5-semi-super-cuboid-adjacent-circles)
- [Calvin's 3x3x5 Super i-Cube](https://www.thecubicle.com/products/calvins-3x3x5-super-i-cube)
- [Calvin's 3x3x5 Super L-Cube](https://www.thecubicle.com/products/calvins-3x3x5-super-l-cube)
- [Calvin's 3x3x5 Super T-Cube](https://www.thecubicle.com/products/calvins-3x3x5-super-t-cube)
- [Calvin's 3x3x5 Super Trio Cube](https://www.thecubicle.com/products/calvins-3x3x5-super-trio-cube)
- [Calvin's 3x3x5 Super Crossoid](https://www.thecubicle.com/products/calvins-3x3x5-super-crossoid)
- [Calvin's 3x3x5 Super Temple Cube](https://www.thecubicle.com/products/calvins-3x3x5-super-temple-cube)
- [WitEden Super 3x3](https://www.thecubicle.com/products/witeden-super-3x3x3)
