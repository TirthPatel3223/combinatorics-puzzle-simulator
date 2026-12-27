# Crossing circles and a ring of balls

Three puzzles from TheCubicle whose turns go round points beside the middle, which the other engines cannot do. They run on [`src/rounds`](../src/rounds): every piece has a pose
(a rotation and a place), and a turn is a rotation about any point.

| Puzzle | `?puzzle=` | What it is | Pieces |
|---|---|---|---|
| [Kanyon 2-Circle Puzzle](https://www.thecubicle.com/products/kanyon-2-circle-puzzle) | `kanyon-2-circle-puzzle` | Two flat circles that share a lens of three pieces · 60° turns | 23 |
| [Kanyon Wavy 2-Circle Puzzle](https://www.thecubicle.com/products/kanyon-wavy-2-circle-puzzle) | `kanyon-wavy-2-circle-puzzle` | The same with a wavy top: solved by colour and shape | 23 |
| [VeryPuzzle Seven Star UFO](https://www.thecubicle.com/products/verypuzzle-seven-star-ufo) | `verypuzzle-seven-star-ufo` | Seven 2×2 balls in a disc that swaps their halves | 56 |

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

## Scrambles

Real turns from solved, listed in the Scramble card and undone by undo: 36 turns of the two circles in turn, or nine rounds of six turned half-balls and a turn of the disc.
`tests/rounds/rounds.test.ts` checks that at most 35% of the pieces are still at home.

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

## What is a guess

- **2-Circle:** its thickness. The photos show red on the left once and blue once; one of them is turned end for end.
- **UFO colours:** the photos show pink on top and green, blue, orange, red and yellow at the sides, but not how they go round. Yellow opposite pink, green opposite blue and orange opposite red are guesses.
- **UFO outline:** the disc's height between dome and rim. The balls set how high it must be at least.
- **UFO engraving:** the small signs, the dotted lines and the maker's name on the shell are left out.

## Sources

Product pages of TheCubicle (links above), [Gabriel Fernandes' puzzle collection](https://mypuzzlecollection.blogspot.com/2021/) and [a UFO unboxing video](https://www.youtube.com/watch?v=DBPoUmuXnfQ).

## Not done

There is no solver ladder for these puzzles, so the "Solver rungs" link is hidden on their pages.

## Tools

Run with `npx vitest run --config tools/rounds/vitest.config.ts <file>`: `tools/rounds/layover.gen.ts`, then `python tools/rounds/lay.py`; `tools/rounds/favicon.gen.ts`.
