# Clocks

Twenty-four clock puzzles: three from QiYi and 21 from Cube4You's 3D-printed series. They are the only puzzles here without layers, so they have their own engine, `src/clocks/`. The tabs are `?puzzle=<id>` with the ids in `src/clocks/ids.ts`.

## How a clock works

- Every dial has a hand on the front and another on the back. Between four (or three) dials sits a **pin**.
- A pin carries a small gear. Pushed **out at the front** it meshes with the front dials around it; pushed the other way it meshes with the back dials around it.
- Some dials are **wheels**: gears you turn by hand at the rim. A wheel's front and back are one part, so its two hands always move together.
- Turning a wheel turns everything it is geared to. Dials never mesh with each other, only through a pin, so all dials in a train turn the same way and the pins turn the other way.
- Hours are counted clockwise as seen from the front, on both sides. Seen from the back, a clockwise turn is therefore a minus hour.

Turns made with the pins fixed can be swapped freely, and so can turns with different pin settings: every turn adds hours to a fixed set of hands. A clock is a problem in linear algebra modulo 12, not in permutations.

**Uni-wheel clocks** have a single wheel, at a slot in the rim. **Maze clocks** have a red line instead of hands: the clock is solved when the line is whole again.

## The 24 models

*Free* is how many hands can be set independently: two for each dial, less one for each wheel. Clock-21 loses eight more (see below). A clock has 12^free positions, not counting the pins.

The last two columns compare the model with photos: the overlap (Dice, 1 is perfect) of the outline and of the dial faces. The two numbers are two photos; – means the outline can't be told from the background there.

