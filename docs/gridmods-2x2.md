# Eleven 2×2 mods from TheCubicle

2×2s in another body: a mirror cube, five ghosts, a heart, and the axis, Fisher, dual Fisher and windmill cubes. They run on the engine of the
[N×N mods](gridmods.md), `src/gridmods`; their numbers are in `twos.ts`.

| Puzzle | `?puzzle=` | Stickers | Lines up by |
|---|---|---|---|
| [QiYi 2×2 Mirror Cube](https://www.thecubicle.com/products/qiyi-2x2-mirror-cube) | `qiyi-2x2-mirror-cube` | 24 | – |
| [LimCube 2×2 Ghost Cube V1](https://www.thecubicle.com/products/fangshi-limcube-2x2-ghost-cube-v1) | `fangshi-limcube-2x2-ghost-cube-v1` | 26 | `d'`, 45° |
| [LimCube 2×2 Ghost Cube V2](https://www.thecubicle.com/products/fangshi-limcube-2x2-ghost-cube-v2) | `fangshi-limcube-2x2-ghost-cube-v2` | 24 | – |
| [LimCube 2×2 Ghost Cube](https://www.thecubicle.com/products/limcube-2x2-ghost-cube) | `limcube-2x2-ghost-cube` | 25 | `d`, 22.5° |
| [Lee Ghost Fisher 2×2](https://www.thecubicle.com/products/lee-ghost-fisher-2x2) | `lee-ghost-fisher-2x2` | 20 | `d`, 40.4° |
| [Lee Ghost Windmill 2×2](https://www.thecubicle.com/products/lee-ghost-windmill-2x2) | `lee-ghost-windmill-2x2` | 24 | `b'`, 38.3° |
| [Calvin's Ghost Heart 2×2](https://www.thecubicle.com/products/calvins-ghost-heart-2x2) | `calvins-ghost-heart-2x2` | painted | `b`, 30° |
| [Lee 2×2 Axis Cube](https://www.thecubicle.com/products/lee-2x2-axis-cube-1) | `lee-2x2-axis-cube-1` | 24 | – |
| [Lee 2×2 Fisher Cube](https://www.thecubicle.com/products/lee-2x2-fisher-cube-1) | `lee-2x2-fisher-cube-1` | 16 | – |
| [Lee Dual Fisher 2×2](https://www.thecubicle.com/products/lee-dual-fisher-2x2) | `lee-dual-fisher-2x2` | 24 | – |
| [Lee 2×2 Windmill Cube](https://www.thecubicle.com/products/lee-2x2-windmill-cube) | `lee-2x2-windmill-cube` | 24 | – |

All have eight pieces. The capital letters are quarter turns of a half; the small letter turns a half by the odd angle at which the solved shape hides it.

## Geometry

Half the cube is 1. Three flat cuts, square to each other, meet in one point. In a ghost the two halves beside the *main* cut stand turned about its normal, so the
other two cuts are broken there and only the main one can turn.

| Puzzle | Main cut (normal) | Halves turned by | Centre | How measured |
|---|---|---|---|---|
| QiYi Mirror | – | – | 0.17 off in all three directions | 3 photos; the best fits of each direction lie between 0.15 and 0.19 |
| LimCube Ghosts | (0.639, 0.639, 0.429), 64.6° from an edge | V1 ∓22.5°, V2 0°, newer 0° and 22.5° | (−0.147, 0.149, 0) | marked grooves in ten photos, then the final meshes on four |
| Lee Ghost Fisher | (1, −1, 0)/√2 | ±24.8° | middle | one photo |
| Lee Ghost Windmill | leaned by 16.7° about two edges | 21.3° and −17° | middle | one photo |
| Ghost Heart | front to back, half way | front 15°, back a guess | 0.02 above the middle | outline, thickness and camera fitted together on one photo |
| Axis | turned 60° about a long diagonal | – | middle | exact; agrees with 3 photos |
| Fisher | upright cuts through the edges | – | middle | exact |
| Dual Fisher | (1, −1, 0)/√2, (1, 1, ±√2)/2 | – | middle | exact; agrees with the photo |
| Windmill | leaned by 19.6° about the front | – | middle | one photo |

- **The three LimCubes are one mechanism.** Fitted by itself, each gives the same lean and centre to within 0.02 and about 1°. Only the angles of the halves differ.
- **The heart is not convex**, which the engine's bodies had to be. It has a new surface, `outline` (`surface.ts`): the distance from the axis at 17 angles, with a smooth
  curve through them. The model cuts such a body into 144 convex slices; the mesh is made from the true curve.

## Scrambles

First the turn that lines the halves up, if there is one, then 20 random quarter and half turns, listed and played one by one. After the line-up turn all six
halves always turn (tested), so none of them needs an algorithm to get out of a block. No axis comes twice in a row: with two layers, turning the other half is the same turn with
the puzzle held differently. Undoing the list solves the puzzle.

Measured over 600 scrambles, 4.6% of neighbouring pieces are still joined as they were. In a perfectly mixed 2×2 it is 1 in 21, 4.8%. Scrambles four times as long give no less.
In the five ghosts it is 1.6 to 3.1%, because neighbours across the main cut also stand at an odd angle to each other.

## Layover

The app's meshes over the photos; only the camera is fitted. "Moved" is the same model with every cut 0.08 off. Pictures: `fit-out/gridmods/layover/<id>/`.

| Puzzle | Dice, photo by photo | Moved |
|---|---|---|
| QiYi 2×2 Mirror Cube | 0.906, 0.909, 0.947 | 0.871, 0.905, 0.884 |
| LimCube 2×2 Ghost Cube | 0.958, 0.946, 0.955, 0.950, 0.945, 0.946 | 0.871, 0.903, 0.882, 0.912, 0.866, 0.870 |
| Lee Ghost Fisher 2×2 | 0.913 | 0.873 |
| Lee Ghost Windmill 2×2 | 0.930 | 0.857 |
| Lee 2×2 Axis Cube | 0.931, 0.932, 0.928 | 0.867, 0.875, 0.864 |
| Lee 2×2 Fisher Cube | 0.899 | 0.870 |
| Lee Dual Fisher 2×2 | 0.924 | 0.885 |
| Lee 2×2 Windmill Cube | 0.954 | 0.904 |

V1, V2 and the heart show no stickers in the photos. For such bodies the Dice of `layover.py` counts every pixel under the model as a hit, so it cannot see a model that is too
large. `silhouette.py` compares the outline by itself, and says how far (in % of the picture) the photo's dark lines are from the model's grooves:

| Puzzle | Outline Dice | Grooves | Grooves, moved |
|---|---|---|---|
| LimCube Ghost V1 | 0.994, 0.994 | 0.75, 0.50 | 3.00, 0.90 |
| LimCube Ghost V2 | 0.992, 0.992 | 2.42, 0.35 | 3.27, 1.05 |
| Ghost Heart | 0.995 | 0.35 | 3.84 |

The first photo of V1 and of V2 shows a white cube on a white ground: the outline there is drawn through corners marked by hand, and shadows and the shop's watermark count as lines too.

## What is a guess

- **The back of the heart.** The photo shows the front, and a strip of the back half's rim on which no cut comes out. That leaves −3° to 16° for its cuts; the model has 15°, the mirror image of the front.
- **Only one photo** of the solved puzzle exists for the Ghost Fisher, Ghost Windmill, Heart, Fisher, Dual Fisher and Windmill. Their other sides follow from the mechanism; the hidden colours follow from pairs seen on other cubes of
  the same maker (white opposite yellow, red opposite orange, blue opposite green).
- **V1 and V2** are sold in bare plastic with sheets of silver, red and gold foil. The model wears the silver; its borders are those of the newer cube.
- **The mirror cube's three shifts** are set equal; the photos do not tell them apart. Three of its pieces then share one shape, and three others another.
- The makers' logos are left out, and so are the steps that show where a real cube's halves do not line up exactly.

## Not done

No solver ladder (`?rungs=1`).

## Tools

In `tools/gridmods`; the photos are in `dev-assets/two11` and not in the repository.

| File | What it does |
|---|---|
| `two.py`, `two_joint.py`, `two_family.py` | fit cuts and cameras to grooves marked by hand: one view, several views, all three LimCubes at once |
| `heart.py` | the heart's outline, thickness, front cuts and camera |
| `two_seed.py` | first cameras for the layover |
| `silhouette.py` | outline and grooves of a one-colour body, each by itself |
| `export.gen.ts` with `"two"`, `tune.py` | fits numbers with the final meshes |
