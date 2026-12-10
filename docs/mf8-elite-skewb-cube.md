# MF8 Elite Skewb Cube

`?puzzle=mf8-elite-skewb-cube`. Code in `src/eliteskewb/`: flat-cut convex pieces (the Tangram engine's
cell and mesh code) with the app structure of the LanLan Mosaic Cube.

## Sources

- TwistyPuzzles museum entry: designed by Andrew Cormier (2009), mass-produced by mf8 (2018), 66 mm,
  "three cuts on all four axes … The inner cut goes through the puzzles centre":
  <https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=2004>
- TheCubicle listing, whose photo shows a real puzzle two turns from solved:
  <https://www.thecubicle.com/products/mf8-elite-skewb-cube>
- Unboxing by PeteTheGeek196 (black body, solved): <https://www.youtube.com/watch?v=D04VoJK6Ml0>
- Unboxing and disassembly by Víctor Martínez (blue body, near face-on views):
  <https://www.youtube.com/watch?v=gic9oVs9k90>
- Tutorial by twistypuzzling, which solves with slice turns on their own:
  <https://www.youtube.com/watch?v=O9-LRLOeGZ8>

The photos and video frames are not in the repository (`dev-assets/elite-skewb/photos/` is ignored).

## Geometry

The cube is `[-1, 1]³`. Each of the four body diagonals `d = (±1, ±1, ±1)` carries three flat cuts,
`d·x = -0.5`, `0` and `+0.5`. On every face their traces are lines parallel to the two face diagonals,
evenly spaced.

| Piece | Count | Stickers |
| --- | --- | --- |
| corner | 8 | 3 |
| edge (two per cube edge) | 24 | 2 |
| centre square | 6 | 1 |
| strip beside the centre | 24 | 1 |
| outer strip | 24 | 1 |
| small square | 24 | 1 |
| hidden inner cell | 46 | 0 |

156 pieces and 150 stickers, 25 on a face. The puzzle is doctrinaire: no turn is ever blocked, and it
neither jumbles nor bandages.

## Turns

Each corner turns 120° at three depths. With `s = vertex · x`, running from 3 at the turning vertex:

| Written | Carries | |
| --- | --- | --- |
| `ufr` | `s > 0.5` | the corner's outer layer |
| `2UFR` | `0 < s < 0.5` | the slice under it, alone |
| `UFR` | `s > 0` | both: the plain Skewb half turn |

The other two layers of a diagonal belong to the opposite corner. There is no fixed core, so `UFR DBL'`
turns the whole cube: "solved" and the stray-sticker count ignore how the cube is held.

## Stickers

Measured on the photos from the cut lines and from the cube's edge: 1.2 mm of black beside every cut,
2.3 mm beside the cube's edge, corner radius 1.7 mm (1 mm on the small triangles, which would
otherwise turn into dots).

The wider band at the cube's edge is its rounding, which the model reproduces: the flat of a face stops
1.95 mm inside the edge. So every sticker has the same 0.35 mm of flat plastic on every side, plus the
rounded black beyond it. `tests/eliteskewb/mesh.test.ts` measures that border on the built meshes, side
by side, for all 150 stickers.

## Fit and layover

`tools/elite-skewb/fit.py` solves one camera per photo together with the cut offset and the sticker
numbers. The three photos, each on its own, put the offset at 0.5016, 0.5023 and 0.5017, and moving it
by 0.05 either way drops every score by 0.05–0.09. The free sticker numbers (all three together) are
1.26 mm beside a cut, 2.54 mm beside the edge, radius 2.0 mm and 0.7 mm on triangles; photo by photo
they spread from 1.15–1.34, 2.1–2.8, 1.6–2.5 and 0.6–1.0. The app's values sit nearest the sharpest
picture, the face-on frame (1.30, 2.14, 1.59, 0.97).

For the layover the shape is frozen at the app's values, only the cameras are fitted, and the app's
own meshes are rendered through them:

| Photo | Sticker Dice | Single stickers, mean / worst | Median offset of a sticker's middle |
| --- | --- | --- | --- |
| near face-on frame (one face) | 0.970 | 0.920 / 0.70 | 0.2 mm |
| TheCubicle (three faces) | 0.906 | 0.854 / 0.52 | 0.7 mm |
| unboxing frame (three faces) | 0.894 | 0.836 / 0.43 | 0.8 mm |

The worst sticker in each picture is one of the small edge triangles, which are only a few pixels
across: a 1 mm slip there costs half the overlap.

The two three-quarter pictures are small (stickers a few pixels wide), which is most of the gap. The
video frame's blur tints its black gaps, so its sticker mask uses its own brightness threshold.

**A check against the real mechanism.** `read_state.py` reads the colour of all 75 stickers visible in
TheCubicle's photo and `match.gen.ts` searches turn sequences: `2UFR' 2DBL'` reproduces all 75.

```
python tools/elite-skewb/fit.py                  # free fit
python tools/elite-skewb/fit.py --cameras
python tools/elite-skewb/read_state.py
npx vitest run -c tools/elite-skewb/vitest.config.ts match
npx vitest run -c tools/elite-skewb/vitest.config.ts render
python tools/elite-skewb/layover.py              # fit-out/elite-skewb/layover-sheet.png and flat-*.png
npx vitest run -c tools/elite-skewb/vitest.config.ts favicon
```

## Scramble

No algorithms are needed: random turns reach every position. The scramble is 100 turns (any corner,
depth and direction, never the same diagonal twice running), each one animated at 45 ms and listed.
`tools/elite-skewb/mixing.py` shows three pieces of every orbit are within 0.01 % of uniform after 40
turns.

The panel's four example algorithms are pure three-cycles (squares, edges, both kinds of strip).

## Assumptions and limits

- The real mechanism's inside is not modelled: hidden cells are plain black pieces.
- The gaps between pieces run straight through the cube, so a view exactly along a cut shows thin
  slits. Left as it is by choice.
- The mf8 logo sticker on the white centre is not modelled.
- Colours follow the common Western scheme (white up, green front, red right).
- No position count is claimed.
