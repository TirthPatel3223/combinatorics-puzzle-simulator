# MF8 DeCETH Cube

Deeper Cut Edge Turning Hexahedron. Designed by Grégoire Pfennig (2012), mass-produced by MF8 (2024), 63 mm.
Open it with `?puzzle=mf8-deceth-cube`. Code is in `src/deceth/`.

## Sources

- TwistyPuzzles museum entry [6782](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=6782): designer, size, weight, photos, shell-on-a-core mechanism.
- [Speedcubeshop listing](https://speedcubeshop.com/products/mf8-deceth-cube): retail photos.
- TwistyPuzzles forum: [Solving DeCETH](https://twistypuzzles.com/forum/viewtopic.php?t=39336) (jumbling, bandaging, scrambling practice) and [DeCETH finally available](https://twistypuzzles.com/forum/viewtopic.php?t=39307).
- YouTube: [zergosaur's tutorial](https://www.youtube.com/watch?v=Tk4Rd4m_Zyw) (a cube-shaped relative of the Toru), [unboxing](https://www.youtube.com/watch?v=nDdMDQcHy6Q), [Konrad's four-move jumble](https://www.youtube.com/watch?v=N_YBVY-zo8s).

## Geometry

Cube `[-1, 1]³`, `x` = right, `y` = up, `z` = front. Each of the 12 edges has one **flat** cut `e·x = 0.5`, where `e`
is the edge midpoint, e.g. `(1, 1, 0)`. For comparison the Helicopter Cube is `e·x = 1`.

On every face the cuts are the lines `x, y = ±0.5` and `x ± y = ±0.5`, which gives 21 stickers:

| Piece | Count | Stickers each |
|---|---|---|
| Corners | 8 | 3 |
| Edges | 12 | 2 |
| Centres | 6 | 1 |
| Inner triangles | 24 | 1 |
| Side (left- and right-handed) triangles | 48 | 1 |
| **Visible** | **98** | **126 stickers** |

There are also 24 hidden inner triangles, below the surface, which can block a jumbled turn.

The cut depth was fitted to four photos by trying 0.44 to 0.56: all four score best at 0.50.

## Moves

| Notation | Meaning |
|---|---|
| `UF` | The part beyond the UF cut turns 180°. |
| `UF+`, `UF-` | To the next jumble stop, clockwise or anticlockwise seen from outside the edge. |
| `UF&2` | The middle slice under UF (between it and the opposite cut). |

As long as only 180° turns are made, the cube shape is kept and no edge is ever blocked. Jumble stops from solved are at
±70.5°, ±109.5° and 180°.

## Jumbling and bandaging

A turn is allowed here only if **no piece, visible or hidden, would have to be cut**. This is stricter than the
physical puzzle, where small tips give way. For the forum's test position `FD+ FL RD UL UB BR-`:

| Source | Edges that turn |
|---|---|
| Physical MF8 DeCETH (forum report) | UR, UL, DF, FL, BR |
| pCubes simulator | 8 edges |
| Matt Galla's program | 2 edges |
| This simulator | FL, BR |

So some turns that can be forced on the real cube are refused here.

In a shape-shifted cube the gaps show the black sides of the pieces behind. The internal mechanism of the real
puzzle is not modelled, only a core ball.

## Scramble

There is no official (WCA) scramble. Solvers on the forum use 180° turns: they keep the cube shape and still reach
every position of every piece type. Jumbling scrambles are much harder and physical copies tend to lock up.

- **Scramble**: 80 or 81 random 180° turns. No edge twice running, and no `X Y X` with `X`, `Y` opposite.
  A measurement on this model showed every piece type evenly spread after about 40 turns; twice that is used. The two
  lengths give both permutation parities.
- **Jumble scramble**: the same, then 14 or more legal jumble stops and 180° turns, never leaving fewer than 3 edges
  free, so the result is shape-shifted but workable.

Every turn is listed in the panel and animated, at 100 ms or less per turn, so a scramble plays in about 9 seconds.

## Verification against photos

`tools/deceth/` overlays the app's real meshes on photos of the real puzzle (the photos are not in the repository;
`photos.json` lists them).

```bash
python -I tools/deceth/fit_photos.py PHOTO_DIR OUT_DIR
DECETH_MESH_OUT=OUT_DIR/mesh.json npx vitest run --config tools/deceth/vitest.config.ts
python -I tools/deceth/layover.py PHOTO_DIR OUT_DIR
```

| Photo | Face-on sticker Dice | Whole-cube sticker Dice (fitted camera) |
|---|---|---|
| Speedcubeshop, yellow front | 0.961 | 0.866 |
| Speedcubeshop, white front | 0.956 | 0.843 |
| Museum, yellow top | 0.943 | 0.857 |
| Museum, white top | 0.935 | 0.864 |

Every piece type scores 0.92 or more face-on, and the colours seen on the three visible faces of each photo agree
with the scheme (white opposite yellow, green opposite blue, red opposite orange).

## Not reproduced

The Greg's Puzzles and MF8 logos on two of the white stickers.
