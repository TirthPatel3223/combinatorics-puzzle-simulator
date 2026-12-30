# Tony Fisher's overlapping family (V-Dome, V-Robot, Trophy Infinity)

Three puzzles by Tony Fisher, made by Calvin's Puzzle. All are a 5×5×5 inside and mix three sets of parts, so they share one description
with the [Overlapping Cube](siamese.md) and run on the engine of the bandaged cubes, `src/bandaged/` ([bandaged.md](bandaged.md)).

| Part | File |
| --- | --- |
| The three puzzles | `src/bandaged/specs/overlapping.ts` |
| Frame edges and layers, shared with the Overlapping Cube | `src/bandaged/specs/joinedShapes.ts` (`longEdge`, `overlapGrips`) |
| The solid of a long edge, with its notch | `src/bandaged/notch.ts` |
| A cubie of a ball | `src/bandaged/ball.ts` |
| Poses of the photos, layovers | `tools/bandaged/overlapping.ts`, `layover_overlapping.py` |
| Tests | `tests/bandaged/overlapping.test.ts` |

## What is what

The cube's faces lie at 2 from the middle, its cuts at ±1/3 and ±1, as on the Overlapping Cube.

- **Frame:** corners and edges as long as those of a 4×4×4. Two edges fill the side between two corners, so there is no middle edge.
- **Flat:** the centres of a 5×5×5.
- **Ball:** the parts of a 5×5×5 ball, middle edges included.

