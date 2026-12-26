# Teraminx

The 7-layer Megaminx: a dodecahedron with three cuts parallel to every face, so each face turns in fifths and shows 61 stickers. The simulator lives in `src/teraminx/`, the tab is `?puzzle=teraminx`. It is a copy of `src/gigaminx/` with a third cut per face.

**Which puzzle.** The plain 7-layer Teraminx with straight cuts. Not the Gigaminx (5 layers), the Elite Kilominx (6) or the Petaminx (9), and not DianSheng's Galaxy Teraminx, whose face lines are arcs.

## Settled

| fact | source |
|---|---|
| First built by Andrew Cormier, 2008 | rubiks.fandom.com *Teraminx*; grubiks.com *Teraminx (7x7x7)* |
| Mass produced from 2009-2010; the sources disagree on who was first (Cube4You 2009, or MF8 2010), then ShengShou, YuXin, DianSheng | the same two pages; speedsolving wiki *Teraminx* |
| 12 centres, 360 one-sticker centre pieces, 30 middle edges, 120 wings, 20 corners: 542 pieces, 61 stickers a face, 732 in all | grubiks.com (372 centres, 150 edges, 20 corners); counted on the photos; the model gives the same (`tests/teraminx/engine.test.ts`) |
| Three planes per face, parallel to it; every layer turns in fifths and nothing ever blocks | photos; a plane parallel to a face turns into itself |
| The middle edge's sticker is a thin triangle with its tip at the face's edge | photos M, S, W |
| Colour scheme: the Megaminx's 12 colours | the Megaminx tab's (`docs/megaminx.md`) |

## Frame, faces and slabs

Frame, face names, colours and the 60-element rotation group are the Megaminx's (`docs/megaminx.md`).

Each of the six axes is cut into seven slabs, numbered from the face: 0 its layer, 1 its second layer, 2 its third, 3 the middle, 4 to 6 the opposite face's third, second and outer layers. A move is `{face, k, layer}`, with `layer` 0 to 3.

The pieces are the cells of the 36 planes that reach the surface. Everything else lies inside the smaller dodecahedron `|n·x| < CUTS[0]`, drawn as one dark sphere: a turn leaves a sphere in place, so no moving piece passes through it.

The six kinds of one-sticker centre piece are told apart by their rows counted in from the neighbouring faces: `xouter` (1,1), `xinner` (2,2), `touter` and `tinner` (one near neighbour), and the two mirror-image obliques `obliqueA`, `obliqueB` (1,2). No turn exchanges kinds.

## Cut depths

On a face, a neighbour's cut at depth c is a line (1 − c)/sin 63.43° in from their shared edge. The three depths set the widths of the three rows; the rest is the centre pentagon.

**The lower limit, 1/φ.** As on the Gigaminx (`docs/gigaminx.md`): the third cuts of the two faces beside an edge meet on its midpoint at 0.6180, and any deeper they cross inside the face and 30 more pieces appear.

**Fit.** `tools/teraminx/outlines.gen.ts` writes the app's own 61 sticker outlines on one face for a grid of depth triples (0.006 steps). `tools/teraminx/fit.py` finds, for each photo, the homography from the canonical face onto it (OpenCV ECC alignment of the drawn outlines to the photo's sticker mask) and scores Dice. A homography can move, turn, scale and tilt the whole face but cannot change the rows' widths next to each other, which is what the depths set.

Photos (`dev-assets/teraminx/photos/sources.md`):
- **M**: ShengShou, black body, red face. Commons *Megaminx family*, CC BY-SA 4.0.
- **N**: the same puzzle's yellow face (not independent of M).
- **S**: ShengShou, white body, green face. thecubicle.com product photo.
- **W**: MF8, black body, white face, slightly domed. Commons *Teraminx.jpg*, CC BY-SA 3.0.

Each face searched alone lands at (0.874-0.886, 0.751-0.757, 0.625-0.631). **Chosen: (0.874, 0.751, 0.625)** (`CUTS` in `config.ts`), the triple with the best mean over all four.

Dice against the chosen depths after moving one of them:

| photo | chosen | c1 −0.012 | c1 +0.012 | c2 −0.012 | c2 +0.012 | c3 +0.018 | c3 +0.036 |
|---|---|---|---|---|---|---|---|
| M | 0.870 | −0.013 | −0.016 | −0.016 | −0.037 | −0.044 | −0.124 |
| N | 0.857 | −0.014 | −0.011 | −0.013 | −0.034 | −0.054 | −0.126 |
| S | 0.877 | −0.005 | −0.017 | −0.012 | −0.030 | −0.034 | −0.115 |
| W | 0.845 | −0.016 | −0.011 | −0.014 | −0.025 | −0.039 | −0.105 |

