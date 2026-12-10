# MF8 Duo Axis Cube

A shape mod designed by AJ Lu and mass-produced by mf8 (2017; black, milky and ice-red bodies).
It looks like an Axis Cube whose corners and edges have each been cut in two.

Code: `src/duoaxis/`, tests: `tests/duoaxis/`, tools: `tools/duoaxis/`.

## Sources

| What it established | Source |
| --- | --- |
| Base is a C4U 3×3×5; the middle layer's 4 edges were swapped with U/D edges before the shell was made | AJ Lu's post, [twistypuzzles forum t=27320](https://twistypuzzles.com/forum/viewtopic.php?f=15&t=27320) (May 2014) |
| "A cubic 3x3x5 moved into a pattern and modified back into cubic shape"; shape changing; all Axis Cube cuts present, pieces further split | [TwistyPuzzles museum, item 4770](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=4770) |
| How it turns, when the thin layers block, how to scramble and solve | "twistypuzzling" tutorial on YouTube: [part 1](https://www.youtube.com/watch?v=I5yzV5Qe3UY), [2](https://www.youtube.com/watch?v=z9vhKhXkzgs), [3](https://www.youtube.com/watch?v=h8yIPOGEQBo), [4](https://www.youtube.com/watch?v=sbmKWQo9K1U), [demo solve](https://www.youtube.com/watch?v=Wy9FgDXfrRg) |
| Product photos, colour scheme, size (box: 62 mm) | [ZiiCube](https://www.ziicube.com/763), [CubeIn](https://cubein.cn/products/mf8-aj-duo-axis-cube-puzzle), [TheCubicle](https://www.thecubicle.com/products/mf8-duo-axis-cube), the museum |

Reference photos are other people's and are not in the repository. They live in
`dev-assets/duoaxis/photos/` (gitignored).

## Geometry

Cube half-edge 1; x = red, y = white, z = green.

- **Mechanism frame**: the cube turned 60° about the body diagonal (1, 1, −1), which is the Axis
  Cube. Its axes are `m1 = (2,−1,−2)/3`, `m2 = (2,2,1)/3`, `m3 = (1,−2,2)/3`.
- **3×3×3 cuts**: `|mᵢ·p| = 1/3`, all six planes.
- **Split cuts**: `|m·p| = 2/3`, the thin layers of a cubic 3×3×5.
- **Which cell splits which way**: all 8 corners and the 8 edges of the two `m1` layers split across
  `m1`. The 4 middle-layer edges split across `m2` or `m3` in a pinwheel, so the cut pattern repeats
  after a quarter turn about `m1`.
- **Centres**: the two on the `m1` axis are split (the inner part is buried); the other four are solid.

How it was measured, each step on the photos:

1. Only one of the four body diagonals puts 3×3 cuts on the black gaps, and it gives offset 1/3
   (`search.py`).
2. Each face of each photo was rectified and registered on the 3×3 cuts alone (`refine.py`).
3. Every cell was then tested for a split along each axis (`splits.py`). All 20 corner and edge cells
   scored 0.84 to 1.00 on one axis and at most 0.16 on any other; the best split offset was 0.66 to
   0.67.

AJ Lu's 2014 prototype (museum photo 2) splits some cells differently and is not used.

## Layover check

`tools/duoaxis/layover.py` renders the app's own meshes head-on and lays them over the rectified
photos. Because registration used only the 3×3 cuts, the split cuts are an independent test.

Over 19 registered views of all six faces:

| Measure | Result |
| --- | --- |
| Sticker-area Dice | 0.88 to 0.95 |
| Gap-line F1 (6 px at 600 px per face) | 0.95 to 1.00 |
| Same, render mirrored (control) | 0.27 to 0.40 |
| Sticker regions per face | render: 12 on every face; automatic count on the photos: 6 to 14 |

The photo count is noisy because the gap detector merges stickers across thin or glare-lit gaps and
the AJ and mf8 logos split them. Judged by eye on the layover sheet, each face shows the same 12.
The logos themselves are not modelled.

`tools/duoaxis/shape_match.py` goes further and searches for the state (up to two moves from
solved) and camera angle that reproduce a photo of the shape-shifted puzzle.

| Photo | State found | Colour-class agreement | Best other state |
| --- | --- | --- | --- |
| ZiiCube shot 6 | `F2` (half turn of a mechanism face) | 0.79 | 0.77 |
| CubeIn shot 1 | `1U'` (quarter turn of the thin outer layer) | 0.79 | 0.77, the same plus a `D` thin turn hidden at the back |
| ZiiCube shot 4 | none within two moves | 0.62 (no state stands out) | 0.62 |

Both matches line up by eye in silhouette, moved layer and stickers. The third photo is further from
solved than the search reaches, so it says nothing either way.

### Sticker border

Every sticker has the same 1.3 mm border of bare plastic on all sides, measured from the edge of its
own piece (`LOOK.stickerMarginMm`).

## Moves

Faces of the mechanism are named like a Rubik's cube, with the 3×3×5 axis as U/D:

| Face | Centre colours | Axis |
| --- | --- | --- |
| U / D | orange-green / red-blue | `m1`, has thin layers |
| R / L | red-white / orange-yellow | `m2` |
| F / B | green-yellow / blue-white | `m3` |

- `U D R L F B`: a whole face layer. Never blocked.
- `1U 1D`: the thin outer layer only. `2U 2D`: the thin inner layer only.
- A thin turn is possible only when no piece crosses the cut at 2/3. Turns of U and D and half turns
  of the sides keep it that way; a quarter turn of a side generally does not.

A thin turn never needs a special rule: the engine only asks whether any piece has material on both
sides of the plane.

### One assumption

Only the U/D axis has thin layers. The designer's 3×3×5 base, the museum entry and the tutorial's
demonstrations all point that way, although the tutorial's narrator muses at one point that any
centre could serve as the top. `SPLIT_CENTRES` in `src/duoaxis/config.ts` is the switch if a physical
copy shows otherwise.

## Scramble

Random turns do not scramble this puzzle: one quarter turn of a side locks the thin layers, and the
two halves of each piece stay together. The scramble follows the tutorial instead:

1. thin turns and U/D turns, sides only by 180°, which mixes the halves in the U and D layers;
2. five rounds of a short swap sequence (for example `R2 F R2 L2 B`) that carries middle-layer edges
   up or down while keeping the thin layers free, each followed by more mixing;
3. 22 ordinary face turns, which locks the thin layers.

The swap sequences were found by exhaustive search (`find_swaps.gen.ts`). Every move is listed and
animated; the cube never jumps to a state.

## Tools

```
python -I tools/duoaxis/refine.py                                      # register the photos
python -I tools/duoaxis/splits.py                                      # measure the split cuts
npx vitest run -c tools/duoaxis/vitest.config.ts export_mesh           # export the app's meshes
python -I tools/duoaxis/layover.py                                     # fit-out/duoaxis/layover.png
python -I tools/duoaxis/shape_match.py zii_06.jpg                      # shape-shifted photos
npx vitest run -c tools/duoaxis/vitest.config.ts favicon               # tab icon
```
