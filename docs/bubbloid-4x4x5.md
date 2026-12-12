# Carl's Bubbloid 4×4×5

Notes, geometry, scramble analysis and verification status for `?puzzle=carls-bubbloid-4x4x5`
(`src/bubbloid4x4x5/`, `tools/bubbloid445/`, `tests/bubbloid4x4x5/`). It is the sibling of the
[5×5×4](bubbloid-5x5x4.md): same maker, same cut, a different box.

**Status: the model is derived from the puzzle's mechanism and passes every numeric check, but it has
NOT yet been laid over a photograph of a real 4×4×5.** See "Still to verify" at the end.

## The puzzle

- Carl N. Hoff's Bubbloid 122 (2012 prototype), mass-produced by Calvin's Puzzle from July 2016 as
  "Bubbloid 4×4×5" in black, white and blue bodies, then as a V2 with a sturdier mechanism. It is a
  shape-preserving, corner-turning cuboid: only the eight corners turn, by 120°, and it never jumbles or
  blocks.
- Two square 4×4 faces and four 4×5 faces. Along a short edge you see four pieces, along a long edge five.
- Carl's three-digit numbering counts the pieces that neighbouring corners share along each of the three
  edge directions. The 5×5×4 is 112; the 4×4×5 is 122: one shared piece along each 5-edge, two along each
  4-edge.

Sources (all read through search results only; the museum and shop pages themselves were not opened, see
the end):

