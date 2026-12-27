# Square-1s of other shapes: seven Kanyon prisms and the MF8 Super Square-1

Eight puzzles from TheCubicle that turn like a Square-1: outer layers turn about the upright axis, and a slice turns half the puzzle over. They run on the engine of
[`src/assorted`](../src/assorted) ([assorted.md](assorted.md)); their cuts and sizes are in [`families/polygons.ts`](../src/assorted/families/polygons.ts).

| Puzzle | `?puzzle=` | Top layer | Steps | Pieces | Changes shape |
|---|---|---|---|---|---|
| [MF8 Super Square-1](https://www.thecubicle.com/products/mf8-super-square-1) | `mf8-super-square-1` | 4 corners of 60°, 4 edges of 30°, a split column | 30° | 34 | yes |
| [Kanyon Triangle-1](https://www.thecubicle.com/products/kanyon-triangle-1) | `kanyon-triangle-1` | 3 corners, 3 edges, 60° each | 60° | 14 | no |
| [Kanyon Pentagon-1](https://www.thecubicle.com/products/kanyon-curvy-pentagon-1) | `kanyon-curvy-pentagon-1` | 5 corners, 5 edges, 36° each | 36° | 22 | no |
| [Kanyon Hexagon-0](https://www.thecubicle.com/products/kanyon-hexagon-0) | `kanyon-hexagon-0` | 6 corners of 60° | 60° | 14 | no |
| [Kanyon Hexagon-0 Tower](https://www.thecubicle.com/products/kanyon-hexagon-0-tower) | `kanyon-hexagon-0-tower` | 6 corners of 60°, five layers | 60° | 26 | no |
| [Kanyon Hexagon-1](https://www.thecubicle.com/products/kanyon-hexagon-1) | `kanyon-hexagon-1` | 6 corners of 40°, 6 edges of 20° | 20° | 26 | yes |
| [Kanyon Heptagon-1](https://www.thecubicle.com/products/kanyon-heptagon-1) | `kanyon-heptagon-1` | 7 corners, 7 edges, 360/14° each | 25.7° | 30 | no |
| [Kanyon Octagon-1](https://www.thecubicle.com/products/kanyon-octagon-1) | `kanyon-octagon-1` | 8 corners of 30°, 8 edges of 15° | 15° | 34 | yes |

"Changes shape" means for good. A layer that stands part of a side on always sticks out until it is turned back.

## Moves

`U` and `D` turn the top and the bottom clockwise by one step, `U3` by three, `U3'` back. The Super Square-1 and the Tower have `2U` and `2D` for the layers next to them. `S` turns half the puzzle over, by 180°.
The app offers `S` only where it is free:

- **Hexagon-0 and Tower:** always.
- **Super Square-1, Hexagon-1, Octagon-1:** where no corner lies across the slit, in every layer: at two of every three places of a layer, starting from solved.
- **Triangle-1, Pentagon-1, Heptagon-1:** while the top and the bottom both show the slit an edge, or both a corner. A slit through the axis of a polygon with an odd number of sides leaves by an edge
  on one side and by a corner on the other. The real cuts are straight as far out as the middle layer reaches and bend farther out. Every cut of the model is one surface turned round the slice's axis, so
  that halves can slide past each other. A test measures the halves of the built meshes: with like pieces above and below they clear each other, with one of each the bends are 0.06 or more in the way.

The Super Square-1's column does not turn with the layers; one half of it goes over with the slice.

## Scrambles

A scramble is 12 to 16 slices, each after random turns of the layers that leave the slice free. All turns are listed and played from solved; undo takes them back. Measured on 40 scrambles each:

| Puzzle | Turns | Pieces at home | Neighbours still together |
|---|---|---|---|
| MF8 Super Square-1 | 68 | 0.10 | 0.07 |
| Triangle-1 | 33 | 0.19 | 0.09 |
| Pentagon-1 | 40 | 0.16 | 0.10 |
| Hexagon-0 | 38 | 0.22 | 0.08 |
| Hexagon-0 Tower | 69 | 0.15 | 0.09 |
| Hexagon-1 | 39 | 0.11 | 0.07 |
| Heptagon-1 | 46 | 0.09 | 0.09 |
| Octagon-1 | 46 | 0.08 | 0.08 |

One half of the middle layer never moves and counts as at home (a slice turns the other), which is 1 piece of 14 on the Triangle-1 and the Hexagon-0. "Neighbours" is the mean over all kinds of neighbours.

## Fit and layover

`tools/polygons/fit.py` fitted a camera and the proportions to corners marked by hand on eight shop photos (one a puzzle), `top.py` the openings on top. The three layers are equally high; half the height
is 0.985 ± 0.02 of the distance from the axis to a side, 1.23 on the Triangle-1, 1.66 on the Tower. The bends of the odd ones were read off the front faces.

Then `lay.py` laid the app's **final meshes** over the photos. The camera is fitted to marked corners of the solid only, never to the cuts. "Moved" is the same model with every cut 0.05 off. Dice, 1 being a
perfect match, compares stickers on the Super Square-1. The Kanyon puzzles have no stickers and whole faces cannot tell the two models apart, so there every piece's part of a face is compared with the same part
of the photo, which is divided along its own grooves. Lines: the share of lines that have one in the other picture within 2 pixels. Sheets: `fit-out/<puzzle>/layover.png` (not in git).

| Puzzle | Outline | Dice | Moved | Lines | Lines, moved |
|---|---|---|---|---|---|
| MF8 Super Square-1 | 0.968, 0.963 | 0.884, 0.860 | 0.806, 0.754 | 0.906, 0.850 | 0.790, 0.706 |
| Kanyon Triangle-1 | 0.980, 0.921 | 0.924, 0.914 | 0.885, 0.880 | 0.433, 0.638 | 0.091, 0.375 |
| Kanyon Pentagon-1 | 0.984 | 0.866 | 0.821 | 0.446 | 0.369 |
| Kanyon Hexagon-0 | 0.969, 0.965 | 0.909, 0.889 | 0.876, 0.862 | 0.379, 0.480 | 0.268, 0.377 |
| Kanyon Hexagon-0 Tower | 0.977, – | 0.913, 0.880 | 0.853, 0.840 | 0.489, 0.743 | 0.325, 0.455 |
| Kanyon Hexagon-1 | 0.979, 0.958 | 0.882, 0.879 | 0.831, 0.843 | 0.352, 0.299 | 0.179, 0.167 |
| Kanyon Heptagon-1 | 0.984, 0.980 | 0.862, 0.854 | 0.798, 0.796 | 0.315, 0.557 | 0.269, 0.426 |
| Kanyon Octagon-1 | 0.987, 0.953 | 0.860, 0.846 | 0.788, 0.791 | 0.365, 0.629 | 0.349, 0.453 |

- The second photo of the Super Square-1 shows it after `2D3' S`, and the model was turned the same way.
- **Two fall short of 0.85 on two photos:** the Pentagon-1 has only one photo, and the Octagon-1's second one gives 0.846.
- The per-piece score is new here and mild: the search for grooves starts from the model's own pieces, so even the moved model scores 0.79 to 0.88. What counts is that the right one is better on every photo.
- The line scores of the stickerless ones are low because the grain of the printed plastic also counts as lines.
- The Tower's second photo has a background the outline could not be found on.

## What is a guess

- **The slice of the odd ones with a corner over the slit in both layers.** Photos show only the solved puzzle. It follows from the shape of the cuts.
- **The Tower's second and fourth layers turn by themselves.** The shop page does not say so.
- **Colours no photo shows:** some of the sides at the back, continued in the order of the rainbow; the bottom of those only photographed from above is white, like that of the others.
- **The inside:** a plain black shaft in the holes instead of the mechanism.
- **The split of the Super Square-1's column** in the solved state. It has no place of its own; the model uses the one from which `2D3' S` gives the shop's second photo.

## Sources

The shop pages linked above and their photos. No video or other description of the Kanyon puzzles was used.

## Not done

There is no solver ladder, so the "Solver rungs" link is hidden on these pages.
