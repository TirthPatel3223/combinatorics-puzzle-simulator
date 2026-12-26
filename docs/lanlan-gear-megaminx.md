# LanLan Gear Megaminx

`?puzzle=lanlan-gear-megaminx` · code `src/gearmegaminx/` · tools `tools/gearmegaminx/` · tests `tests/gearmegaminx/`

Despite the name it is not a Megaminx. It is Oskar van Deventer's Gear Cube mechanism (six faces that turn 180° at a
time, geared edges) inside a dodecahedron, made by Runchuan Lan for LanLan in 2012. The museum calls it "Gear
Dodecahedron" (pkey 3649) and shows two versions. TheCubicle sells the one with more stickers, 7 on each face, and that
is the one modelled.

## Shape

- The inscribed cube is [-1, 1]³. Each of the six turning axes comes out through the middle of a dodecahedron edge.
- 8 corners (3 stickers each), 6 centres (2), 12 edge bases (3) and 12 six-toothed cogs (1, the "suns"): 84 stickers.
- A face carries one cog, two corner tiles with two teeth, the rectangle of a centre, the bracket of an edge base and
  two small tiles that belong to two other edge bases.
- Round each turning axis runs a ring of 20 teeth. The corners carry some of them and the brackets the rest.
- Every cut is a cone through the centre. The numbers are `CUTS` in `src/gearmegaminx/config.ts`, fitted to TheCubicle's
  solved photo.

## Mechanism

The engine is `src/gear3`. A face turns 180°, the slice behind it 90°, and the four cogs of that slice roll 300°.
Twelve half turns bring a face back. A cog's axis is not square to its face, so a cog that is turned stands proud and
the outline changes, as on the real puzzle.

How the ratio and the direction were checked:

- With the cogs rolling 300° the solids never overlap at the 12 poses tested. Rolling -300°, 0°, 180°, 240° or 360°
  drives teeth through teeth.
- `R4 U2 R4' U2'` swaps opposite edges and has order 2; `(R2 U2)3` moves no corner.
- kewbz-8.jpg shows a scrambled puzzle part way through a turn. All 29 stickers read off it fit a single position
  (up to one twin that looks the same there): solved, U2, then about 35 % of an R2. The outer layer stands at 61.8° and
  the slice at 32.0°, a ratio of 1.93 (2 expected). The cogs fit best 36° to 42° past a tooth; this engine
  gives 45°, the opposite direction would give 15°.

There are 165,888 states apart from turning the whole puzzle and from how the centres stand, 1,327,104 with the centres.

## Layover

Final meshes through fitted cameras, `tools/gearmegaminx/layover.py` and `turned.py`; sheets in `fit-out/gearmegaminx/`
(not in git). "Front" counts only the faces seen within 60° of straight on. A family score counts photo pixels only
near that family's own stickers, so it runs higher than the whole-puzzle score.

| Photo | Used for the shape? | All faces | Front | Corner | Centre | Edge base | Cog |
|---|---|---|---|---|---|---|---|
| cubicle-1 | yes | 0.866 | 0.908 | 0.926 | 0.951 | 0.840 | 0.903 |
| museum-1 | no | 0.830 | 0.901 | 0.912 | 0.943 | 0.860 | 0.936 |
| kewbz-8, mid-turn | no | 0.848 | 0.860 | 0.913 | 0.910 | 0.812 | 0.903 |
| kewbz-7 | no | 0.801 | 0.839 | 0.905 | 0.897 | 0.881 | 0.923 |
| kewbz-6 | no | 0.726 | 0.815 | 0.874 | 0.958 | 0.829 | 0.895 |
| kewbz-4 | no | 0.768 | 0.806 | 0.869 | 0.893 | 0.826 | 0.883 |
| kewbz-3 | no | 0.762 | 0.791 | 0.865 | 0.874 | 0.764 | 0.842 |

- Over all faces only cubicle-1 reaches 0.85. On museum-1 the pale stickers on the two steepest faces are not
  recognised as stickers by the photo mask.
- In kewbz-3, 4, 6 and 7 one camera cannot fit all faces; the layers look slightly turned against each other.
- Wrong on purpose, front score on cubicle-1 / museum-1: ring and bodies moved by 0.03: 0.843 / 0.824; cog hub 0.03
  smaller and teeth 0.03 longer: 0.887 / 0.880 (right model: 0.908 / 0.901). The cameras were not refitted.

## Scramble

Twenty random turns from solved, all listed and played. A draw that leaves more than 5 of the 38 bodies joined, or more
than 3 of the 6 pieces of one colour together, is drawn again. Over 1000 seeds, neighbours still together: corner and
edge base 9.8 %, cog and corner 3.4 %, centre and edge base 3.5 %, cog and its own base 16.5 % (one in six is chance).
Largest chunk 2.2 bodies on average, 5 at most.

## Guesses and limits

- Colours follow the run in kewbz's photos 1-5, 7 and 8. Lilac was not visible and is placed by elimination.
  TheCubicle's and the museum's photos show other arrangements that cannot be completed from the pictures.
- Everything hidden (core, undersides of the cogs, plates under them) is made up.
- Weight differs by source: 200 g (museum), 136 g (kewbz), 144 g (TheCubicle).
- There is no solver ladder.

## Photo sources

- cubicle-1, 2: thecubicle.com, product "LanLan Gear Megaminx"
- museum-1 to 6: twistypuzzles.com museum, pkey 3649 (`/museum/large/03649-0k.jpg`)
- kewbz-1 to 8: kewbz.co.uk, `/products/lanlan-gear-megaminx`
