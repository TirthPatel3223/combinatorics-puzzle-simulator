# Calvin's houses

Five puzzles by Calvin's Puzzle that put pieces of two bodies on one mechanism. They run on the engine of
[docs/gridmods.md](gridmods.md); the code is in `src/gridmods/calvin.ts`.

| Puzzle | id | Mechanism | Pieces | Photos from |
| --- | --- | --- | --- | --- |
| Inverted Glassy House Cube V3 (Slim Tower) | `calvins-4x4-inverted-glassy-house-cube-v3` | 4×4 | 56 | [TheCubicle](https://www.thecubicle.com/products/calvins-4x4-inverted-glassy-house-cube-v3), 1 |
| Inverted Glassy House Cube V4 (Green House) | `calvins-4x4-inverted-glassy-house-cube-v4` | 4×4 | 56 | [TheCubicle](https://www.thecubicle.com/products/calvins-4x4-inverted-glassy-house-cube-v4), 1 |
| Noah Ark 4×4 | `calvins-noah-ark-4x4` | 4×4 | 56 | [Puzzle Master](https://www.puzzlemaster.ca/browse/cubepuzzle/otherrubiks/15853-4x4x4-noah-ark-cube-icy-speices-cabin-blue-ark-body), 1 |
| Sydney Opera House 3×3 V1 | `calvins-sydney-opera-house-3x3-v1` | 3×3 | 26 | [Twisty Puzzles museum](https://twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=12281), 4 |
| Sydney Opera House 3×3 V2 | `calvins-sydney-opera-house-3x3-v2` | 3×3 | 26 | the same, 4 |

The chunk asked to drop V4 if only its colours differ from a house in the app. They do not: it shares its mechanism and its
two cubes with V3, but other cells are see-through, and neither matches the Glassy House Cube I or the Inverted Glassy
House Cube I. So all five are built.

## The glassy houses

A see-through 4×4 sits square on the mechanism, a black 4×4 Fisher cube at 45° to it, and each cell of the 4×4 takes its
piece from one of the two. The house stands on an edge of the mechanism: the two roof slopes are the mechanism's right and
top sides (R and U), the walls are the Fisher cube's.

- **V3:** see-through where the cell is in the upper three layers of both slopes (28 pieces), black elsewhere (28). The
  roof ends flush with the walls.
- **V4:** see-through only in the outermost layer under each slope (28 pieces). The roof overhangs.

## Noah Ark

The cabin is a 3×3×3 corner block of the 4×4 (the left, upper, front cells; 19 pieces with an outside), from a see-through
cube. The other 37 pieces come from a Megamorphix (the app's formula) resting on an edge, the keel. The two keel
diagonals and the four places the block can take were each laid over the outline in the photo: only this one fits
(overlap 0.96, the others 0.85 and less).

## Sydney Opera House

The museum describes it as a piece swap between a 3×3 and MoYu's Crazy Windmill (the Bevelling Axis Cube): V1 takes one
layer from the Windmill, V2 two. So the upper layers are pieces of a cube turned 30° about a corner-to-corner line against
an ordinary 3×3 mechanism, the same size as the plain cube, with cuts at ±1/3.

- **The Windmill's turn** was fitted to the museum's photo of the Windmill itself
  ([pkey 2022](https://twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=2022)): 29.8° about a body diagonal, cuts at 0.342. With
  30° and 1/3 every cut line lies on the photo's grooves.
- **Which way round it sits** was fitted on three marked photos of Calvin's, and checked on a fourth marked afterwards
  (typical error 2.5 px of 350, the next best diagonal 12 times worse). V1's roof comes out as exactly the third Windmill
  layer that V2 leaves over, turned over, and the colours on all eight photos agree with that.
- In all the photos used, the lower layers are turned about 20° under the roof. The fits and the layovers turn them the
  same way; the solved model has them straight.

The plain cube's scheme and the Windmill's are both the usual one, half a turn apart: green over blue, orange over red.

## Moves and scrambles

Nothing here is bandaged, jumbles or has stops: every layer always turns, and a turn may change the shape. Turns are the
usual ones of a 4×4 (R, 2R, L, 2L, U, ...) and a 3×3 (R, L, U, D, F, B, M, E, S). A scramble is 60 random turns for the
4×4s and 40 for the 3×3s, listed and played one by one. `tests/gridmods/calvin.test.ts` checks over 12 seeds that every
piece moves and every layer is used.

## Sizes

Half the mechanism's cube is 1.

| Puzzle | Numbers | How they were found |
| --- | --- | --- |
| Glassy V3 and V4 | cuts 0 and ±0.517; walls and floor 0.975, gables 1.075; sticker border 0.03 | A camera and these sizes fitted to marked points of one photo each |
| Noah Ark | cuts 0 and ±0.5; the app's Megamorphix hull at 0.904 | Scale from the hull's outline in the photo (overlap 0.96) |
| Sydney V1 and V2 | cuts ±1/3; turned cube of half size 1, turned 30° | The Crazy Windmill's own photo, then Calvin's |

The Noah Ark hull is the first stickered body with a `puffed` dome. `chartOf` in `src/gridmods/surface.ts` got a chart for it:
the dome seen square to the side a sticker lies on.

## Checked against photos

Each model's final meshes were laid over the photos with a perspective camera (`tools/gridmods/calvin_layover.py`, which
runs `layover.py` one fit at a time). Dice compares what is sticker in the photo with what is sticker in the model, face by
face. The wrong model has every cut moved 0.08.

| Puzzle | Photo | Dice | Wrong model |
| --- | --- | --- | --- |
| Glassy V3 | TheCubicle | 0.881 | 0.848 |
| Glassy V4 | TheCubicle | 0.877 | 0.851 |
| Sydney V1 | museum, green over blue | 0.965 | 0.935 |
| Sydney V1 | museum, orange over red | 0.915 | 0.861 |
| Sydney V2 | museum, blue over green | 0.953 | 0.915 |
| Sydney V2 | museum, red over orange | 0.944 | 0.890 |
| Noah Ark | Puzzle Master | **0.796, under the 0.85 bar** | 0.749 |

The glassy houses' margin over the wrong model is small: a see-through piece has its colour all over, so a moved groove
loses little. Noah Ark stays between 0.78 and 0.82 whatever size, cut, border or dome was tried. Its see-through pieces
and pale plastic are hard to tell from stickers by colour, and in the overlay the hull's grooves sit a little off the
photo's while the cabin's fit.

## Guesses and limits

- **Noah Ark** has one photo. The far side of the hull, every colour out of sight, and the hull's depth are guesses.
- **Glassy houses:** one photo each. The colours of the back, left and bottom are guesses, as is the back gable being like
  the front one.
- **Sydney:** the colours of the sides no photo shows follow the usual scheme.
- V3, V4 and Noah Ark show the see-through plastic as a tint; the moulding inside the real pieces is not modelled.
