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

@@REST@@
