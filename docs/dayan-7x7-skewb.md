# DaYan 7x7 Skewb ("Seven Cube")

`?puzzle=dayan-7x7-skewb`. Code in `src/dayan7skewb/`: the Elite Skewb's engine (flat-cut convex cells, an
orientation per piece, no blocking) with five cuts on every body diagonal instead of three.

## Sources

- TwistyPuzzles museum, "Seven cube" (pkey 6855): inventor Daqing Bao, DaYan, 2018, 59 mm, 133 g, "the
  Compy Skewb plus trivial tips"; also called "Professor Skewb" and "4-Axis 7x7 Skewb seven cube". Photos
  `06855-01…06.jpg` (`mus01` black body, near a corner; `mus03` clear body; `mus05` the box, which reads
  "4 axes 7-rank cube").
  <https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=6855>
- Its predecessor, Tom van der Zanden's Compy Skewb (pkey 1686, 2010): "looks like a cubic Elite Skewb but it
  only has four logical layers. The tips do not turn on their own, they are linked to the internal Skewb."
  The Compy Cube is a shallower-cut Dino Cube.
  <https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=1686>
- TheCubicle listing: "a cubic, 7 layered puzzle with diagonal cuts", the highest-order Skewb variant in
  production. Its two product photos came from `…/products/dayan-7x7-skewb.json` (`shop1` stickerless,
  near a corner, 900 × 601).
  <https://www.thecubicle.com/products/dayan-7x7-skewb>
