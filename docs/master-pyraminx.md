# Master Pyraminx

A corner-turning tetrahedron with four layers at every corner: tip, second layer, third layer and the face slab opposite. The simulator lives in `src/masterpyraminx/`, the tab is `?puzzle=master-pyraminx`.

**Which puzzle.** The flat-faced, black, stickered Master Pyraminx made by ShengShou, QiYi and LeFun. It is *not* Meffert's pillowed Master Pyraminx ([Twisty Puzzles](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=4257)), which has the same idea in a bulged shape, and not the three-layer [Pyraminx](pyraminx.md) or the five-layer Professor Pyraminx.

## Settled

| fact | source |
|---|---|
| 4 tips, 4 axial pieces, 6 midges, 12 wings, 4 centres; 64 stickers, 16 per face | [Wikipedia](https://en.wikipedia.org/wiki/Pyraminx) (piece counts); counted on the photos; `tests/masterpyraminx/engine.test.ts` |
| Turns: the tip, two layers or three layers from any corner, by thirds. Notation `u`, `U`, `Uw` | [Ruwix](https://ruwix.com/twisty-puzzles/pyraminx-triangle-rubiks-cube/master-pyraminx/), [csTimer](https://github.com/cs0x7f/cstimer) (`src/js/scramble/pyraminx.js`, `mpyr`) |
| Cuts at exactly 1/4, 1/2 and 3/4 of the altitude | fitted to photos, below |
| 2,681,795,837,952,000 positions without the tips, times 81 with them | Wikipedia gives about 2.68 × 10¹⁵; the engine's move group has exactly this order (Schreier–Sims, in the tests) |
| Colour handedness: yellow, green, blue clockwise round a corner | a solved-puzzle photo, the same handedness as the WCA Pyraminx scheme (F green, D yellow, L red, R blue) used here |

## Guesses

- **Size**: about 108 mm along an edge, from a shop listing of the [QiYi Master Pyraminx](https://ca.dailypuzzles.com.au/products/qiyi-master-pyraminx-4x4-speed-cube). It only sets the millimetre scale of the margins.
- **Edge and vertex radius** (1.7 and 2.2 mm), the gap between pieces and the bevels are chosen by eye. The edge radius is small enough that the fitted stickers stay on the flat of the face.
- **Designer and date.** Ruwix says it was first conceived in 2002, that the designer made a handful in 2006, and that ShengShou had mass-produced it by 2016. Who the designer was is not confirmed by a source I could rely on.
- **Inside.** The mechanism is not modelled: the faces seen mid-turn are flat black cuts.

## Frame

As for the Pyraminx: vertex U on top, L front left, R front right, B at the back; face D underneath and F facing the viewer. The model's unit is the inradius: a face plane is `n·x = 1`, a vertex is 3 from the centre, the altitude is 4.

## Geometry

Three parallel cuts under each vertex leave 34 convex cells: 4 tips, 4 axial pieces, 6 midges, 12 wings, 4 centres and 4 hidden core pieces. The engine builds only this arrangement: moving the cuts off the exact quarters creates slivers, which it rejects.

**Fit.** `tools/master-pyraminx/register.py` fits a pinhole camera to each photo's outer outline only (the outline of a tetrahedron with rounded edges) and flattens each face to an equilateral triangle. `fit.py` then fits seven numbers (three cut depths, margin from a cut, margin from the outer edge, two sticker corner radii) to the sticker masks of two photos. Each face may shift by up to 2.5% of its side and scale by up to 2%, because three corners alone do not fix the tilt of a face-on view.

With the depths free they come out at **0.261, 0.503 and 0.746**. Exact quarters score higher over all the photos (0.916 against 0.912) and each depth has a sharp peak, in mean Dice over the same faces:

| cut | −0.02 | at the quarter | +0.02 |
|---|---|---|---|
| first (0.25) | 0.897 (0.23) | **0.916** | 0.886 (0.27) |
| second (0.50) | 0.874 (0.48) | **0.916** | 0.851 (0.52) |
| third (0.75) | 0.848 (0.73) | **0.916** | 0.820 (0.77) |

| constant (`config.ts`) | value | fitted |
|---|---|---|
| sticker margin from a cut | 1.85 mm | 1.85 mm |
| sticker margin from the solid's sharp edge | 2.5 mm | 2.46 mm |
| sticker corner radius | 1.6 mm (at a vertex 1.7) | 1.63 (1.74) mm |

## Layover of the final meshes

`tools/master-pyraminx/export.gen.ts` writes the app's final meshes; `layover.py` fits the camera to the model's *own* outline so that it matches the photo's, renders through it, and compares sticker masks on each flattened face. Sheets (`photo | render | blend | outlines`) go to `fit-out/master-pyraminx/`.

| photo | puzzle, source | faces: Dice (outline registration alone → after shift and scale) | used to fit |
|---|---|---|---|
| shengshou_face | ShengShou, TheCubicle | 0.751 → 0.940 | yes |
| hydradix_edge | maker unknown, Hydradix (Commons, CC BY-SA 4.0) | 0.929 → 0.951, 0.933 → 0.946 | yes |
| qiyi_a | QiYi, TheCubicle | 0.890 → 0.905, 0.898 → 0.906 | no |
| qiyi_b | QiYi, TheCubicle | 0.899 → 0.907, 0.899 → 0.910 | no |
| lefun | LeFun, TheCubicle | 0.902 → 0.918, 0.912 → 0.917 | no |
| white_face | white body, Lpele (Commons, CC BY-SA 4.0) | 0.831 → 0.907 | no |

Over these ten faces: mean **0.921**, worst **0.905** (before the shift and scale: 0.884, worst 0.751). Every face has 16 separate stickers in model and photo. The seven faces of photos not used to fit all score 0.905 or more.

Per family, mean over the ten faces (and range): tips 0.920 (0.84–0.94), axial 0.910 (0.87–0.96), midges 0.915 (0.87–0.97), wings 0.929 (0.89–0.95), centres 0.939 (0.90–0.97).

**Control.** With every sticker shrunk by 7% the mean falls to 0.888 (worst 0.860). Grown by 7% it is 0.919 (worst 0.881), so the measure hardly penalises stickers that are too big; the depth sweep above is the sharper test.

**Excluded: hydradix_corner**, a corner-on view of a solved puzzle (0.64, 0.24, 0.71). Two things are wrong with it. The junctions along its upper-right ridge are not in a straight line (the half-way one is a few tens of pixels off, on a 1500 px image), which no straight-edged tetrahedron can reproduce through any camera: either lens distortion or a slightly bulged puzzle. And the file is a square crop, so the lens centre is unknown, which leaves three outline corners and one vertex too few to fix the camera.

Photos are kept in the gitignored `dev-assets/master-pyraminx/photos/`.

## Moves

`v` is one of U L R B. Layers are counted from the corner: 1 is the tip.

| move | layers |
|---|---|
| `u` | 1 |
| `U` | 1–2 |
| `Uw` | 1–3 |
| `2U`, `3U` | one inner layer |

All are clockwise seen from the corner; `'` (or `2`) turns back. Brackets: `(…)n` repeats, `(…)'` inverts, `[X, Y]` is `X Y X' Y'`. The face slab is never turned alone: that is the same as a three-layer turn from the opposite corner, up to rotating the whole puzzle. Nothing blocks.

State: each piece's rotation from its solved place, as an index into the 12 rotations of the tetrahedron. It is solved when every sticker is on its own face.

Clicking a sticker turns everything from the nearest corner down to that layer, at most three layers. Keys: `U L R B` two layers, `1`–`4` tips, `5`–`8` three layers, Shift reverses.

Panel examples (effects computed on the engine): `[3U, R]` cycles three wings (6 stickers); `[3U, 3R]` moves three midges and four centres (10); `[Uw, Rw]` moves midges, wings and centres (22); `u l r b` twists the tips (12).

## Scramble

Random moves, not random-state (csTimer offers random-state for this puzzle; this simulator has no solver for it). 30 two- and three-layer turns, never repeating a turn within a run at one corner, then a random twist of each tip. All are listed and played from solved.

Over 4000 seeds, 71.9% of stickers are off their face and 83%, 91% and 75% of midges, wings and centres off their places, which is what a uniformly random position gives (71.9%; 83.3%, 91.7%, 75.0%). Those figures settle by about 20 turns (`tools/master-pyraminx/mixing.gen.ts`).

## Known limits

- The scramble is not uniform over positions, only indistinguishable from it on those measures.
- The corner-on photo could not be laid over (above), so the view down a vertex is checked only through the face and edge views.
- No logo, and no inner mechanism.
