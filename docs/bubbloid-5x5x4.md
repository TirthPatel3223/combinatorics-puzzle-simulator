# Carl's Bubbloid 5×5×4

Research notes, geometry, scramble analysis and verification for `?puzzle=carls-bubbloid-5x5x4`
(`src/bubbloid/`, `tools/bubbloid/`, `tests/bubbloid/`).

## The puzzle

- Designed by Carl N. Hoff; produced by Calvin's Puzzle. The TwistyPuzzles museum lists it as
  "Bubbloid112" (2012): about 60 × 72.4 mm and 102.7 g as first made, 62 × 74 mm and 209 g mass-produced.
- A cuboid with two square faces (white and yellow) and four slightly rectangular ones. Along a long
  edge you see five pieces, along a short edge four.
- Only the corners turn, by 120° each way. It keeps its shape: it never jumbles and no turn is ever
  blocked.
- Carl's numbering ("112", "122" for the 4×4×5, …) counts the pieces shared by neighbouring corners on
  each of the three edge directions.

Sources:

- [TwistyPuzzles museum #3488](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=3488)
  (data and photos, including one with a corner part-way through a turn)
- [Puzzle Master](https://www.puzzlemaster.ca/browse/cubepuzzle/otherrubiks/9997-carl-s-bubbloid-5x5x4-black-body) and
  [TheCubicle](https://www.thecubicle.com/products/carls-bubbloid-5x5x4) product pages (photos)
- TwistyPuzzles forum threads [20686](https://twistypuzzles.com/forum/viewtopic.php?t=20686),
  [26072](https://twistypuzzles.com/forum/viewtopic.php?t=26072),
  [26696](https://twistypuzzles.com/forum/viewtopic.php?t=26696),
  [27724](https://twistypuzzles.com/forum/viewtopic.php?t=27724) (design family, spherical cuts, assembly)
- Videos: [Carl Hoff on the numbering](https://www.youtube.com/watch?v=3odMoKOPWfc),
  [a review showing corner turns](https://www.youtube.com/watch?v=eCO5zwxA2RU)

## Geometry

Units: `d`, the width of one middle edge piece (about 12.75 mm).

- Each corner turns about the diagonal of its own cube of side **S = 2(1+√2) ≈ 4.828**.
- The box is **(S+1) × S × (S+1)**. Its eight vertices are the vertices of those eight overlapping cubes.
- Every cut is a **sphere of radius 2+√2 = S/√2**, centred on a box vertex: a turn carries what is
  inside that sphere. That radius makes the circles of two neighbouring corners tangent at the middle
  of the cube face, and reaches exactly 1 beyond half the cube's edge.
- The turn centre of a corner is `(σx/2, 0, σz/2)` for the vertex signs σ. So there are four turn
  centres, each shared by a top and a bottom corner (a "multi-origin" core).

The ratio (S+1)/S = 1.207 matches the first-made size, 72.4 / 60 = 1.207.

### Pieces

A piece is the set of points that no turn sequence can separate. Following each point through every
reachable sequence gives 61 pieces:

| Piece | Count | Stickers each | Shape |
|---|---|---|---|
| Corner | 8 | 3 | inside its vertex ball, outside the balls S away along the three edges |
| Wing | 32 | 2 | inside two balls S+1 apart on an edge line (a lens) |
| Inner edge | 20 | 2 | inside two balls S apart, outside the two balls S+2 apart |
| Core (fixed) | 1 | 6 | outside all eight vertex balls; carries the face centres |

134 stickers: 25 on each square face, 21 on each of the others. There are only four different solids,
so only four meshes are built. `tests/bubbloid/engine.test.ts` checks that this description is exactly
the partition the turns make.

## Fit to photos

The theoretical cut lines were tested against six photographed faces before any mesh was built
(`tools/bubbloid/fit.py`, one homography per face): 98–100% of cut-line points fall inside a groove.
Letting S float instead gave 4.57–4.79, with no meaningfully better fit.

Sticker margins were fitted the same way (`fit_stickers.py`): 1.38 mm from every cut, 3.8 mm from the
box edges, 0.35 mm corner radius (Dice 0.86–0.94 per face).

## Layover check

`tools/bubbloid/camera.py` fits one pinhole camera to each photo, so all visible faces must agree at
once. `render.gen.ts` renders the app's own meshes through it and `layover.py` compares.

| Photo | Silhouette IoU | Sticker Dice |
|---|---|---|
| Puzzle Master, white/blue/orange | 0.988 | 0.860 |
| Puzzle Master, green/yellow/red | 0.988 | 0.871 |
| Museum, solved | 0.986 | 0.864 |
| Museum, one corner part-way through a turn | 0.986 | 0.863 |

For the mid-turn photo the angle was solved for as well. The cut lines of a corner block repeat every
120°, and one angle in that range lines them up far better than any other (99.8% of cut points on
grooves). The sticker colours choose between the three equivalent angles: two of the block's faces
match outright, while the third looks green in the photo where the standing face is light blue
(lighting, or different stickers on that copy). The cut-line result does not depend on this choice.

The museum's copy is stickered in a different arrangement from the shop puzzle, which the app follows;
the renderer swaps colours for that photo only.

```sh
cd tools/bubbloid
python group.py && python fit_stickers.py && python camera.py
cd ../.. && npx vitest run -c tools/bubbloid/vitest.config.ts render
cd tools/bubbloid && python layover.py     # writes fit-out/bubbloid/layover-sheet.png
```

The photos are not committed; put them in `dev-assets/bubbloid/photos/` (names in the scripts).

## Positions and scrambling

A turn moves 10 pieces: three 3-cycles of edge pieces and a twist of its corner. The edge pieces fall
into two orbits of 16 wings and four orbits of 5 inner edges. Computed from the move tables
(`group.py`, `order.py`), the group is the full product:

    3^8 · (5!/2)^4 · (16!/2)^2 = 9,305,811,165,184,012,964,761,436,160,000,000,000 ≈ 9.3 × 10^36

This counts pieces as distinct; some wings carry the same two colours, so there are fewer distinct
pictures.

The scramble is **300 random turns from solved**, all listed and played, never the same corner twice
running. Because a turn moves so few pieces, short scrambles are weak. Distance from uniform (total
variation, computed exactly by `mixing.py` for pieces of one orbit):

| Turns | 20 | 60 | 120 | 180 | 240 | 300 |
|---|---|---|---|---|---|---|
| 4 wings together | 67% | 23% | 4.4% | 0.8% | 0.15% | 0.03% |
| 3 inner edges together | 31% | 2.4% | 0.06% | ~0 | ~0 | ~0 |
| 8 corner twists | 0.8% | ~0 | ~0 | ~0 | ~0 | ~0 |

The whole position is too large to measure this way, so 300 rests on these marginals.

### Useful sequences

- `[UFR, UFL]` cycles three wings and nothing else (UFR UFL UFR′ UFL′).
- `[UFR, DFR] UBR' UFR' DFR [UFR', UBR] DFR' UFR UBR DFL' DFR' UFR [DFL, DFR'] UFR' DFR DFL` cycles
  three inner edges and nothing else.

## Meshes

manifold-3d CSG: the box with rounded edges, cut by each shape's balls. Each cut is pulled half the
0.3 mm gap into its piece, which is also the radial clearance of a turning corner. Creases are rounded
with `src/render/fillet.ts`. `tests/bubbloid/mesh.test.ts` checks that the exact pieces fill the box
and that nothing interpenetrates part-way through a turn.

## Not modelled

- The hidden mechanism (core, anchoring feet, springs). The simulator reproduces what the surface does.
- Printed logos and signatures, in line with the rest of the app.