| Puzzle | Tab id | Frame | Flat | Ball | Pieces |
| --- | --- | --- | --- | --- | --- |
| [V-Dome Cube](https://www.thecubicle.com/products/tony-v-dome-cube) | `tony-v-dome-cube` | bottom layer | bottom centres | the other four layers | 94 |
| [V-Robot Cube](https://www.thecubicle.com/products/tony-v-robot-cube) | `tony-v-robot-cube` | all but the top layer | centres below the top layer | top layer | 90 |
| [Trophy Infinity Cube](https://www.thecubicle.com/products/tony-trophy-infinity-cube) | `tony-trophy-infinity-cube` | all but the top layer | bottom centres | top layer and side centres | 90 |

All three have numbers of pieces and changes of shape that no other puzzle here has. The family's fourth, the Ball-in-Cube, was built and
taken out again on 2026-12-29: it has the pieces and turns of the Overlapping Cube.

## The long edges

Rebuilt on 2026-12-29, because gaps and thin bars showed between the centres and the frame. Before, an edge was made of a back and a front with
a lens-shaped hole between them, and rounding the sharp tips of the front pulled it 0.17 away from the centres.

- **A solid bar.** Over the second layer an edge fills its whole square section and lies against the centres with the same gap as any two parts.
- **A notch over the middle layer,** a third of a cubie row long, cut round so that the centres can turn in it. A lip covers it from outside. The lip
  ends 0.02 from the centres (0.012 between other parts), which leaves the hairline slit beside each middle centre that the photos show.
- **Seen on:** the Trophy Infinity and V-Dome photos of Los Mundos de Rubik, where the ball leaves the notches open to view, and
  [a video of the Overlapping Cube](https://www.youtube.com/watch?v=78Haq8BHWYE) (from 4:40), which shows the centres flush with the edges, solved and in mid-turn.
- **Tests** compare the distance of edge and lip from the centres, check that every edge closes up, and that nothing collides.

## Turns

- Faces, second layers and middle layers turn by quarters, each by itself: `R`, `2R`, `M`. **Nothing ever blocks.** A frame edge reaches over half the middle
  layer, but it is notched there. The rounded corners of the flat centres pass 2.217 from the axis, the notch begins at 2.223, the ball stays further in.
- Photos of turned puzzles show it: the V-Dome with a ring of frame parts at the top and ball parts below it, the V-Robot and the
  Trophy Infinity with a middle layer turned through the frame. Every side turn changes the shape.
- **The V-Robot's eyes:** it is sold with the middle layer turned. One shop's photo shows it plain. The model counts the eyes as solved, a quarter turn on as
  on TheCubicle's; `E'` gives plain sides.

## Sources

Shop texts and photos, read on 2026-12-29: [TheCubicle](https://www.thecubicle.com/products/tony-v-robot-cube),
[Los Mundos de Rubik](https://www.losmundosderubik.es/en/modificaciones-5x5/1503-calvin-tony-v-dome-cube.html) and
[CubeIn](https://cubein.cn/products/tony-v-robot-cube-stickerless). TheCubicle's texts name the parts: "a mix of two puzzles: a 5x5 ball and a 4x4" (Trophy Infinity).

## Size of the ball

The only free number: the cuts are those of the Overlapping Cube. Seven radii were tried on ten photos, two of them of the Ball-in-Cube, each with its own best camera. Mean Dice:

| Radius | 1.9 | 1.95 | 2 | 2.05 | 2.1 | 2.15 | 2.2 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Dice | 0.927 | 0.938 | 0.947 | **0.950** | 0.945 | 0.936 | 0.927 |

The best radius of single photos lies between 2.01 and 2.11, so 2.05 is good to about 0.05: the ball bulges a little past the faces of the cube, which lie at 2.

## Layover on the photos

`tools/bandaged/layover_overlapping.py score` fits a camera to each photo; the sheets go to `fit-out/bandaged/overlapping/`.

| Puzzle | Photo | Turned by | Dice | Ball of 1.8 | Outline | Lines, cuts pushed in 5 %, 2.5 % / as built / out 2.5 %, 5 % |
| --- | --- | --- | --- | --- | --- | --- |
| tony-v-dome-cube | Los Mundos de Rubik | solved | **0.955** | 0.900 | 0.992 | 3.3 / 7.8 / **10.9** / 6.7 / 2.6 |
| tony-v-dome-cube | TheCubicle | `D2` | **0.934** | 0.872 | 0.991 | 6.9 / 8.6 / **11.1** / 9.7 / 7.3 |
| tony-v-robot-cube | TheCubicle | `U` | **0.956** | 0.901 | 0.994 | 3.2 / 5.0 / **6.1** / 5.9 / 3.3 |
| tony-v-robot-cube | Los Mundos de Rubik | `U2 E2` | **0.957** | 0.880 | 0.992 | 1.9 / 5.7 / **9.7** / 6.1 / 3.0 |
| tony-v-robot-cube | Los Mundos de Rubik | `E'` | **0.970** | 0.938 | 0.990 | 2.8 / 4.7 / **8.7** / 6.9 / 3.3 |
| tony-v-robot-cube | CubeIn | `E`, other colours | **0.965** | 0.932 | 0.994 | 7.4 / 10.0 / **13.5** / 12.7 / 7.5 |
| tony-trophy-infinity-cube | TheCubicle | solved | **0.959** | 0.937 | 0.990 | 4.0 / 6.8 / **8.5** / 7.0 / 4.9 |
| tony-trophy-infinity-cube | Los Mundos de Rubik | solved | **0.951** | 0.912 | 0.991 | 3.1 / 6.0 / **10.8** / 7.6 / 6.0 |
| tony-overlapping-cube | Los Mundos de Rubik | solved | **0.987** | no ball | 0.995 | 1.2 / 4.4 / **15.0** / 8.5 / 0.9 |

- **Dice** compares the areas of each colour. Every side is one large area, so it judges the shape and not the cuts. Its wrong model has a smaller ball.
- **Lines** judges the cuts: how much darker the photo is along the borders of the model's parts than beside them, in grey levels, with the camera of the Dice fit.
  The cuts as built are the best on all nine photos; on the V-Robot of TheCubicle only just.
- With the edges rebuilt, Dice rose on all eight photos of the three (by 0.003 to 0.013). The radius of the ball was not fitted again.
- Five of these eight photos show turned puzzles (the turns from the model's solved state are in the table), and the V-Robot is seen with its middle layer in all four places.

## Scrambles

Random turns of all 15 layers, 40 of them. Over 60 scrambles 94 to 95 % of the parts end up somewhere else, the same as after walks of 3000 turns (94 %), and
no part stays home in more than 85 % of them. The tests play the scrambles, check that every layer comes into play and that no layer is ever blocked, and
compare the finished meshes of moving and resting parts at every height, solved and scrambled.

## Guesses and limits

- **The far side of the notch** is hard to see on photos: that it is round, and just as deep as the flat centres need, is worked out.
- **That every layer turns at any time** follows from turned photos and the geometry. No shop says it, and I have not watched a video of it.
- **The V-Robot's eyes** differ from shop to shop: a quarter turn one way (TheCubicle), the other way (Los Mundos de Rubik) or a half turn (CubeIn).
- **Trophy Infinity** is modelled as the stickerless one. The limited edition with a yellow body and CubeIn's green one with stickers have the same parts.
- The makers' logos and the signature are left out.
