# Tony Fisher's overlapping family (Ball-in-Cube, V-Dome, V-Robot, Trophy Infinity)

Four puzzles by Tony Fisher, made by Calvin's Puzzle. All are a 5×5×5 inside and mix three sets of parts, so they share one description
with the [Overlapping Cube](siamese.md) and run on the engine of the bandaged cubes, `src/bandaged/` ([bandaged.md](bandaged.md)).

| Part | File |
| --- | --- |
| The four puzzles | `src/bandaged/specs/overlapping.ts` |
| Frame edges and layers, shared with the Overlapping Cube | `src/bandaged/specs/joinedShapes.ts` (`hollowEdge`, `overlapGrips`) |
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
| [Ball-in-Cube](https://www.thecubicle.com/products/tony-ball-in-cube) | `tony-ball-in-cube` | all corners and edges | – | all centres | 86 |
| [V-Dome Cube](https://www.thecubicle.com/products/tony-v-dome-cube) | `tony-v-dome-cube` | bottom layer | bottom centres | the other four layers | 94 |
| [V-Robot Cube](https://www.thecubicle.com/products/tony-v-robot-cube) | `tony-v-robot-cube` | all but the top layer | centres below the top layer | top layer | 90 |
| [Trophy Infinity Cube](https://www.thecubicle.com/products/tony-trophy-infinity-cube) | `tony-trophy-infinity-cube` | all but the top layer | bottom centres | top layer and side centres | 90 |

The Ball-in-Cube has as many pieces as the Overlapping Cube and makes the same turns; its centres are parts of a ball. The other three
have numbers of pieces and changes of shape that no other puzzle here has.

## Turns

- Faces, second layers and middle layers turn by quarters, each by itself: `R`, `2R`, `M`. **Nothing ever blocks.** A frame edge reaches over half the middle
  layer, but its back is hollow there. The corners of the flat centres pass at √5 from the axis, the ball further in.
- Photos of turned puzzles show it: the V-Dome with a ring of frame parts at the top and ball parts below it, the V-Robot and the
  Trophy Infinity with a middle layer turned through the frame, the Ball-in-Cube with the chequer pattern `M2 E2 S2`.
- The Ball-in-Cube keeps its shape. The others change it with every side turn.
- **The V-Robot's eyes:** it is sold with the middle layer turned. One shop's photo shows it plain. The model counts the eyes as solved, a quarter turn on as
  on TheCubicle's; `E'` gives plain sides.

## Sources

Shop texts and photos, read on 2026-12-29: [TheCubicle](https://www.thecubicle.com/products/tony-v-robot-cube),
[Los Mundos de Rubik](https://www.losmundosderubik.es/en/modificaciones-5x5/1503-calvin-tony-v-dome-cube.html) and
[CubeIn](https://cubein.cn/products/tony-v-robot-cube-stickerless). TheCubicle's texts name the parts: "a mix of two puzzles: a 5x5 ball and a 4x4" (Trophy Infinity).

## Size of the ball

The only free number: the cuts are those of the Overlapping Cube. Seven radii were tried on all ten photos, each with its own best camera. Mean Dice:

| Radius | 1.9 | 1.95 | 2 | 2.05 | 2.1 | 2.15 | 2.2 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Dice | 0.927 | 0.938 | 0.947 | **0.950** | 0.945 | 0.936 | 0.927 |

The best radius of single photos lies between 2.01 and 2.11, so 2.05 is good to about 0.05: the ball bulges a little past the faces of the cube, which lie at 2.

## Layover on the photos

`tools/bandaged/layover_overlapping.py score` fits a camera to each photo; the sheets go to `fit-out/bandaged/overlapping/`.

| Puzzle | Photo | Turned by | Dice | Ball of 1.8 | Outline | Lines, cuts pushed in 5 %, 2.5 % / as built / out 2.5 %, 5 % |
| --- | --- | --- | --- | --- | --- | --- |
| tony-ball-in-cube | Los Mundos de Rubik | solved | **0.972** | 0.963 | 0.992 | 2.2 / 5.1 / **10.3** / 6.1 / 2.3 |
| tony-ball-in-cube | TheCubicle | `M2 E2 S2` | **0.936** | 0.867 | 0.989 | 5.1 / 5.2 / **6.0** / 4.3 / 3.4 |
| tony-v-dome-cube | Los Mundos de Rubik | solved | **0.950** | 0.894 | 0.992 | 3.7 / 7.9 / **10.6** / 6.5 / 2.6 |
| tony-v-dome-cube | TheCubicle | `D2` | **0.931** | 0.863 | 0.990 | 7.4 / 8.1 / **9.3** / 8.8 / 6.7 |
| tony-v-robot-cube | TheCubicle | `U` | **0.948** | 0.889 | 0.994 | 3.9 / 5.3 / **5.2** / 5.4 / 3.1 |
| tony-v-robot-cube | Los Mundos de Rubik | `U2 E2` | **0.944** | 0.871 | 0.990 | 3.8 / 5.7 / **6.0** / 5.4 / 3.3 |
| tony-v-robot-cube | Los Mundos de Rubik | `E'` | **0.965** | 0.931 | 0.989 | 3.4 / 5.2 / **6.9** / 6.4 / 3.1 |
| tony-v-robot-cube | CubeIn | `E`, other colours | **0.957** | 0.925 | 0.990 | 8.4 / 10.7 / **14.2** / 11.5 / 6.2 |
| tony-trophy-infinity-cube | TheCubicle | solved | **0.949** | 0.927 | 0.988 | 4.1 / 5.9 / **6.9** / 6.2 / 4.5 |
| tony-trophy-infinity-cube | Los Mundos de Rubik | solved | **0.944** | 0.899 | 0.991 | 3.5 / 5.7 / **9.4** / 7.0 / 5.8 |

- **Dice** compares the areas of each colour. Every side is one large area, so it judges the shape and not the cuts. Its wrong model has a smaller ball. That
  matters least on the first photo, taken face-on, where hardly any of the ball's outline shows.
- **Lines** judges the cuts: how much darker the photo is along the borders of the model's parts than beside them, in grey levels, with the camera of the Dice fit.
  The cuts as built are the best on nine photos. On the V-Robot of TheCubicle it cannot tell them from cuts moved by 2.5 %.
- Six of the ten photos show turned puzzles (the turns from the model's solved state are in the table), and the V-Robot is seen with its middle layer in all four places.

## Scrambles

Random turns of all 15 layers, 40 of them. Over 60 scrambles 94 to 95 % of the parts end up somewhere else, the same as after walks of 3000 turns (94 %), and
no part stays home in more than 85 % of them. The tests play the scrambles, check that every layer comes into play and that no layer is ever blocked, and
compare the finished meshes of moving and resting parts at every height, solved and scrambled.

## Guesses and limits

- **What lies behind the frame** cannot be seen on photos: the hollow of its edges is the Overlapping Cube's, as wide as the flat centres need.
- **That every layer turns at any time** follows from turned photos and the geometry. No shop says it, and I have not watched a video of it.
- **The V-Robot's eyes** differ from shop to shop: a quarter turn one way (TheCubicle), the other way (Los Mundos de Rubik) or a half turn (CubeIn).
- **Trophy Infinity** is modelled as the stickerless one. The limited edition with a yellow body and CubeIn's green one with stickers have the same parts.
- The makers' logos and the signature are left out.