- Rob's Puzzle Page, via a search result: the small corners on DaYan's version are trivial and rotate freely.
- Tony Fisher's unboxing "Professor Skewb AKA Dayan 4-Axis 7x7 Skewb puzzle"
  (<https://www.youtube.com/watch?v=14tFhNZXnZQ>, 1920 × 1080, 2:12): hand-held, never face-on; frames
  near 1:48 show a turn half way (a red cap lifted off a yellow lower part). Not used in the fit.
- Note: "7x7 Skewb" is also what reviewers call the MF8 Elite Skewb (seven strips on a face); this is a
  different puzzle (five cuts per axis, free tips).

The photos are not in the repository (`dev-assets/dayan-7x7-skewb/photos/` is ignored). No face-on photo
or video frame turned up, so the fit uses three near-corner views (see Layover).

## Geometry

The cube is `[-1, 1]³`. Every body diagonal `d = (±1, ±1, ±1)` carries the planes `d·x = 0, ±COMPY, ±TIP`,
with `COMPY = 4/3` and `TIP = 8/3` (`config.ts`). On a face the grooves are lines `x ± y = ±(COMPY−1), ±1,
±(TIP−1)`, which is `±1/3, ±1, ±5/3`: an even 2/3 pitch, seven strips across (the "7x7").

| Cut | Plane | What it is |
| --- | --- | --- |
| centre | `s = 0` | the Skewb's own cut |
| Compy | `s = ±4/3` | the Compy Cube's shallow corner turn |
| tip | `s = ±8/3` | frees the corner tips: "trivial tips, turning independently" |

(`s` is the dot product with the corner's vertex, 3 at the vertex.) That is six layers per diagonal; the
vendors' "7" is the seven strips on a face. The cube is doctrinaire: no turn is ever blocked.

| Piece | Count | Stickers |
| --- | --- | --- |
| tip | 8 | 3 (the small triangle in each corner of a face) |
| corner | 8 | 3 (the diamond beside the tip on each face) |
| edge (two per cube edge) | 24 | 2 (triangles) |
| centre | 6 | 1 |
| bar (beside the centre) | 24 | 1 |
| square (between two bars) | 24 | 1 |
| hidden core | 8 | 0 |

102 pieces, 150 stickers, 25 on a face (13 diamonds, 12 triangles), checked against the photos by counting.

### How the numbers were found

1. Rectifying the three faces of `mus01` gave a groove pattern with a pitch of about 0.62–0.69 half-edges
   (not the Elite Skewb's 0.5) and no groove through the face centre (so no Dino cut, `s = 1`).
2. `tools/dayan-7x7-skewb/fit_lines.py` fits the three groove positions, the borders and a pinhole camera to
   a photo with the face pattern free. `fit_shop.py` does the same on the shop's stickerless photo by
   correlating the model's gaps with the photo's gap map.

   | Photo | inner | middle | outer | inner : middle : outer |
   | --- | --- | --- | --- | --- |
   | `mus01` black body | 0.339 | 0.986 | 1.608 | 0.344 : 1 : 1.631 |
   | `mus03` clear body | 0.333 | 0.976 | 1.612 | 0.341 : 1 : 1.652 |
   | shop, stickerless | 0.338 | 0.990 | 1.633 | 0.341 : 1 : 1.650 |
   | model | 0.333 | 1 | 1.667 | 0.333 : 1 : 1.667 |

   All three put the middle groove 1–2.5 % inside 1 and the outer one 2–3.5 % inside 5/3: a common scale
   of about 0.98 (the camera model, and the cube's rounded edges). Relative to the middle groove the
   ratios agree with the model within 3 % on all three photos, so the values were not moved.
3. A pitch of 0.5 (Elite) or 0.8 scores clearly worse on the same fit (Dice 0.62 and 0.73 on `mus01`, 0.68
   and 0.75 on `mus03`, against 0.80 and 0.82 for the app's lines).
4. **The photos cannot confirm the tip cut by Dice.** A model with no outer groove (the corner triangles
   merged into their neighbours) scores 0.808 against the app's 0.804 on `mus01` and 0.818 against 0.816 on
   `mus03`; the triangles are too small to count. The tip cut rests on the corner triangles being
   visible in every photo, on the museum's description ("trivial tips"), and weakly on the shop photo's gap
   correlation (0.575 with the outer groove, 0.551 without).

### What is a guess

- **The depth of the Compy cut.** `COMPY = 4/3` and `COMPY = 2/3` leave exactly the same pattern on every
  solved face (inner and outer grooves meet at the same points on the cube's edges either way), so photos
  of the solved outside cannot tell them apart. 4/3 was chosen because the Compy Cube is a *shallower* cut
  Dino Cube and the Dino cut is `s = 1`, so `COMPY > 1`; it also puts the cuts evenly (`0, 4/3, 8/3`)
  with `COMPY + TIP = 4`. Any turn other than the half turn would decide it, and the cap in Tony Fisher's
  frame near 1:48 is such a turn, but it was not measured. With 4/3 the Compy cap is a corner piece
  reaching 5/6 of the way along each of its three edges; with 2/3 it would swallow all three edges out of
  the corner and be a much bigger piece.
- **The tip depth.** `TIP = 8/3` is the value that puts the outer groove at 5/3 (corner triangles with legs
  1/3). The fits put that groove about 3 % inside, and the two worst sticker families (edge 0.62–0.65, tip
  0.57–0.60) are the ones it bounds. A high-resolution frame showing whether the inner and outer grooves
  meet at one point on a cube edge would settle it: if they meet, 8/3 stands; a step would mean TIP moves.
- **Which runs of layers can turn on their own.** All six contiguous runs are legal geometrically and the
  engine allows them; the real mechanism may only offer some (the museum says the Compy Skewb's tips are
  linked to the Skewb, and this one's are not).
- **Sticker borders** are fitted (below), the corner radii and the edge rounding are copied from the Elite
  Skewb.

## Turns and notation

A corner turns a third of a revolution about its body diagonal. Layers from the vertex: **1** the tip
(`s > 8/3`), **2** the ring (`4/3 < s < 8/3`), **3** the thick layer (`0 < s < 4/3`). A number in front of
the corner picks the layers that turn:

| Written | Layers | `s` | Buttons |
| --- | --- | --- | --- |
| `UFR` (or `1-3UFR`) | 1-3 | `s > 0` | Half (the Skewb turn) |
| `1-2UFR` | 1-2 | `s > 4/3` | Compy |
| `3UFR` | 3 | `0 < s < 4/3` | Layer |
| `2UFR` | 2 | `4/3 < s < 8/3` | Ring |
| `ufr` (or `1UFR`) | 1 | `s > 8/3` | Tip |
| `2-3UFR` | 2-3 | `0 < s < 8/3` | (typed only) |

`'` is counter-clockwise, `UFR2` is `UFR'`, `(…)3` repeats, `[X, Y]` is `X Y X' Y'`. There is no fixed core, so
`UFR DBL'` turns the whole cube and "solved" ignores how the cube is held. Keys: `1`–`8` half, `Q`–`I` Compy,
`A`–`K` tip, `Z`–`,` thick layer (Shift reverses).

The panel's three-cycles (`Square`, `Edge`, `Bar`, `Centre`) were found by searching commutators of
commutators on the engine itself; `tests/dayan7skewb/engine.test.ts` checks that each moves exactly three
pieces of one kind. No pure 3-cycle of tips or corners turned up in that search.

## Stickers

Fitted to `mus01` (grid search of border and corner radius with the camera refitted each time,
`fit_margins.py`; the Dice is flat within 0.01 over the whole grid, and `mus03`'s free fit gives a thinner
0.7 mm / 1.05 mm, so these are not tight): 0.9 mm of black beside every cut, 1.8 mm
beside the cube's edge, corner radius 1.5 mm (1 mm on the triangles). The edge rounding is as on the Elite
Skewb, which leaves the same 0.25 mm of flat plastic on every side of every sticker
(`tests/dayan7skewb/mesh.test.ts`).

## Scramble

60 random turns from solved, every one listed and played, never about the same diagonal twice running,
across all six depths and both directions. `tools/dayan-7x7-skewb/mixing.py` measures the distance from
uniform of where three pieces of each orbit sit after n turns: under 2 % at 20 turns, under 0.1 % at 40,
none left at 60 (`python tools/dayan-7x7-skewb/mixing.py`). A seeded scramble is deterministic, replays
from its own text and undoes to solved (`tests/dayan7skewb/engine.test.ts`).

## Layover

There is no face-on photo of this puzzle, so the final meshes are rendered through pinhole cameras fitted
to three near-corner photos (`export.gen.ts` → `fit.py` / `fit_shop.py` → `render.gen.ts` →
`layover.py`; only the camera is fitted, the cuts are the app's). Sheet:
`fit-out/dayan-7x7-skewb/layover-sheet.png`.

| Photo | Measure | Result |
| --- | --- | --- |
| `museum-black` (350 px, ×3) | sticker Dice, whole pattern | **0.803** |
| | pooled diamonds (centre, bar, square, corner) / pooled triangles (tip, edge) | **0.853** / 0.659 |
| | by family (mean of single stickers) | centre 0.89, bar 0.88, square 0.81, corner 0.80, edge 0.65, tip 0.57 |
| `museum-clear` (350 px, ×3) | sticker Dice, whole pattern | **0.804** |
| | pooled diamonds / pooled triangles | **0.849** / 0.639 |
| | by family | centre 0.84, bar 0.86, square 0.81, corner 0.81, edge 0.62, tip 0.60 |
| `cubicle-stickerless` | gap correlation (app's cuts, camera only) | 0.617 (0.653 with the pitch free) |
| | model gaps on a photographed gap / photographed gaps explained | 50 % / 73 % |
| perturbed | groove pitch 0.5 / 0.8 instead of 1/3, 1, 5/3 | 0.62 / 0.73 (`mus01`), 0.68 / 0.75 (`mus03`) |

**The whole-pattern Dice does not reach the playbook's 0.85 on either photo; the diamonds (13 of the 25
stickers on a face) do, narrowly.** What limits it:

- The two worst families are the small triangles beside the cube's rounded edges (edge 0.62–0.65, tip
  0.57–0.60). Their shape depends on the edge rounding and on where the outer groove really lies, neither of
  which the photos pin down; a grid over the sticker borders and corner radii (`fit_margins.py`) moves the
  triangle Dice by under 0.03.
- Per-face shift and shear (`fit_faces.py`) lifts `mus01` only to 0.831, so it is not just registration.
- The photos are 350 px wide, so the black grooves are 2–3 px; the mask's own threshold moves the Dice by
  0.05–0.09 (0.95 and 0.91 between reasonable thresholds).
- Both museum photos are corner views at an angle, not face-on, and are the only sticker photos found.
  A face-on photo or a video frame would make this a much sharper test.

## Known limits

- The Compy depth (4/3 or 2/3) and the tip depth are not settled by any photo; see above.
- Layover Dice 0.80 on both sticker photos (0.85 for the diamonds alone), below the 0.85 target.
- The edge rounding of the cube and the sticker corner radii are the Elite Skewb's.
- The real puzzle is reported to catch and pop; the model is idealised.

## Tools

```
npx vitest run -c tools/dayan-7x7-skewb/vitest.config.ts favicon       # public/favicons/dayan-7x7-skewb.svg
npx vitest run -c tools/dayan-7x7-skewb/vitest.config.ts export render # sticker outlines, final-mesh renders
python tools/dayan-7x7-skewb/fit.py ; python tools/dayan-7x7-skewb/fit_shop.py
python tools/dayan-7x7-skewb/layover.py                                # fit-out/dayan-7x7-skewb/
python tools/dayan-7x7-skewb/mixing.py
```
