# VeryPuzzle Clover Octahedron

Tab `verypuzzle-clover-octahedron`, code in `src/cloveroctahedron`, tests in `tests/cloveroctahedron`, tools in
`tools/cloveroctahedron`.

## The puzzle

An octahedron with 120 mm edges by VeryPuzzle, designed by Leslie Le, 2017. Every edge carries two turning discs,
one near each end: 24 in all. It is the parent of the Clover Octahedron Fragmentation, which adds more cuts.

98 pieces, 176 stickers, 22 on a face:

| Piece | Count | Stickers each | Where |
| --- | --- | --- | --- |
| tip | 6 | 4 | the vertex |
| edge tip | 24 | 2 | on an edge, next to a tip |
| petal | 24 | 1 | in a corner of a face, shared by the two discs there |
| blade | 24 | 2 | on an edge, next to a lens; only its own disc carries it |
| lens | 12 | 2 | the middle of an edge, shared by its two discs |
| centre | 8 | 1 | the middle of a face; never moves |

A disc carries 8 of them: a tip, 3 edge tips, 2 petals, a blade and a lens. The museum gives the same number.

## Sources

- twistypuzzles.com museum, entry 6151: name, designer, year, 24 axes, 8 pieces a cut, jumbling only, 11 photos.
  Entry 6152 is the Fragmentation (20 pieces a cut). Entry 8117 (OctoSun, same angles) says pieces keep to three
  equators and that the family does not really scramble.
- Cubezz: 120 mm edges, 275 g, black, 3 photos. The shop photo is TheCubicle's.
- YouTube Cxh911UDoTM, a review by El rincón del Cubitero (2019): at about 6:33 a half turn lines up; from about
  7:39 to 7:56 a disc stops part way and the neighbour that shares a petal with it turns, which is the 94.5° stop.

## Geometry

Units: centre to vertex is 1. A disc's axis lies in the plane of its edge, 22.5° from the vertex. Its cut is a
cone about that axis with half angle 0.5832 rad (33.4°) and its tip 0.14 out from the centre. These are the
Fragmentation's constants. Fitting the grooves on photos of this puzzle, with all three free, gave:

| Photo | Tilt | Half angle | Tip |
| --- | --- | --- | --- |
| Cubezz 1 and 3 together | 22.52° | 0.5837 | 0.1403 |
| Museum 1 | 22.54° | 0.5888 | 0.1459 |
| YouTube 0:05 | 22.74° | 0.5797 | 0.1375 |
| TheCubicle (small picture) | 22.36° | 0.5681 | 0.1241 |

Layover: the built meshes are drawn through each photo's camera, and the stickers compared (Dice). The controls
are the same model with one constant wrong and the same cameras. `fit.py layover` prints a sum over the vertices
of each mesh, which shows that every control really was a different model.

| Photo | Model | Cone 0.566 (-3 %) | Cone 0.600 (+3 %) | Tip 0.155 (+11 %) |
| --- | --- | --- | --- | --- |
| Cubezz 1 | 0.942 | 0.897 | 0.896 | 0.908 |
| Cubezz 3 | 0.936 | 0.894 | 0.894 | 0.905 |
| Museum 1 | 0.941 | 0.903 | 0.897 | 0.915 |
| TheCubicle | 0.943 | 0.895 | 0.896 | 0.906 |
| YouTube 0:05 | 0.935 | 0.887 | 0.885 | 0.900 |

The cameras were fitted with the model's own constants, which favours the model a little. By kind of piece the
large stickers reach 0.94 to 0.97 and the small ones (tip, edge tip, lens) 0.77 to 0.89: there the border is a
large part of the sticker.

Guesses: how deep the pieces go (a ball of radius 0.45 inside; no photo shows it), and the sticker border of
1.2 mm, between the 1.0 that the sharpest photo asks for and the 1.3 of the others.

## Turning

From solved every turn changes the shape, and a disc stops at 94.5°, 180° and 265.5°:

- 180° leaves the two neighbours on the same equator free and blocks the two beside it.
- 94.5° leaves one of the two beside it free and blocks the other three neighbours. So the puzzle jumbles.

Jumbled states have more stops (85.5°, 170.9°, 189.1°, 274.5° are common). Orientations are exact and shared, so
turns that should meet do meet. A disc turns only if no piece crosses its cut; the tests turn the solids to check it, free discs and blocked ones.

Notation: `UF` is the disc on the edge from U to F, near U, turned 180°. `UF'` is the same anticlockwise. `UF+`
and `UF-` go to the next stop, `UF2+` to the second. `(UF FU) X 3` repeats.

## What can move

Only half turns along an equator were found to trade pieces and come back to the octahedron:

- Swap, `UR UL UR LU UL LU`: moves 2 tips, 4 edge tips and 2 lenses.
- Vertex cycle, `RU UR RU RF FR RF RU UR RU RF FR RF`: moves 3 tips.

Both came from `search.gen.ts`; they are not published algorithms. Tips reach all six vertices, lenses stay on
their equator. In the octahedron petals, blades and centres were always at home, as the museum and the reviewer
say. `reach.gen.ts` shows that a petal alone, with nothing in its way, could cross its vertex, but the others are in its
way: `deep.gen.ts` went through every shape that these sets of discs can reach, and no route back to the octahedron
trades a petal: the four discs of a vertex; the eight round an equator; both discs of the five edges of two faces
side by side; the eight of two vertices; the twelve of three. (With `UR UL LU RU` it finds the swap, and a vertex cycle of 8
turns that takes six edge tips along, so it does find what is there.) All 24 discs at once are too many to go through.

A blade is in one disc only and never gets inside another (`blades.gen.ts`), so it can never trade places at all.

## Scramble

16 or more swaps spread over the puzzle, until at most 20 % of the tips, edge tips and lenses are at home, then a
jumbling walk (`jumbleWalk`), the best of 6. It is made in a worker, one ahead. Over 60 seeds:

- 137 to 340 turns, mean 201; the walk is 41 to 100 of them. 135 to 380 ms, mean 224.
- At home before the walk: tips 12 %, edge tips 16 %, lenses 20 %.
- At home at the end: tips 0, edge tips 0, lenses 6 %, petals 14 %, blades 50 %, centres 100 %.
- Neighbours still together: tip and edge tip 5 %, edge tip and petal 10 %, blade and lens 11 %, petal and centre
  14 %, petal and blade 50 %, blade and centre 50 %.
- On the calmest side 50 to 73 % of the stickers are on pieces out of shape, mean 63 %. All 60 ends differ.

Half of the blades at home is the most this puzzle allows. A turned blade leaves the other discs of its ring clear at
180°, or one of the two discs beside it at 94.5° or 265.5°, never both kinds; and of two overlapping discs that are turned, the
later one needs the earlier one's blade out of its way. `bound.py` solves that exactly: at most 12 blades of 24. Every scramble
ends there. In 870 more walks, petals still beside their blade never went below 50 % either.

## Tools

`python tools/cloveroctahedron/fit.py fit [photos]` fits cameras and constants, `... layover [photos]` compares.
`CONE`, `APEX` and `MARGIN` replace a constant for a control, `TAG` names its output. The others run with
`npx vitest run --disable-console-intercept -c tools/cloveroctahedron/vitest.config.ts <name>`: `render`,
`favicon`, `mixing`, `search`, `reach`, `deep`, `blades`. That config turns vitest's cache on disk off: the cache does not see the
variables and gave three controls the same meshes.
