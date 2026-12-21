# Gigaminx

The 5-layer Megaminx: a dodecahedron with two cuts parallel to every face, so each face turns in fifths and shows 31 stickers. Designed by Tyler Fox in 2006; mass-produced from 2009 (Cube4U, then ShengShou, MF8, YuXin and others). The simulator lives in `src/gigaminx/`, the tab is `?puzzle=gigaminx`. It is a copy of `src/megaminx/` with a second cut per face; any one layer of a face turns (see Moves).

**Which puzzle.** The plain 5-layer Gigaminx. Not the Megaminx (3 layers), the Master Kilominx (4), the Elite Kilominx (6) or the Teraminx (7); Commons' *Megaminx family* photo (ShengShou) shows them side by side.

## Settled

| fact | source |
|---|---|
| Designer Tyler Fox, 2006; mass production from 2009 | grubiks.com, *Gigaminx 5x5x5*; Commons, *C4U-Gigaminx-01.jpg* (Cube4U's 2009 Gigaminx) |
| 12 centres, 60 T-centres, 60 X-centres, 30 middle edges, 60 wings, 20 corners: 242 pieces, 31 stickers a face, 372 in all | counted on photos D, E and A (below); the model gives the same counts (`tests/gigaminx/engine.test.ts`) |
| Two cut planes per face, parallel to it; every layer turns in fifths and nothing ever blocks | photos; the planes are parallel to the faces, so each slab turns into itself |
| The middle edge's sticker is a narrow triangle with its tip at the face's edge | photos D (Cube4U), E and F (another black-body Gigaminx), A (YuXin, stickerless) |
| Colour scheme: the Megaminx's 12 colours | photos D, E, A; the scheme and its handedness are the Megaminx tab's (`docs/megaminx.md`) |

## Frame, faces and slabs

Frame, face names, colours and the 60-element rotation group are the Megaminx's (`docs/megaminx.md`): y up (U), z front (F), the five upper faces `F R BR BL L` at azimuth 0°, 72°, ... and elevation 26.565°, the five lower ones `DR DBR B DBL DL` between them.

Every face f has the planes `n_f·x = CUT_OUTER` and `n_f·x = CUT_INNER` (inradius 1). With the opposite face's two planes they cut each of the six axes into five slabs, numbered from the face: 0 its layer, 1 its second layer, 2 the middle, 3 and 4 the opposite face's second and outer layers. A move is `{face, k, layer}`: slab `layer` (0 the face, 1 its second layer, 2 the middle) turns k fifths about the face's axis.

The pieces are the cells of the 24 planes that reach the surface (`pieces.ts` splits the solid by one plane after another and drops cells that lose the surface). Everything else lies inside the smaller dodecahedron `|n·x| < CUT_OUTER`, which is drawn as one dark sphere: any turn leaves a sphere in place, so no moving piece passes through it.

## Cut depths

On a face, a neighbour's cut at depth c is a line (1 − c)/sin 63.43° in from their shared edge. CUT_OUTER sets the rim row (corners, wings, middle edges), CUT_INNER the second row (X- and T-centres), and the rest is the centre pentagon.

**The lower limit, 1/φ.** The two faces beside an edge each draw their inner line on the face at 18° to the line from the face's centre to the edge's midpoint, and the middle edge's sticker is the wedge between them. The two lines meet exactly on the edge's midpoint when the inner depth is 1/φ = 0.6180 (the face's inradius is 0.618 in these units; 0.618 · (1 − cos 72°) · sin 63.43° = 1 − 1/φ). Any deeper and they cross inside the face, and 30 more pieces appear (`tools/gigaminx/probe.gen.ts`; tested in `engine.test.ts`), which no photo shows. Any shallower and the wedge's tip is cut off by a short flat along the edge. The photos show a triangle with its tip at the edge, so the inner depth is at or a little above 1/φ.

**Fit.** `tools/gigaminx/outlines.gen.ts` writes the app's own 31 sticker outlines on one face for a grid of both depths. `tools/gigaminx/fit.py` finds, for each photo, the homography from the canonical face onto it (8 numbers, started from the face's five corners picked by hand, Nelder–Mead on a blurred-mask Dice) once at (0.82, 0.630), then refines it from there for every pair and scores Dice against the photo's sticker mask. The homography moves, turns, scales and tilts the whole face, but it cannot change the rows' widths next to each other, which is what the depths set. The first pass started each pair from the previous one and was noisy (jumps of 0.06 between neighbours); starting every pair from the same registration made the surfaces smooth.

Photos (`dev-assets/gigaminx/photos/sources.md`):
- **D**: Cube4U Gigaminx (2009), black body, white face nearly straight on. Commons `C4U-Gigaminx-01.jpg`, CC BY-SA 3.0.
- **E**, **F**: one black-body Gigaminx (maker not stated) in checkered and stars patterns, blue face fairly straight on; the mask takes every blue sticker, light or dark. Commons `Checkered Gigaminx (4222568417).jpg` and `Gigaminx Stars (4216641327).jpg`, CC BY-SA 2.0. Not independent of each other.
- **A**: YuXin Gigaminx, stickerless, white face (speedcubeshop.com product photo). No black borders, so its mask is the white tiles minus the grooves (a black-hat filter). That scores how the grooves line up, but the model's black borders are wider than its grooves, so it scores lower for any depths. Used as a check only.

Dice of the outlines (rows outer depth, columns inner depth; bold the best of each photo):

| D | 0.619 | 0.626 | 0.630 | 0.635 | 0.640 | 0.650 |
|---|---|---|---|---|---|---|
| 0.79 | 0.827 | 0.830 | 0.824 | 0.810 | 0.793 | 0.748 |
| 0.81 | 0.853 | 0.873 | 0.876 | 0.871 | 0.858 | 0.817 |
| 0.82 | 0.851 | 0.873 | **0.880** | 0.878 | 0.868 | 0.831 |
| 0.83 | 0.835 | 0.862 | 0.869 | 0.874 | 0.867 | 0.835 |
| 0.85 | 0.769 | 0.799 | 0.812 | 0.829 | 0.839 | 0.831 |

| E / F | 0.619 | 0.626 | 0.630 | 0.635 | 0.640 | 0.650 |
|---|---|---|---|---|---|---|
| 0.79 | 0.787 / 0.824 | 0.791 / 0.827 | 0.786 / 0.824 | 0.777 / 0.815 | 0.771 / 0.799 | 0.748 / 0.764 |
| 0.81 | 0.817 / 0.851 | 0.833 / 0.870 | 0.839 / 0.873 | 0.839 / 0.871 | 0.832 / 0.861 | 0.802 / 0.823 |
| 0.82 | 0.820 / 0.849 | 0.841 / 0.867 | 0.849 / 0.874 | 0.853 / **0.876** | 0.852 / 0.870 | 0.827 / 0.838 |
| 0.83 | 0.813 / 0.836 | 0.839 / 0.858 | 0.849 / 0.865 | 0.855 / 0.868 | **0.856** / 0.866 | 0.839 / 0.843 |
| 0.85 | 0.772 / 0.785 | 0.801 / 0.807 | 0.815 / 0.821 | 0.827 / 0.834 | 0.834 / 0.842 | 0.835 / 0.840 |

A peaks at (0.80, 0.635), 0.887, and stays between 0.84 and 0.89 over the whole grid: too flat to choose with.

**Chosen: CUT_OUTER = 0.82, CUT_INNER = 0.635** (`config.ts`), the pooled peak of D, E and F (mean 0.869). It gives all four photos at least 0.85 (D 0.878, E 0.853, F 0.876, A 0.860); so do (0.83, 0.635) and (0.83, 0.640), with lower means (0.866 and 0.863). At 0.635 the middle edge's tip is cut off by a flat about 1.9 mm wide, under the black border, so the sticker still reads as a triangle with its tip at the edge.

- *Held out:* D alone picks (0.82, 0.630). E and F played no part in that choice and score 0.849 and 0.874 there, 0.007 and 0.002 under their own best.
- *Perturbed:* moving the outer depth by 0.03 costs D 0.05–0.07 and E 0.03–0.08. Snapping the inner depth to 1/φ costs every stickered photo 0.03 (D 0.851, E 0.820, F 0.849). 0.65 costs 0.03–0.05.

## Layover of the final meshes

`tools/gigaminx/render.gen.ts` renders the app's final meshes (rounded bodies and stickers) face-on, orthographic, headless in Node, onto a fixed 1200 px square; `tools/gigaminx/layover.py` warps that render onto each photo with the homography fitted at the chosen depths and writes `fit-out/gigaminx/layover_<photo>.png` (real | render | 50/50 blend | photo + render outlines) and `layover.json`. Not committed (`fit-out/` and `dev-assets/` are gitignored); regenerate with the commands in the tools' headers.

| photo | Dice | IoU | centre | T-centre | X-centre | middle edge | wing | corner | stickers (model / photo) |
|---|---|---|---|---|---|---|---|---|---|
| D (Cube4U) | **0.896** | 0.812 | 0.843 | 0.917 | 0.890 | 0.826 | 0.911 | 0.910 | 31 / 34 |
| E (black body, checkered) | **0.877** | 0.781 | 0.927 | 0.914 | 0.920 | 0.807 | 0.854 | 0.780 | 31 / 30 |
| F (same puzzle, stars) | **0.893** | 0.807 | 0.928 | 0.892 | 0.910 | 0.800 | 0.898 | 0.856 | 31 / 31 |
| A (YuXin, stickerless; check) | 0.828 | 0.706 | 0.839 | 0.882 | 0.835 | 0.783 | 0.836 | 0.854 | 31 / 12 |

On the blend panels the rows, the centre pentagon, the T- and X-centres and the narrow middle-edge triangles fall on the real stickers of D, E and F. The middle edge scores lowest everywhere: its sticker is a thin 36° triangle, so a fraction of a millimetre of border makes a large share of its area. D's photo has 34 separate stickers because the logo cuts the centre sticker; E's 30 because two stickers touch in the mask; A's 12 because its grooves are too faint to separate every tile. A is under 0.85: the model's black borders (1.6 mm from sticker to sticker) are much wider than a stickerless puzzle's grooves, though its outlines follow the grooves on the blend. The two independent stickered puzzles, D and E/F, both pass 0.85, and the depths chosen on D alone are within 0.01 of what E and F prefer.

Registration caveat: the homography is fitted to the sticker mask, so the layover shows that the sticker shapes and relative sizes match (which the depths control), not that the face's outer outline was placed independently.

Overlaps: every body lies inside its cell (`mesh.test.ts`), each cell lies inside one slab of every axis (`engine.test.ts`), and a turn rotates whole slabs about their own axis, so pieces never meet at rest or during a turn. The core is a sphere, which a turn leaves in place.

## Moves and notation

**Face and slice turns.** On 2026-12-20 the user asked for the "alternate moves" to go: wide turns (`r`, `Rw`), whole-puzzle turns (`y`) and csTimer's Pochmann moves (`R++`, `r++`, `D++`, `d++`) were removed, with the panel's Wide mode and its Hold L / Hold U / Whole rows. Slice turns stay: they are what move the centre pieces (removing them too, briefly, left every centre piece fixed on its face). The parser refuses the removed moves with a message that says so.

- `R`: the face's outer layer, a fifth clockwise seen from outside; `'` back, `2`, `3`, `4` that many fifths. Names are upper case.
- `2R`: the second layer alone. `3R`: the middle layer (notation only; it carries the ten face centres around the axis to other faces, like turning the rest of the puzzle).
- Panel: a Face / Slice switch (keys Q W) sets what the face buttons, clicks and keys 1–= turn.
- Names are read longest first: write `B R` with a space (`BR` is the face BR).
- Brackets: `(…)n`, `(…)'`, `[X, Y]`.

State: each piece's rotation from its solved place, an index into the 60-element group with an integer multiplication table. `isSolved` holds when every face is one colour however the puzzle is held (best of 60), since a middle-layer turn moves face centres.

Panel examples, checked in `tests/gigaminx/engine.test.ts`: `R U R' U'` and `(R U R' U')6` (order 6), the commutator `[R, U]` (4 corners, 3 middle edges, 6 wings) and the slice commutator `[2R, U]`, which moves only 3 T-centres, 5 X-centres and 5 wings (`tools/gigaminx/orders.gen.ts`).

## Scramble

Random face and slice turns, played move by move from solved and listed line by line: 12 lines of 10, 120 turns, 30 ms each. Each turn is one face's outer layer (`R`) or second layer (`2R`), one or two fifths either way. Turns about one axis commute, so a run of turns about one axis never turns the same layer twice. (csTimer's `R++ r++ D++ d++ y` scramble is not used, since those moves were removed.) `tools/gigaminx/mixing.gen.ts`, 40 seeds per length, share of stickers off their face with the puzzle held the best of its 60 ways:

