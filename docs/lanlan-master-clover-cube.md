# LanLan Master Clover Cube

Interactive 3D simulator for the **LanLan Master Clover Cube** (Runchuan Lan / LanLan, 2021, `57 mm`,
Western BOY colours), at `?puzzle=lanlan-master-clover-cube` in the **Curvy Copter** category.

## 1. The real puzzle

| Source | What it settled |
| --- | --- |
| [TwistyPuzzles museum 8969](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=8969) | Identity: edge-turning cube, the higher-order version of Yukang Wu's 4-Leaf-Clover Cube, 57 mm. (Item 5705, "Clover Cube", is a different puzzle.) |
| [PuzzleMad, "No Need to Fear It!"](https://www.puzzlemad.co.uk/2022/02/no-need-to-fear-it.html) | Two turns per edge (inner and outer), both jumble; a jumble swap can move just four petals. |
| PeteTheGeek196, [solve](https://www.youtube.com/watch?v=cWs-br6QgM8) and [unboxing](https://www.youtube.com/watch?v=o7zTzlCshyc) | How it is scrambled: many turns of both layers, then jumble swaps in pairs, then unpaired jumbles that shift the shape. Big triangles never leave their edge. |
| Junk Cuber, [review](https://www.youtube.com/watch?v=LkILg-qGqUw) | Near face-on frames for the layover. |

## 2. Geometry

The cube is `[-1, 1]^3`. All 24 cut surfaces are **spheres centred on the 12 edge midpoints**
(`√2` from the cube centre), two per edge:

| Constant ([config.ts](../src/masterclover/config.ts)) | Value | Why |
| --- | --- | --- |
| `SMALL_RADIUS` (outer layer) | `0.70` | Fitted 0.701 to 0.706. Just under `√2/2`, where neighbouring spheres would touch; that leaves the neck joining a centre's square to its diamond. |
| `BIG_RADIUS` (wide turn) | `0.99` | Fitted 0.996 to 0.998. Just under 1, so the cut passes the cube corners (the puzzle has no corner pieces) and opposite spheres do not touch at the face centre. Legality is identical for 0.98, 0.99 and 0.997. |
| `CORE_RADIUS` | `0.40` | Inside the closest approach of the deep spheres. |

`tools/masterclover/fit.py` fits both radii to rectified photos; spheres fit clearly better than cones.

### Pieces

| Shape | Count | Stickers | Cell |
| --- | --- | --- | --- |
| tip | 12 | 2 (the big triangles) | inside the edge's small sphere |
| inner edge | 12 | none | between the two spheres of one edge |
| petal (two mirror shapes) | 48 | 1 | inside one edge's small and a neighbour's deep sphere |
| centre | 24 | 2 on one face (corner square + diamond) | inside two neighbouring deep spheres, outside both small ones |

96 moving pieces and 120 stickers (20 per face). Hidden internal cells with no surface are left out.
The inner edge's cell also has two disconnected slivers along the cube edge; no moulded part could
hold them, so they are dropped from both the mesh and the legality samples.

## 3. Turning

- **Outer** (`UF`): the tip and its four petals.
- **Wide** (`UFw`): both layers of the edge (14 pieces). `UFw UF` turns the inner ring alone.
- Each turns `180°`, or **jumbles** to `±70.53°` (`arccos 1/3`) and `±109.47°`.
- A turn is possible only if no piece straddles the sphere being turned. Legality comes from the
  geometry alone ([state.ts](../src/masterclover/state.ts)); there is no table of allowed moves.

Notation: `UF+`/`UF-` are the first jumble stop clockwise/anticlockwise, `UF2+` the second (some
shape-shifted positions offer a third), the same after `w`.

In the app a click on a triangle or petal turns the outer layer and a click on a centre turns wide.
The **Outer / Wide** switch (<kbd>W</kbd>) and **180° / Jumble** switch (<kbd>J</kbd>) choose the rest.

## 4. Scramble

180° turns alone never take a petal or centre out of an orbit of 6 positions, so a real scramble has
to jumble. [scramble.ts](../src/masterclover/scramble.ts) plays, and lists, about 170 turns:

1. 48 random 180° turns of both layers.
2. 16 **jumble blocks** (`X Y M Y' X'`, e.g. `UF- URw- FR URw+ UF+`, which swaps four petals), each in
   a random orientation with two 180° turns after it. The cube shape returns, with pieces moved across
   orbits. The blocks come from `tools/masterclover/search.gen.ts`; in their 24 orientations they
   connect all four orbits of each petal type and of the centres (tested).
3. A [jumbling walk](jumbling-scrambles.md) of up to 40 unpaired turns, never leaving fewer than 4 of the
   24 layers turnable.

## 5. Verification

- **Photo layover** ([layover.py](../tools/masterclover/layover.py)): the app's sticker meshes over four
  real faces from two cameras, after registering each photo by moving its four face corners.

  | Face | Dice, hand-picked corners | Dice, registered | Corners moved |
  | --- | --- | --- | --- |
  | product yellow | 0.851 | 0.933 | 9 px |
  | product green | 0.631 | 0.914 | 8 px |
  | product red | 0.672 | 0.908 | 13.5 px |
  | video blue | 0.822 | 0.935 | 10 px |

  Registration fits the corners to the model, so it is only evidence if a wrong model scores lower
  under the same treatment. It does:

  | Radii (outer / wide) | Mean Dice | Median per-sticker IoU |
  | --- | --- | --- |
  | **0.70 / 0.99 (used)** | **0.923** | **0.85 to 0.89** |
  | 0.67 / 0.99 | 0.872 | 0.69 to 0.76 |
  | 0.64 / 0.99 | 0.814 | 0.48 to 0.53 |
  | 0.70 / 1.04 | 0.843 | 0.73 to 0.75 |
  | 0.70 / 0.93 | 0.748 | 0.54 to 0.56 |

  The playbook's Dice pass mark of 0.85 is loose here (a 4% radius error still passes), so compare the
  per-sticker IoU too.
- **Mesh overlap** ([overlap.gen.ts](../tools/masterclover/overlap.gen.ts)): no overlap above 0.01 mm³ between moving and still pieces, mid-turn
  or at rest, over a 250-turn walk with 238 jumbles plus a whole scramble. A forced blocked turn does
  overlap, so the check can fail.
- **Engine tests** ([engine.test.ts](../tests/masterclover/engine.test.ts)): counts, layer membership, jumble stops, blocking, notation,
  picking, and scrambles that replay from their own text and undo to solved.

## 6. Known limits

- Reference photos are not in the repo (`dev-assets/master-clover/photos/` is gitignored).
- The mechanism is not modelled: pieces are the spherical-cut cells over a black core.