**Look, fitted the same way** (at (0.874, 0.751, 0.631), mean of the four): the solid's edges are barely rounded (`edgeRoundMm`: 0.8 gave 0.845, 0.3 gave 0.858, 0.15 gave 0.861; 0.25 used), the sticker margin is 1.05 mm (0.9 and 1.2 score lower) and the corner radius 1.5 mm (0.8 lower; 1.2 and 1.7 about equal).

## Layover of the final meshes

`tools/teraminx/render.gen.ts` renders the app's final meshes face-on, orthographic, headless in Node; `tools/teraminx/layover.py` warps the render onto each photo with the fitted homography and writes `fit-out/teraminx/layover_<photo>.png` (real | render | blend | outlines) and `layover.json`.

| photo | Dice | IoU | centre | x inner | t inner | oblique A | oblique B | x outer | t outer | middle edge | inner wing | outer wing | corner | stickers (model / photo) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| M (ShengShou, black) | **0.868** | 0.766 | 0.958 | 0.916 | 0.927 | 0.902 | 0.916 | 0.898 | 0.899 | 0.768 | 0.895 | 0.889 | 0.912 | 61 / 61 |
| N (same puzzle) | **0.856** | 0.748 | 0.964 | 0.889 | 0.911 | 0.884 | 0.915 | 0.917 | 0.882 | 0.777 | 0.853 | 0.870 | 0.875 | 61 / 61 |
| S (ShengShou, white) | **0.872** | 0.773 | 0.965 | 0.930 | 0.934 | 0.888 | 0.909 | 0.896 | 0.888 | 0.719 | 0.877 | 0.873 | 0.860 | 61 / 63 |
| W (MF8, domed) | 0.842 | 0.728 | 0.915 | 0.851 | 0.873 | 0.883 | 0.891 | 0.928 | 0.887 | 0.819 | 0.874 | 0.882 | 0.847 | 61 / 68 |

All four show the same 61 stickers in the same places. The two independent ShengShou photos pass 0.85; the MF8 is 0.008 short, its domed face being something a flat homography cannot follow. The middle edge scores lowest: a small thin triangle, where a fraction of a millimetre is a large share of its area. The extra blobs on S and W are a watermark, the logo and glare.

Registration caveat: the homography is fitted to the sticker mask, so the layover shows that the sticker shapes and relative sizes match, not that the face's outline was placed independently.

Overlaps: every body lies inside its cell (`mesh.test.ts`), each cell lies inside one slab of every axis (`engine.test.ts`), and a turn rotates whole slabs about their own axis, so pieces never meet at rest or during a turn.

## Moves and notation

- `R`: the face's outer layer, a fifth clockwise seen from outside; `'` back, `2`, `3`, `4` that many fifths.
- `2R`, `3R`: the second or third layer alone. `4R`: the middle layer (notation only; it carries the ten face centres around the axis).
- Panel: a Face / 2nd layer / 3rd layer switch (keys Q W E) sets what the face buttons, clicks and keys 1–= turn.
- Write `B R` with a space (`BR` is the face BR). Brackets: `(…)n`, `(…)'`, `[X, Y]`.
- No wide turns, whole-puzzle turns or Pochmann moves, as on the Megaminx and Gigaminx tabs.

Panel examples, checked in `engine.test.ts`: `[R, U]` moves 4 corners, 3 middle edges and 12 wings; `[2R, U]` moves obliques, outer x and t centres and outer wings; `[3R, U]` moves inner x and t centres, obliques and inner wings.

## Scramble

Random face, second-layer and third-layer turns, played from solved and listed: 20 lines of 10, 200 turns, 25 ms each. A run of turns about one axis never turns the same layer twice. `tools/teraminx/mixing.gen.ts`, 40 seeds per length, share of stickers off their face with the puzzle held the best of its 60 ways:

| lines (turns) | 4 (40) | 8 (80) | 12 (120) | 16 (160) | 20 (200) | 40 (400) | 60 (600) |
|---|---|---|---|---|---|---|---|
| stickers off | 76.9% | 86.4% | 88.5% | 89.0% | 89.0% | 89.0% | 89.1% |

It levels off by 16 lines, with every kind of piece but the face centres about 89% off. Building and applying one takes about 6 ms, so no worker is needed.

## Performance

1275 draw calls (a body and its stickers per piece). On the development PC the frame time was 13 ms idle and 17 ms while turning (median, Chrome). Not measured on a phone.

## Guesses and limits

- Size (about 120 mm across) is estimated from the *Megaminx family* photo, where the Teraminx is about 1.32 times as wide as the Gigaminx (taken as 95 mm).
- Colour shades, bevels and the gap are chosen to look like the photos.
- The five lower-ring face names are the Megaminx tab's choice.
- Centres are part of their layers; on the real puzzle they are fixed to the core, which gives the same states.
- Real faces are flat on some makes, domed or ridged on others; the model's are flat.