| lines (turns) | 2 (20) | 4 (40) | 6 (60) | 8 (80) | 10 (100) | 12 (120) | 20 (200) | 40 (400) |
|---|---|---|---|---|---|---|---|---|
| stickers off | 68.6% | 81.5% | 85.0% | 86.9% | 87.1% | 87.4% | 87.7% | 87.8% |

It levels off by 10–12 lines; on 12, T-centres, X-centres, edges, wings and corners each end about 89% off their face. The 12 face centres never move (only `3R` moves them), though the best-of-60 measure counts some of them off. Building and applying one takes about 1.5 ms, so no worker is needed.

## Look

Bodies and stickers as on the Megaminx: each cell's faces inset in their own planes and hulled, the solid's edges rounded. The Gigaminx's stickers are small, and the photos show thin black borders: 0.7 mm from a cut line to a sticker, sticker corners rounded 0.9 mm (0.5 mm on corners, wings and X-centres), 0.3 mm gaps. `tests/gigaminx/mesh.test.ts` ray-casts every sticker: the flat black border is the same on every side (0.25 mm, ± 0.06), except along the middle edge's 1.9 mm tip, which the sticker's sides close off before they reach it. Size: about 95 mm across, a face inradius of 47 mm (a speedcubing.org listing gives a 39–40 mm edge; not opened, so a guess).

## Guesses and limits

- Both depths are fitted to two different stickered puzzles (Cube4U, and the unnamed one in E/F) and checked on a stickerless YuXin; makers may differ a little. No photo of a current ShengShou or MF8 face-on was found.
- Size, sticker margins, radii, bevels and colour shades are chosen to look like the photos, not measured.
- The five lower-ring face names are the Megaminx tab's choice.
- Centres are part of their layers, as on the Megaminx tab; on the real puzzle they are fixed to the core, which gives the same states.
