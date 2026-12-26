# Petaminx

The 9-layer Megaminx: a dodecahedron with four cuts parallel to every face, so each face turns in fifths and shows 101 stickers. The simulator lives in `src/petaminx/`, the tab is `?puzzle=petaminx`. It is the Gigaminx / Teraminx engine (`src/teraminx/`) with a fourth cut per face, and with the pieces drawn by instancing.

**Which puzzle.** The plain 9-layer Petaminx with straight cuts, as YuXin makes it. Not the Teraminx (7 layers), not DianSheng's Galaxy Petaminx (curved lines), and not ShengShou's Petaminx, whose rows are wider and whose lines bend near the face's edge (below).

## Settled

| fact | source |
|---|---|
| Designed by Andrew Cormier; hand-cast copies, one sold in March 2009; mass production from 2012 | Twisty Puzzles museum, pkey 1647 |
| 950 moving pieces (962 with the 12 face centres) | speedsolving wiki *Petaminx*; the model gives the same |
| 12 centres, 720 one-sticker centre pieces, 30 middle edges, 180 wings, 20 corners; 101 stickers a face, 1212 in all | counted on the photos; `tests/petaminx/engine.test.ts` |
| Four planes per face, parallel to it; every layer turns in fifths and nothing ever blocks | photos (all 20 lines of a face are straight chords); a plane parallel to a face turns into itself |
| Colour scheme: the Megaminx's 12 colours | the Megaminx tab's (`docs/megaminx.md`) |

Photos (kept out of git in `dev-assets/petaminx/photos/`; retailer photos, licence not stated):
- **Y**: YuXin, white face. https://www.kewbz.co.uk/products/yuxin-petaminx-m
- **G**: YuXin, gray face. https://speedcubeshop.com/products/yuxin-petaminx
- **S**: ShengShou V3, white face. https://speedcubeshop.com/products/shengshou-petaminx-v3

## Frame, faces and slabs

Frame, face names, colours and the 60-element rotation group are the Megaminx's (`docs/megaminx.md`).

Each of the six axes is cut into nine slabs, numbered from the face: 0 its layer, 1 to 3 its second, third and fourth layers, 4 the middle, 5 to 8 the opposite face's. A move is `{face, k, layer}`, `layer` 0 to 4.

The pieces are the cells of the 48 planes that reach the surface. Everything else lies inside the smaller dodecahedron `|n·x| < CUTS[0]`, drawn as one dark sphere.

The twelve kinds of one-sticker centre piece are told apart by their rows counted in from the neighbouring faces: `t1 t2 t3` (one near neighbour), `x1 x2 x3` (the same row from two), and `o12 o13 o23`, each in two mirror-image kinds. No turn exchanges kinds. With centre, middle edge, three wings and corner that makes 18 kinds, each one orbit of the 60 rotations.

## Cut depths

On a face, a neighbour's cut at depth c is a line (1 − c)/sin 116.57° in from their shared edge.

**The lower limit, 1/φ.** Below 0.6180 the fourth cuts of the two faces beside an edge cross inside the face and 30 more pieces appear.

**Measurement** (`tools/petaminx/fitlines.py`). For each photo the face's five edges are found where its colour meets the saturated neighbours, which fixes the perspective and the face's size; then the darkness of a chord at offset h from each edge (the grooves) is profiled. Every edge of every photo shows exactly four peaks. Joint optimisation of outline and depths was tried first and is degenerate: a bigger outline with deeper offsets puts the same lines on the photo.

| photo | c1 | c2 | c3 | c4 | spread over the 5 edges (sd) |
|---|---|---|---|---|---|
| Y: YuXin, white face | 0.855 | 0.7815 | 0.709 | 0.636 | 0.004-0.007 |
| G: YuXin, gray face | 0.860 | 0.786 | 0.712 | 0.638 | 0.003 |
| **chosen (mean, `CUTS`)** | **0.857** | **0.784** | **0.711** | **0.637** | |
| S: ShengShou V3, white face (not used) | 0.825 | 0.745 | 0.666 | 0.584 | 0.004-0.005 |

The ShengShou's c4 is below 1/φ, which straight planes cannot do without extra pieces; on its photo the lines near the face's edge do not follow straight chords. It is a shaped design, so the model follows the YuXin.

## Layover of the final meshes

`tools/petaminx/render.gen.ts` renders the app's final meshes face-on, orthographic, headless in Node; `tools/petaminx/layover.py` warps the render onto each photo with the outline homography (no cut depth enters it) and writes `fit-out/petaminx/layover_<photo>.png` (real | render | blend | outlines) and `layover.json`.