| clock | dials | pins | wheels | free | outline | dials |
|---|---|---|---|---|---|---|
| [QiYi Magnetic Clock](https://www.thecubicle.com/products/qiyi-magnetic-clock-blue) | 9 | 4 | 4 | 14 | – · – | 0.93 · 0.95 |
| [Cube4You 4×4 Clock](https://www.thecubicle.com/products/cube4you-4x4-clock) | 16 | 9 | 4 | 28 | 1.00 · 0.99 | 0.97 · 0.93 |
| [Cube4You 5×5 Clock](https://www.thecubicle.com/products/cube4you-5x5-clock) | 25 | 16 | 4 | 46 | 0.99 · 0.99 | 0.96 · 0.92 |
| [Cube4You 6×6 Clock](https://www.thecubicle.com/products/cube4you-6x6-clock) | 36 | 25 | 4 | 68 | 1.00 · 0.99 | 0.95 · 0.93 |
| [Cube4You 7×7 Clock](https://www.thecubicle.com/products/cube4you-clock-7x7) | 49 | 36 | 4 | 94 | 0.99 · 0.99 | 0.95 · 0.95 |
| [Cube4You 8×8 Clock](https://www.thecubicle.com/products/cube4you-8x8-clock) | 64 | 49 | 4 | 124 | 1.00 · 1.00 | 0.93 · 0.94 |
| [Cube4You Clock-21](https://www.thecubicle.com/products/cube4you-clock-21) | 21 | 12 | 4 | 30 | 0.98 · – | 0.96 · 0.95 |
| [Cube4You 3×3 Clock Plus](https://www.thecubicle.com/products/cube4you-3x3-clock-plus) | 13 | 12 | 4 | 22 | 1.00 · 0.99 | 0.96 · 0.92 |
| [Cube4You 5×5 Clock Plus](https://www.thecubicle.com/products/cube4you-5x5-clock-plus) | 25 | 24 | 4 | 46 | 1.00 · – | 0.97 · 0.89 |
| [Cube4You 7×7 Clock Plus](https://www.thecubicle.com/products/cube4you-7x7-plus-clock) | 41 | 40 | 4 | 78 | 1.00 · 0.99 | 0.94 · 0.96 |
| [Cube4You Maze 4×4 Clock](https://www.thecubicle.com/products/cube4you-maze-4x4-clock) | 16 | 9 | 4 | 28 | 0.99 · 1.00 | – · – |
| [Cube4You 8×8 Maze Clock](https://www.thecubicle.com/products/cube4you-8x8-maze-clock) | 64 | 49 | 4 | 124 | 1.00 · 0.99 | 0.93 · 0.88 |
| [Cube4You 4×4 Uni-Wheel Clock](https://www.thecubicle.com/products/cube4you-4x4-uni-wheel-clock) | 12 | 9 | 1 | 23 | 1.00 · – | 0.94 · 0.92 |
| [Cube4You 5×5 Uni-Wheel Clock](https://www.thecubicle.com/products/cube4you-5x5-uni-wheel-clock) | 21 | 16 | 1 | 41 | 1.00 · 0.99 | 0.96 · 0.94 |
| [Cube4You 6×6 Uni-Wheel Clock](https://www.thecubicle.com/products/cube4you-6x6-uni-wheel-clock) | 24 | 21 | 1 | 47 | 1.00 · – | 0.94 · 0.90 |
| [Cube4You Hexagram-19 Uni-Wheel Clock](https://www.thecubicle.com/products/cube4you-hexagram-19-uni-wheel-clock) | 19 | 24 | 1 | 37 | 1.00 · 0.99 | 0.95 · 0.94 |
| [Cube4You Hexagram-13 Clock](https://www.thecubicle.com/products/cube4you-hexagram-13-clock) | 13 | 9 | 6 | 20 | 1.00 · 0.98 | 0.96 · 0.92 |
| [Cube4You Hexagram-19 Clock](https://www.thecubicle.com/products/cube4you-hexagram-19-clock) | 19 | 24 | 6 | 32 | 0.99 · – | 0.95 · 0.89 |
| [Cube4You Hexagram-22 Clock](https://www.thecubicle.com/products/cube4you-hexagram-22-clock) | 22 | 28 | 4 | 40 | – · 0.99 | 0.94 · 0.93 |
| [Cube4You Hexagram-37 Clock](https://www.thecubicle.com/products/cube4you-hexagram-37-clock) | 37 | 54 | 6 | 68 | 0.99 · 0.99 | 0.95 · 0.95 |
| [QiYi Pentagram Clock](https://www.thecubicle.com/products/qiyi-pentagram-clock-magnetic) | 10 | 5 | 5 | 15 | 0.99 | 0.94 |
| [QiYi Triangle Clock](https://www.thecubicle.com/products/qiyi-triangle-clock-magnetic) | 6 | 3 | 3 | 9 | 0.97 | 0.94 |
| [Cube4You Triangle-10 Clock](https://www.thecubicle.com/products/cube4you-triangle-10-clock) | 10 | 9 | 3 | 17 | – · 0.99 | 0.92 · 0.93 |
| [Cube4You Pentagon Clock](https://www.thecubicle.com/products/cube4you-pentagon-clock) | 16 | 20 | 5 | 27 | 0.98 · 0.99 | 0.84 · 0.90 |

The Pentagon's two numbers come from the two halves of one small shop picture; its 0.84 is the only value below 0.85. The QiYi Triangle and Pentagram have one usable photo each. For the QiYi clock one photo shows it lying in its box, and the other is cropped, so its outline can't be compared. The 4×4 Maze has dials in the colour of the plate, so it is compared by its line: the line in the photos lies on the model's line to 0.04 of the distance between two dials (0.0375 is what a perfect match gives, because the line has a width).

## Where the facts come from

| fact | source |
|---|---|
| Pins, gears, front and back | [Jaap's Puzzle Page](https://www.jaapsch.net/puzzles/clock.htm), [US patent 4,869,506](https://patents.google.com/patent/US4869506A) |
| The photos and names | the product pages in the table, and Cube4You's own shop [cubein.cn](https://www.cubein.cn) |
| The uni-wheel idea | [Twisty Puzzles museum, entry 5946](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=5946) |
| Competition notation and scramble of the 3×3 | [WCA regulations, clock notation](https://www.worldcubeassociation.org/regulations/#12g) |

Layout, outline and dial size were measured. `tools/clocks/fit.py` finds every dial in a photo and fits one perspective to all of them; the mean error is 0.002 to 0.013 of a dial distance on almost all photos. The thickness of the body and the length of the pins were fitted on photos taken at an angle (`tools/clocks/thick.py`): 0.6 to 0.7 dial distances for most, 0.9 for the 8×8.

## Things that are different from what you would expect

- **3×3 and 5×5 Clock Plus** are not 3×3 and 5×5 grids. The dials stand like the black squares of a chessboard: 13 and 25 dials with 12 and 24 pins. The 7×7 Plus has 41 dials, and the 6×6 Uni-Wheel is laid out in the same way.
- **Clock-21** has eight dials that hang on one pin, and that pin also touches a corner wheel. Whichever way the pin stands, the wheel turns either the front or the back of such a dial. So front and back always add up to the wheel, and 30 hands are free instead of 38.
- **Hexagram-19**: on the one TheCubicle sells, twelve o'clock points at a corner dial. A small photo in Cube4You's shop shows a print turned by 30°. The model follows TheCubicle.
- **Hexagram-22**: a photo in Cube4You's shop shows extra pins along the edge, some of them circled in green. TheCubicle's photos show 28 pins and none at the edge. The model follows TheCubicle.

## Guesses

Nothing published settles these. All of them only change how a clock looks or which dial is turned, except the second.

1. **Teeth of the gear on a pin.** It follows from the space between the dials: 14 teeth against 24 on a wheel (8 on the triangular layouts, 10 on Clock-21, 7 against 12 for QiYi). It sets how fast a pin spins.
2. **Which dial is the wheel** on the 4×4, 5×5 and 6×6 Uni-Wheel clocks. The slot isn't visible in the photos, so the model uses an outer dial at the top right. Another outer dial would give the same kind of puzzle with other move sequences. On the Hexagram-19 Uni-Wheel, photos show it at twelve o'clock.
3. **The inside**, which you only see through the gaps at the wheels.

## Notation

| | |
|---|---|
| `7^`, `7,12v`, `1-5^`, `ALL^` | pins out towards you (`^`, shown as ↑) or away (`v`, shown as ↓). Pins are numbered row by row |
| `W2:3+`, `W2:3-` | wheel 2, three hours clockwise or anticlockwise as you see it. With one wheel, just `W:3+` |
| `y2` | turn the clock over |
| `UR3+`, `ALL2-`, … | the competition moves, on the QiYi 3×3 clock |

Up, down, plus and minus always mean as seen from the side that faces you.

## Views

Front and Back, both straight on. Back turns the clock over like `y2`, so the names of pins and wheels fit the side you see, but it is no move: undo and redo pass it by.

## Scramble

The QiYi clock uses the competition sequence `UR DR DL UL U R D L ALL y2 U R D L ALL` with random hours. The others follow the same idea: each turn uses a train that is independent of all earlier ones, until none is left, and each gets a random number of hours. Every position then comes up equally often. That takes from about 18 moves on the QiYi Triangle to about 245 on the 8×8. The moves are listed in the scramble box and all played from solved.

## Tools

Start `npm run dev` first where a URL is needed.

| | |
|---|---|
| `tools/clocks/fit.py`, `photos.py` | the photos and the fit of the dials |
| `tools/clocks/thick.py <url> <id> <photo>` | thickness and pin length |
| `tools/clocks/specs.gen.ts`, then `layover.py <url>` | the table above, with pictures in `fit-out/clocks/layover/` |
| `tools/clocks/favicon.gen.ts` | the favicons |
| `tools/clocks/shot.mjs` | screenshots of the running site |

The photos are other people's work and are not in the repository.
