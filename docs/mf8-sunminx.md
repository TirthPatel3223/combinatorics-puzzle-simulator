# MF8 Sunminx

mf8's jumbling face-turning dodecahedron, designed by Mr. Fok, 2018. About 11 cm face to face,
roughly 600 g, sold in black, white and clear yellow bodies. It is the dodecahedral sibling of the
[mf8 Sun Cube](mf8-sun-cube.md). It is not the Starminx (which turns corners). This model is the black,
stickered version.

## Sources

| What | Where |
| --- | --- |
| Identity, designer, year, fudged variants (Heaven's Eyes, Big Dipper, Cullinan Cube) | TwistyPuzzles museum, https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=6869 |
| Size, weight, colours, solved black puzzle | TheCubicle, https://www.thecubicle.com/products/mf8-sunminx |
| Solved puzzle from many sides (all measurements) | Manu rubiks, "Unboxing Sunminx by MF8 (a true beast)", https://www.youtube.com/watch?v=1NPktGcZvLo, at 460, 464, 536, 560, 1010, 1014, 1015 s |
| Scrambled puzzle, turning | Server's Puzzles, "Mf8 Sunminx Review", https://www.youtube.com/watch?v=OmgJEEeg_Zw |

## What it is

Twelve faces turn in steps of **36°**. A 72° turn keeps the dodecahedron; an odd step (36°, 108°, 180°)
twists the layer against its neighbours, lets them reach pieces they could not before (jumbling) and
changes the outer shape. A face is blocked while some piece lies across its cut.

Each face shows 31 stickers: a central decagon, 10 slivers, 10 kites, 5 two-colour edges and 5
three-colour corners. In total **372 stickers on 302 pieces**: 12 centres, 120 slivers, 120 kites, 30
edges and 20 corners. The model also has 210 small hidden pieces under the surface.

## Geometry (`src/sunminx/config.ts`)

The dodecahedron has inradius 1 (= 55 mm). The grooves in the photos are **curved**: every one bends
towards the face that turns on it, and straight lines (planar cuts) do not fit. So each turning layer is
a **ball** centred on its face axis, 2.65 inradii out, and each layer is also cut, inside its own ball,
by its five neighbours' balls turned 36° about its axis (so that a layer turned 36° is still cut
cleanly). On every face that gives ten arcs, one every 36°, around a central decagon.

| Constant | Value | How it was fitted |
| --- | --- | --- |
| `CUT_DISTANCE` | 2.65 | Curvature of all ten arcs under a free homography, five frames: 2.53-2.73, median 2.65 (`tools/sunminx/fit_curve.py`) |
| `CUT_DEPTH` | 0.51 face inradii | 3D camera fit to the decagons of 2-3 faces at once gives 0.502 (`fit_depth.py`). 0.51 (1.6% more) makes the neighbours' 36° cut fall within 0.8 mm of an ordinary groove, so the two share one groove as on the real puzzle |
| `gapMm`, `bevelCutMm`, `stickerInsetMm` | 0.3, 0.55, 0.4 | Half groove, cut line to sticker: fitted 0.0322 face inradii = 1.1 mm (`fit_curve.py`); these sum to 1.1 |
| `bevelEdgeMm` | 2.8 | Stickers stop about 2.1 mm from the face's edge (layover) |
| `STRADDLE_TOL` | 0.035 | Over thousands of reachable poses a piece's depth on both sides of a ball is either ≤ 0.020 (two arcs sharing a groove) or ≥ 0.05 (a real block) |

**Colours.** The standard twelve-colour scheme. Checked against the frames: around white (from above,
with green in front) purple left, red right, blue and yellow behind; around red: blue, pink, cream;
around orange: grey, light green, purple, light blue.

## Moves and notation

Faces are named as on the Megaminx: U F R BR BL L D DR DBR B DBL DL. Turns are clockwise seen from
outside.

| Written | Turn |
| --- | --- |
| `R+` / `R-` | 36° / back |
| `R` / `R'` | 72° / back |
| `R3+` / `R3-` | 108° / back |
| `R2` / `R2'` | 144° / back |
| `R5+` | 180° |

`(…)2` repeats and `[X, Y]` is X Y X′ Y′. In the app: face buttons with a 36°/72° switch (`M`), click
or Shift-click a sticker, keys 1-9 0 - = (Shift reverses), drag to look around.