- [TwistyPuzzles museum #3326](https://twistypuzzles.com/museum/museum_showitem.php?pkey=3326): the entry
  for this puzzle (designer, year, "a Compy Cube redesigned to be a puzzle with a multi-origin core").
- [TheCubicle product page](https://www.thecubicle.com/products/carls-bubbloid-4x4x5) and its
  [V2](https://www.thecubicle.com/products/carls-bubbloid-4x4x5-v2).

## Geometry

Units: `d`, the width of one middle edge piece. Same cut as the 5×5×4.

- Each corner turns about the body diagonal of its own cube of side **S = 2(1+√2) ≈ 4.828**, flush in that
  corner of the box, and carries everything inside the ball of radius **2+√2** around the box vertex.
- The box is **S × (S+1) × S** (x, y, z), with the long axis vertical. In the 5×5×4 two directions are
  S+1 and the cubes of neighbouring corners only overlap in those; here only y is S+1, so the four top
  corners all sit in the *same* cube (centre `(0, ½, 0)`) and turn about its four diagonals, and the four
  bottom corners share the cube centred at `(0, −½, 0)`: two turning centres instead of four.
- Consequences, all derived rather than assumed: neighbouring balls overlap by 2 along a 4-edge and by 1
  along a 5-edge (so "122"); the balls cover the whole 4×4 face except its centre point, where the four
  arcs meet; the core shows only as a diamond in the middle of each 4×5 face.

How the pieces were derived (the 5×5×4's trick of "box cut by the eight vertex balls" does not work here,
because a turn also carries the cut spheres through the shared cube, whose interior corners at
`y = ±(H − S)` become cut centres):

1. `tools/bubbloid445/model.py` follows every sample point of the box through every placement the turns
   can give it (98 placements) and hashes what happens to it. Points with equal hashes can never be
   separated. 53 classes: 52 moving pieces and one fixed core. No class is hidden inside the box.
2. `minimal.py` finds, for each class, the fewest cut spheres (from the ones the turns generate) that
   reproduce it exactly: at most 4 per piece, 8 for the core.
3. `gen_pieces.py` groups the classes into congruent shapes using the turns' own rotations plus the box's,
   checks that each piece's stickers land on the faces its slot touches, and writes
   `src/bubbloid4x4x5/pieceData.ts`.
4. `tests/bubbloid4x4x5/engine.test.ts` re-derives the partition in TypeScript, independently of the
   Python (every point of 3000 random samples and every piece's representative follows every turn
   sequence; same piece if and only if the records are equal), and `mesh.test.ts` checks that the exact
   solids fill the box and that a piece fits its slot exactly after a scramble.

### Pieces

| Piece | Count | Stickers each | Notes |
|---|---|---|---|
| Corner | 8 | 3 | never leaves its place, only twists |
| Wing | 28 | 2 | 16 on the 4-edges of the top and bottom faces (two per edge), 12 on the vertical edges (three per edge); two orbits of 14 that mix both places |
| Inner | 16 | 2 | behind the point where two pieces of an edge meet: 8 on the 4-edges (one each), 8 on the vertical edges (two each); two orbits of 8 that mix both places |
| Core (fixed) | 1 | 4 | diamonds in the middle of the four 4×5 faces |

116 stickers: 16 on each 4×4 face, 21 on each 4×5 face. A turn moves 10 pieces: three 3-cycles (6 wings,
3 inner pieces) and a twist of its corner.

## Positions and scrambling

From the move tables (`group.py`, `order.py`), the group is the full product

    3^8 · (8!/2)^2 · (14!/2)^2 = 5 066 497 189 933 518 169 703 448 576 000 000 000 ≈ 5.1 × 10^33

counting pieces as distinct. The scramble is **200 random turns from solved**, all listed and played,
never the same corner twice running. Distance from uniform (total variation, exact, `mixing.py`):

| Turns | 20 | 60 | 120 | 160 | 200 | 300 |
|---|---|---|---|---|---|---|
| 4 of the 14 wings | 33% | 4.8% | 0.30% | 0.05% | 0.007% | ~0 |
| 4 of the 8 inner | 19% | 0.25% | ~0 | ~0 | ~0 | ~0 |
| 8 corner twists | 0.8% | ~0 | ~0 | ~0 | ~0 | ~0 |

Sticker count off their face (a coarse check, 300 seeds): mean 84 of 116 at 20 turns, 87 at 60 and beyond,
where it stays (87.5 at 600 turns).

### Useful sequences

Found by exhaustive search of short commutators over the engine's own move tables.

- `[UFR, DFR]` cycles three wings and nothing else.
- `[UFR DFR, DFR UFR]` cycles five wings.
- `[UFR, UFL]` changes 3 inner pieces and 6 wings.
- `UFR` and `UBL` (and any two corners whose balls are disjoint) commute.
- No pure 3-cycle of inner pieces turned up among commutators of up to 14 turns.

## Meshes

Four shapes, built exactly as for the 5×5×4 (manifold-3d CSG, 0.3 mm gap, rolling-ball creases,
stickers pulled in from cuts and edges). The sticker margins and piece-size unit are the 5×5×4's fitted
values and have not been re-fitted to this puzzle.

## Still to verify (not done)

The brief asked for a face-on photo overlay to judge accuracy. That has **not** been done, because no
photograph of a real 4×4×5 was available: the page fetches were refused and nothing was worked around.
The tooling is ready:

```sh
npx vitest run -c tools/bubbloid445/vitest.config.ts render      # face-on renders of F, R, U
cd tools/bubbloid445
python layover.py --selftest                                      # plumbing only: warps the render itself
python layover.py <photo> F x1,y1 x2,y2 x3,y3 x4,y4              # photo in dev-assets/bubbloid4x4x5/photos/
```

What a real photo has to confirm, because each would show that the shared-cube geometry is wrong and not
just a parameter:

1. A 4×5 face is S : S+1 ≈ 0.828 wide-to-tall.
2. On the 4×4 face the four corner arcs meet at a single point in the middle, with no centre piece.
3. Each 4×5 face has the core's diamond in the middle.
4. Five pieces along each vertical edge, four along each horizontal one.
5. The real size in millimetres (the app says `≈ 62 × 74 × 62`, estimated from the 5×5×4's unit).

The same photo fits the sticker margins (currently the 5×5×4's 1.38 mm from cuts, 3.8 mm from box edges).