| photo | Dice | IoU | centre | t3 | t2 | t1 | x3 | x2 | x1 | o12a | o12b | o13a | o13b | o23a | o23b | edge | wing3 | wing2 | wing1 | corner |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Y | **0.877** | 0.781 | 0.935 | 0.919 | 0.918 | 0.916 | 0.908 | 0.908 | 0.915 | 0.904 | 0.918 | 0.906 | 0.920 | 0.906 | 0.909 | 0.920 | 0.925 | 0.923 | 0.919 | 0.955 |
| G | **0.913** | 0.839 | 0.984 | 0.916 | 0.905 | 0.896 | 0.870 | 0.857 | 0.871 | 0.848 | 0.858 | 0.860 | 0.868 | 0.864 | 0.865 | 0.902 | 0.899 | 0.890 | 0.892 | 0.938 |
| S (other design) | 0.826 | 0.704 | | | | | | | | | | | | | | | | | | |

Checks on how much this proves:

- **Held out.** Scored with the depths measured on the other photo only: G 0.908 (with Y's), Y 0.878 (with G's).
- **Sharp.** All four depths moved by 0.012: Y 0.841 / 0.844, G 0.816 / 0.805. One depth alone moved by 0.012: G loses about 0.03, Y about 0.01.
- **Tile count.** The model shows 101 separate stickers. G's mask finds 107 (noise). Y's faint white gaps merge in its mask (54); with a finer gap threshold it finds 94, at Dice 0.874.

Caveats: G and Y are both YuXin photos (no second maker shares this design), and both were seen when choosing the depths, the held-out scores aside. Y is scored with a narrower sticker border than was first tried: 0.65 mm gave 0.836, and 0.48 mm, nearer the real tiles' gaps, gives 0.877.

Overlaps: every body lies inside its cell (`mesh.test.ts`), each cell lies inside one slab of every axis (`engine.test.ts`), and a turn rotates whole slabs about their own axis, so pieces never meet at rest or during a turn.

## Moves and notation

- `R`: the face's outer layer, a fifth clockwise seen from outside; `'` back, `2`, `3`, `4` that many fifths.
- `2R`, `3R`, `4R`: the second, third or fourth layer alone. `5R`: the middle belt (notation only).
- Panel: a Face / 2nd / 3rd / 4th layer switch (keys Q W E R) sets what the face buttons, clicks and keys 1–= turn.
- Write `B R` with a space (`BR` is the face BR). Brackets: `(…)n`, `(…)'`, `[X, Y]`.
- No wide turns, whole-puzzle turns or Pochmann moves, as on the other minx tabs.

Panel examples, checked in `engine.test.ts`: `[R, U]` moves 3 middle edges, 18 wings and 4 corners; `[2R, U]`, `[3R, U]` and `[4R, U]` each move only centre pieces of their own rows and 5 of their own wing.

## Scramble

Random face, second, third and fourth layer turns, played from solved and listed: 30 lines of 10, 300 turns, 20 ms each (about 6 s). A run of turns about one axis never turns the same layer twice. `tools/petaminx/mixing.gen.ts`, 40 seeds per length, share of stickers off their face with the puzzle held the best of its 60 ways:

| lines (turns) | 8 (80) | 16 (160) | 20 (200) | 24 (240) | 32 (320) | 48 (480) | 100 (1000) |
|---|---|---|---|---|---|---|---|
| stickers off | 84.8% | 89.3% | 89.6% | 89.6% | 89.8% | 89.5% | 89.7% |

It levels off by 24 lines, with every kind of piece but the face centres about 90% off. Building and applying one takes about 15 ms, so no worker is needed.

## Performance

A body and a sticker per piece would be about 2200 draw calls. The pieces of a kind are copies of one another, so each kind has one body and one geometry per sticker, drawn by instancing: 43 draw calls, about 100 000 triangles. On the development PC a frame took 4 ms, idle and mid-scramble alike (median, Chrome). Picking is worked out from the twelve planes rather than by searching meshes. Not measured on a phone; the 390 px layout was checked in a frame of that width.

## Guesses and limits

- Size (about 137 mm face to face) is a shop's figure for the ShengShou (Cuboss); the YuXin's was not found.
- Colour shades, bevels, the gap and the 0.48 mm sticker border are chosen to look right and fit the photos; the real YuXin is stickerless with narrow gaps, drawn here as black plastic with stickers like the other minx tabs.
- Real faces may be slightly pillowed; the model's are flat.
- The five lower-ring face names are the Megaminx tab's choice.
- Centres are part of their layers; on the real puzzle they are fixed to the core, which gives the same states.
