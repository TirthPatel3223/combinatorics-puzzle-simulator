# Crossing circles, geraniums and a ring of balls

Twenty-three puzzles, seventeen from TheCubicle and six from HKNowStore, whose turns go round points beside the middle, which the other engines cannot do. They run on [`src/rounds`](../src/rounds): every piece has a pose
(a rotation and a place), and a turn is a rotation about any point.

| Puzzle | `?puzzle=` | What it is | Pieces |
|---|---|---|---|
| [Kanyon 2-Circle Puzzle](https://www.thecubicle.com/products/kanyon-2-circle-puzzle) | `kanyon-2-circle-puzzle` | Two flat circles that share a lens of three pieces · 60° turns | 23 |
| [Kanyon Wavy 2-Circle Puzzle](https://www.thecubicle.com/products/kanyon-wavy-2-circle-puzzle) | `kanyon-wavy-2-circle-puzzle` | The same with a wavy top: solved by colour and shape | 23 |
| [VeryPuzzle Seven Star UFO](https://www.thecubicle.com/products/verypuzzle-seven-star-ufo) | `verypuzzle-seven-star-ufo` | Seven 2×2 balls in a disc that swaps their halves | 56 |

Fourteen of VeryPuzzle's, designed by Leslie Le:

| Puzzle | `?puzzle=` | What it is | Pieces |
|---|---|---|---|
| [Mini Geranium](https://www.thecubicle.com/products/verypuzzle-mini-geranium) | `verypuzzle-mini-geranium` | Two circles | 46 |
| [Pocket Geranium](https://www.thecubicle.com/products/verypuzzle-pocket-geranium) | `verypuzzle-pocket-geranium` | Three in a row | 60 |
| [Geranium](https://www.thecubicle.com/products/verypuzzle-geranium-puzzle) | `verypuzzle-geranium` | Five round a pentagon that must stand upright | 71 |
| [Geranium Plus](https://www.thecubicle.com/products/verypuzzle-geranium-plus) | `verypuzzle-geranium-plus` | The same with more cuts | 86 |
| [Geranium V](https://www.thecubicle.com/products/verypuzzle-geranium-v) | `verypuzzle-geranium-v` | Five round a star, five hidden | 116 |
| [Geranium W](https://www.thecubicle.com/products/verypuzzle-geranium-w) | `verypuzzle-geranium-w` | Ten round one, ten hidden | 279 |
| [Olympic Geranium](https://www.thecubicle.com/products/verypuzzle-olympic-geranium) | `verypuzzle-olympic-geranium` | Five like the Olympic rings | 106 |
| [Butterfly Geranium](https://www.thecubicle.com/products/verypuzzle-butterfly-geranium) | `verypuzzle-butterfly-geranium` | Six, one hidden | 146 |
| [Super Geranium](https://www.thecubicle.com/products/verypuzzle-super-geranium) | `verypuzzle-super-geranium` | Five round the Geranium's five | 156 |
| [Super Geranium Plus](https://www.thecubicle.com/products/verypuzzle-super-geranium-plus) | `verypuzzle-super-geranium-plus` | The same with more cuts | 186 |
| [Hex Shaper](https://www.thecubicle.com/products/verypuzzle-hex-shaper-puzzle) | `verypuzzle-hex-shaper` | Three domed circles, 60° | 31 |
| [Eliac](https://www.thecubicle.com/products/verypuzzle-eliac-puzzle) | `verypuzzle-eliac` | Two circles, 90° and 180° | 55 |
| [Snow Mystery](https://www.thecubicle.com/products/verypuzzle-snow-mystery) | `verypuzzle-snow-mystery` | Two layers of six flakes, 60° and 180° | 14 |
| [Super Star](https://www.thecubicle.com/products/verypuzzle-super-star) | `verypuzzle-super-star` | A ball of 32 stars, 72° and 120° | 90 |

Six from HKNowStore. The links go to the collection of the Twisty Puzzles Museum:

| Puzzle | `?puzzle=` | What it is | Pieces |
|---|---|---|---|
| [Arecibo](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=9413) | `arecibo` | Two circles, 120° | 69 |
| [Arecibo Plus](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=10366) | `arecibo-plus` | Three circles and one in the middle, 120° and 60° | 112 |
| [Rainbow Arecibo](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=10205) | `rainbow-arecibo` | Six circles, 120° and 60°, one hidden in the middle | 139 |
| [Rainbow Arecibo Plus](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=10206) | `rainbow-arecibo-plus` | Seven circles with more cuts, 60° | 301 |
| [Pyramium](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=9997) | `pyramium` | Six circles in a triangle, 90° | 83 |
| [VeryPuzzle Algol](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=6103) | `verypuzzle-algol` | Two circles of clear pieces round discs, 36° | 35 |

## The 2-Circle Puzzles

- **Cuts.** Two circles of radius 0.7275 stand 1 apart in a frame of radius 0.872. The part one circle has inside the other is a lens. Turned by 60° about its own middle again and again, the lens's
  outline makes all the cuts: a middle, six quads and six triangles in either circle, three of them (a quad and two triangles) shared.
- **Turns.** `L` and `R` turn a circle clockwise by 60°; `L2`, `L3` and `L'` as usual.
- **Solved.** On the flat one, tiles of the same shape and colour can stand for each other. On the wavy one every tile carries its own bit of the wave, so each must be home and the middles must stand
  the right way round.
- **The wave.** One plain wave missed the marked points of the photo by 10 to 14 pixels. The model uses a smooth height field of 48 bumps, fitted to the corners of the pieces, the rim and the foot of the
  frame; it misses them by 5.6 pixels of 1206.

## The Seven Star UFO

- **Turns.** `T` turns the upper shell by 1/7 (51.4°) and carries the upper halves of all balls one place on. `1U 1R 1F` turn half of ball 1 by 90°, `1x 1y 1z` the whole ball; `2` to `7` the same.
- **Solved.** Every side of every ball has one colour. Balls may stand any way round, as nothing on the disc tells how they should.
- **Shape**, in radii of the disc: the balls stand at 0.565, their seams are turned by 30° from the line to the disc's middle (29.9° by the fit, the same for all seven), and the dome has a radius of
  0.327. The windows, their collars, the ridges and the coloured patches were matched to an enlargement of the shop's photo.

## The Geraniums

- **Cuts.** Circles of radius 1. Middles are L = 1.3925 apart, or L divided by the golden ratio, in directions that are multiples of 18°. Everything is cut into the same seven shapes: arm, tip,
  pentagon, pane, dome, bar and star. The "Plus" cuts split each arm into a star and three bars. One lattice was fitted to the photos of all ten together (`tools/petals/model.py`); the numbers are in
  [`petals.data.ts`](../src/rounds/puzzles/petals.data.ts), written by `tools/petals/write.py`.
- **Blocked turns.** A circle is stuck while a piece lies across its rim. It may stop at any multiple of 36°, but only at some of them do its neighbours come free, and which ones depends on what was
  turned before. A click or a button goes on to the next useful stop; an algorithm names the angle in steps of 36° (`A3`) and is refused if a turn in it is blocked. Buttons of stuck circles are red.
- **Hidden circles.** Between the visible circles of the V (5), W (10) and Butterfly (1) lie places where a further circle fits. They are blocked when the puzzle is solved and come free on the way.
- **Solved.** Pieces of the same shape and colour can stand for each other. The pentagon in the middle of the Geranium, its Plus and both Supers has five triangles and must stand upright.

## The Hex Shaper, the Eliac, the Snow Mystery and the Super Star

- **Hex Shaper.** Three circles of radius 1 stand 1.4 apart on a dome, turning by 60°: the numbers agree with [an open-source simulator](https://github.com/scriptraccoon/hex-shaper). The top falls away
  by 0.038 times the distance squared, so turned tiles tilt, and a turned circle is not solved even where the colours fit. The same picture is on the back.
- **Eliac.** Two circles whose middles are 1/√2 of a radius apart. The left one turns by 90°, the right one by 180°, and with that the cuts close by themselves: nothing is ever blocked.
- **Snow Mystery.** `T` and `L` turn the upper and lower layer by 60°, `A` to `F` flip an arm by 180° and swap its two flakes. The outline of a flake was traced from the shop's photo.
- **Super Star.** Twelve five-pointed (`A` to `L`) and twenty six-pointed stars (`a` to `t`). The six-pointed ones turn by 120°: after 60° the pieces no longer fit. The five-pointed corners stand at
  0.942 of the others' height, and the bottom of a pit is 0.3243 of its five plus 0.2917 of each of its sixes; both were fitted to 27 corners and 20 pits marked on two photos (`tools/petals/starpits.py`,
  5.9 pixels off on photos of about 1000).

## The Arecibos, the Pyramium and the Algol

El Cubitero and Vladi Delimollov made the Arecibo in 2021; Xu Hai Kun made its three relatives and the Pyramium in 2022; Dmitry Andreev designed the Algol (2017), which VeryPuzzle sold.
Lengths are in radii of a circle. The arcs are in [`arecibo.data.ts`](../src/rounds/puzzles/arecibo.data.ts), written by `tools/arecibo/write.py`, which checks that the pieces fill the circles.

- **Arecibo.** Circles at ±0.41. At 60° pieces lie across the other rim, so only 120° is offered, and nothing is ever stuck.
- **Arecibo Plus and Rainbow Arecibo.** While every circle stands at a multiple of 120°, all that show can turn. At 60° some of them are stuck. The panel turns by 120° and has a switch (`J`) for 60°;
  algorithms count in 60° (`A` is 60°, `A2` is 120°).
- **The Rainbow's hidden circle.** After `A C' E3` the rims line up round the middle, and a seventh circle `M` can turn by 120°. This follows from the cuts; no page mentions it.
- **Rainbow Arecibo Plus.** The extra cuts make every 60° turn possible, so nothing is ever stuck, and the middle circle turns like the others. The museum counts seven circles, the shop's title six.
- **Pyramium.** Quarter turns, never stuck.
- **Algol.** Four shapes: triangle with a hole, bone, oval and horn, the last lying either way up. Circles are 1.2959 apart. A click goes on to the next stop that frees the other circle: 36° never does
  from solved, 72° (`L`) or 144° (`R`) and more do. A scan of 300 random positions found no useful stop between the multiples of 36°. The discs in the middle are fixed. The cover is three sheets of
  acrylic with slots for the fingers.
- **Solved.** Pieces of the same shape and colour can stand for each other.

## Scrambles

Real turns from solved, listed in the Scramble card and undone by undo: 36 turns of the two circles in turn, or nine rounds of six turned half-balls and a turn of the disc.
`tests/rounds/rounds.test.ts` checks that at most 35% of the pieces are still at home.

The Geraniums take 30 to 140 turns, each chosen from six drawn at random for leaving many circles free, and circles not used much. Only stops that free a neighbour are drawn. The Butterfly's scramble
begins with one of five short ways to its hidden circle, found by search. Those that take long to find are stored by `npm run bake`.

The Arecibo takes 36 turns, the Pyramium and the Algol 60, the Rainbow Plus 90. The Plus and the Rainbow mix calm turns by 120° with trips in which three circles go to 60° and back, about 50 and 80 turns;
the trips of the Rainbow also turn its hidden circle. Every turn is checked against the real position. Over six seeds each, 0 to 14% of the pieces stayed home.

## Layover

`tools/rounds/lay.py` lays the app's **final meshes** over the photos. Only the camera moves. Every pixel of the photo takes the colour it is nearest to, and Dice compares the area of each
colour with the model's (1 is a perfect match). "Lines" is the share of the model's grooves within 2 pixels of a dark line; "moved" is the model with its cuts 0.05 off. Whole areas of colour
hardly notice a moved cut, so for these stickerless puzzles the lines tell more.

| Puzzle | Photo | Colours, mean | Moved | Lines | Lines, moved |
|---|---|---|---|---|---|
| Kanyon 2-Circle Puzzle | 1, 2 | 0.962, 0.954 | 0.951, 0.939 | 0.539, 0.795 | 0.492, 0.725 |
| Kanyon Wavy 2-Circle Puzzle | 1 | 0.941 | 0.949 | 0.383 | 0.398 |
| VeryPuzzle Seven Star UFO | 1 | 0.689 (black 0.965, pink 0.412) | 0.582 (0.959, 0.205) | 0.708 | 0.733 |

- **One photo of the Wavy.** Both pictures of the shop are the same shot, once cut out. There is no second view to check against, and on this one the grooves are too faint to
  tell the right model from the moved one.
- **UFO: 0.41 for the pink patches, far below the goal of 0.85.** They are about 10 pixels wide on the only usable photo, half in shadow, and a shift of three pixels halves the score. The black area scores
  0.965, and balls moved by 0.05 halve the pink score. Three photos of a clear version show the same ring, dome and seven alike crosses (they were used for the fit), but its see-through shells cannot be compared by colour.

### VeryPuzzle's fourteen

"Moved" is a wrong model for comparison: the flat puzzles with cutting circles 5% too large, the flakes of the Snow Mystery 0.05 further out, the five-pointed corners of the Super Star 0.05 higher.

| Puzzle | Photo | Colours, mean | Moved |
|---|---|---|---|
| Mini Geranium | shop | 0.872 | 0.646 |
| Pocket Geranium | shop | 0.899 | 0.700 |
| Pocket Geranium | box art (colours only) | 0.976 | 0.960 |
| Geranium | shop | 0.897 | 0.694 |
| Geranium | collector's blog | 0.869 | 0.677 |
| Geranium Plus | shop | 0.880 | 0.687 |
| Geranium V | shop | 0.862 | 0.645 |
| Geranium W | shop | **0.836** | 0.691 |
| Olympic Geranium | shop | 0.868 | 0.711 |
| Butterfly Geranium | shop | 0.868 | 0.707 |
| Super Geranium | shop | 0.853 | 0.712 |
| Super Geranium Plus | shop | **0.838** | 0.711 |
| Eliac | shop | **0.847** | 0.657 |
| Hex Shaper (outline; grooves on a line) | shop, two | 0.986, 0.977; 0.978, 0.944 | outline the same; 0.851, 0.749 |
| Snow Mystery | shop | 0.902 | 0.899 |
| Snow Mystery | collector's blog | 0.898 | 0.891 |
| Super Star | shop, black | **0.760** | 0.718 |
| Super Star | shop, white | **0.829** | 0.768 |

- **Under 0.85.** The cuts line up on all of these; what is lost is colour. A reflection turns the purple and magenta at the bottom of the W pale, and the rims of the clear cover shine white across the
  Super Plus. The shop's Eliac is small and has a logo and the cover's rims over it. On the black Super Star dark stickers are taken for plastic and shiny plastic for stickers. Its stickers near the
  rim of the ball are slivers a few pixels wide, on the white one too.
- **One usable photo:** Mini, W, Olympic, Butterfly, both Supers and the Eliac. Plus and V also have a photo of a see-through version that agrees with the layout of the colours but cannot
  tell a moved model apart (0.775 against 0.758, and 0.670 against 0.668; blues get mixed up).
- **The Snow Mystery's moved model scores almost the same.** Whole flakes hardly notice a small shift; the hub does (0.93 against 0.90).
- **Hex Shaper.** Its pieces are black in black on the photos, so outline and grooves are compared instead of colours.
- On some photos circles are turned: those of the Mini, Pocket, Geranium, Hex Shaper and Snow Mystery. The model was turned the same way (`TURNED` in `tools/rounds/layover.gen.ts`).

### The six from HKNowStore

The same method; "moved" has cuts of radius 1.05 instead of 1.

| Puzzle | Photo | Colours, mean | Moved | Lines | Moved |
|---|---|---|---|---|---|
| Arecibo | collection | 0.917 | 0.867 | 0.960 | 0.689 |
| Arecibo Plus | collection | 0.935 | 0.921 | 0.959 | 0.671 |
| Rainbow Arecibo | collection | 0.861 | 0.841 | 0.942 | 0.810 |
| Rainbow Arecibo | shop, front | 0.969 | 0.932 | 0.878 | 0.563 |
| Rainbow Arecibo | shop, back | 0.958 | 0.924 | 0.785 | 0.554 |
| Rainbow Arecibo Plus | collection | 0.927 | 0.883 | 0.884 | 0.758 |
| Pyramium | collection | 0.930 | 0.910 | 0.941 | 0.790 |
| Algol | shop, front | 0.952 | 0.943 | | |
| Algol | shop, underside | 0.946 | 0.944 | | |

- **Algol.** The colours cannot tell a moved model apart, and the lines are of no use on clear plastic. The holes in the triangles can (`tools/arecibo/holes.py`): 0.783 and 0.810, against 0.614 and 0.677
  with the circles 0.05 further apart and 0.446 and 0.570 turned by 6°. The size of the holes was itself set from these two photos. Loose pieces in the real one lie up to 0.03 out of place.
- **One photo:** Arecibo, Arecibo Plus, Rainbow Plus and Pyramium.
- On the collection's Rainbow Arecibo the pink middle and the violet pieces come out nearly the same colour (0.41 for the middle).

## What is a guess

- **2-Circle:** its thickness. The photos show red on the left once and blue once; one of them is turned end for end.
- **UFO colours:** the photos show pink on top and green, blue, orange, red and yellow at the sides, but not how they go round. Yellow opposite pink, green opposite blue and orange opposite red are guesses.
- **UFO outline:** the disc's height between dome and rim. The balls set how high it must be at least.
- **UFO engraving:** the small signs, the dotted lines and the maker's name on the shell are left out.
- **Geraniums:** the thickness of tiles and frame, the back, and the hidden circles. No page describes those; they follow from the cuts, and the shop's "21 rings" for the W fits them.
- **Super Star:** the colours of the 18 stars that the shop's photo of the black one does not show. Which stickers belong together is certain, as is that all colours differ.
- **Hex Shaper colours:** the real one comes black with stickers of other schemes; the colours are those of the simulator.
- **Arecibos and Pyramium:** the backs of all but the Rainbow Arecibo (taken to be like the front), how wide and deep the grooves are, and the rim of the frame, which fits the sizes in millimetres.
- **Algol:** how thick the three sheets are, and the exact places of the screws.
- **Left out:** the clear covers over the Geraniums and the Eliac, and all logos.

## Sources

Product pages of TheCubicle (links above), [Gabriel Fernandes' puzzle collection](https://mypuzzlecollection.blogspot.com/2021/) and [a UFO unboxing video](https://www.youtube.com/watch?v=DBPoUmuXnfQ).

For VeryPuzzle's fourteen also the collector's posts on the [Geranium](https://mypuzzlecollection.blogspot.com/2014/03/geranium.html) and the
[Snow Mystery](http://mypuzzlecollection.blogspot.com/2013/05/snow-mystery.html), the maker's pages of the [Super Star](https://verypuzzle.com/product/super-star-preorder/) and the
[see-through Geraniums](https://verypuzzle.com/product/geranium-translucent-series/), [Jaap's page on Tricky Disky](https://www.jaapsch.net/puzzles/tricky.htm) and the
[Hex Shaper simulator](https://github.com/scriptraccoon/hex-shaper).

For HKNowStore's six the pages of the museum above, [CubeIn's Rainbow Arecibo](https://cubein.cn/products/rainbow-arecibo) and
[Los Mundos de Rubik's Algol](https://www.losmundosderubik.es/en/2d-puzzles/1536-verypuzzle-algol.html) for photos, and two simulators to compare cuts and numbers of pieces with:
[RingTwist](https://github.com/JoshMermel/ringtwist) and [Geraniums Pot](https://github.com/grigorusha/GeraniumsPot). No code or files were taken from them.
HKNowStore's own pages were not opened, because its robots.txt shuts out Claude.

## Not done

There is no solver ladder for these puzzles, so the "Solver rungs" link is hidden on their pages.

## Tools

Run with `npx vitest run --config tools/rounds/vitest.config.ts <file>`: `tools/rounds/layover.gen.ts`, then `python tools/rounds/lay.py`; `tools/rounds/favicon.gen.ts`.

The fits of the fourteen are in `tools/petals`: `cams.py <photos>` finds the cameras, `write.py <photos>` writes the shapes, `starfit.py` and `starpits.py` do the Super Star. `ASSETS` tells `lay.py`
where `dev-assets` is.

Those of HKNowStore's six are in `tools/arecibo`: `write.py` writes the shapes, `camfit.py` and `algolfit.py` find the photos' planes, `colours.py` reads the colours, `photos.py` puts both into
`tools/rounds/photos.json`, `holes.py` compares the Algol's holes.