## Engine

A piece is one of eleven shapes under a rotation about the centre. Turns generate infinitely many
rotations, so rotations are interned as they appear (`state.ts`). Balls turning about their own axis
cannot collide, so a face can turn exactly when no sticker piece is partly inside its ball; hidden
pieces go with the side most of them is on. Meshes are manifold-3d booleans of the dodecahedron with
those balls (`render/csg.ts`); each shape is built once (about 4 s for all on first load).

## Scramble

Random turns lock a jumbling puzzle up or leave pieces unmixed: 72° and 144° turns alone never move the
60 deeper slivers off their face. The scramble (`scramble.ts`, built in a Web Worker) repeats a hand-like
phrase: one ordinary turn, a 36° or 108° turn of a face F, then ordinary turns of up to two neighbours
of F. A turn that would leave fewer than five faces free is not made. 150 turns, listed and played.

`tools/sunminx/mixing.gen.ts`, means over 10 seeds (share of each family's stickers off their face):

| Turns | Off face (of 372) | Kites | Shallow slivers | Deep slivers | Edges | Corners | Faces free |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 30 | 275 | 87% | 75% | 24% | 90% | 96% | 6.7 |
| 60 | 297 | 93% | 82% | 35% | 96% | 97% | 5.7 |
| 90 | 306 | 95% | 85% | 43% | 97% | 96% | 6.2 |
| 120 | 312 | 95% | 86% | 51% | 97% | 96% | 6.2 |
| **150** | **316** | **96%** | **87%** | **56%** | **96%** | **96%** | **5.7** |
| 200 | 322 | 97% | 89% | 61% | 97% | 97% | 5.4 |
| 300 | 325 | 96% | 90% | 68% | 97% | 95% | 5.8 |

Everything but the deep slivers is mixed by about 90 turns. The deep slivers leave their face only
through a 36° turn followed by the right neighbour, so they keep creeping up; 150 is a compromise with
playing time (about 9 s).

## Photo layover

`tools/sunminx/render.gen.ts` renders the app's own sticker meshes on one face; `layover.py` fits only a
camera homography to each frame and compares sticker masks (Dice).

| Frame | All | Decagon | Slivers | Kites | Edges | Corners | Sticker regions, model / photo | Perturbed model (depth 0.45) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1014 s, orange | 0.937 | 0.988 | 0.778 | 0.956 | 0.904 | 0.875 | 31 / 31 | 0.746 |
| 1015 s, orange | 0.946 | 0.991 | 0.751 | 0.958 | 0.909 | 0.913 | 31 / 31 | 0.745 |
| 1010 s, orange | 0.923 | 0.991 | 0.788 | 0.945 | 0.851 | 0.850 | 31 / 31 | 0.736 |
| 464 s, red | 0.854 | 0.986 | 0.741 | 0.930 | 0.776 | 0.643 | 31 / 31 | 0.756 |
| 560 s, white | 0.949 | 0.993 | 0.778 | 0.953 | 0.926 | 0.924 | 31 / 39 | 0.737 |

The slivers' stickers are 3-4 mm across, so a half-millimetre offset costs a lot of Dice. The red frame
has a thumb over the rim. The extra regions in the white frame are specks of the table counted by the
colour mask. The sheet is `fit-out/sunminx/layover.png`.

```
python tools/sunminx/fit_cuts.py
python tools/sunminx/fit_depth.py
python tools/sunminx/fit_curve.py
npx vitest run -c tools/sunminx/vitest.config.ts render
SUNMINX_DEPTH=0.45 npx vitest run -c tools/sunminx/vitest.config.ts render
python tools/sunminx/layover.py
```

The frames are screenshots kept in the gitignored `dev-assets/sunminx/photos/`.

## Guesses and limits

- All measurements come from one video, so from one copy of the puzzle under one camera.
- The inside is not photographed anywhere I found. The 210 hidden pieces and the core follow from the
  cut model; the real mechanism is surely different.
- Reviews mention some hidden bandaging in the real mechanism. It is not modelled: here only the surface
  pieces block.
- Where a neighbour's 36° cut shares a groove, the real puzzle has one surface and the model has two
  nearly equal ones; in the outer strip of a face a groove can be up to 0.8 mm wider.
- The mf8 logo on the white centre is left out.
