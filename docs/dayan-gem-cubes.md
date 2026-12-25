# DaYan Gem Cubes (I to VIII, 9 and 10)

`?puzzle=dayan-gem-1` to `?puzzle=dayan-gem-10`. One engine in `src/gem/`: a solid with flat faces is cut by
planes into convex pieces, every piece carries its own rotation, and a part turns when no piece lies across
the planes that bound it. `specs.ts` describes the ten puzzles, `config.ts` holds every free number.

| | Solid | What turns | Pieces / stickers | Jumbles |
| --- | --- | --- | --- | --- |
| I | truncated octahedron | 12 edges, 180° | 36 / 72 | yes |
| II | truncated octahedron, smaller squares cut further in | 6 squares 90°, 12 edges 180° | 66 / 126 | edges |
| III | truncated octahedron | 6 squares 90°, 8 hexagons 120° | 68 / 128 | no |
| IV | truncated octahedron | 8 hexagons and the 8 layers behind them, 120° | 80 / 128 | no |
| V | truncated octahedron | 4 shallow and 4 deep hexagons, 4 middle layers, 120° | 32 / 56 | no |
| VI | 6 octagons and 24 pentagons | 6 wheels 45°, 6 deep layers 90°, 3 slices 90° | 194 / 390 | no |
| VII | chamfered cube | 6 squares 90°, 12 hexagons 180° | 92 / 180 | hexagons |
| VIII | truncated tetrahedron | 4 hexagons, 4 tips, 4 middle layers, 120° | 38 / 68 | no |
| 9 | truncated octahedron | 12 edges, 6 middle slices, 180° | 122 / 206 | see Guesses |
| 10 | truncated octahedron | 6 squares 90°, 12 edges 180° | 36 / 72 | edges |

Pieces are the ones with stickers. The hidden cells that fill the inside are drawn but never block a turn.

## Sources

- The user's ten links, `https://www.thecubicle.com/products/dayan-gem-cube-i` … `-viii`,
  `/dayan-gem-9-cube`, `/dayan-gem-10-cube`: product photos and texts.
- TwistyPuzzles museum, pkeys 1842 (I), 1843 (II), 1817 (III, concept by Scott Bedard), 2811 (IV), 4369 (V),
  4961 (VI), 4962 (VIII), 11519 (9), 10529 (10): sizes, years, axes, photos. The pages now refuse automated
  reading, so entries were read through search results; VII's own page was not read.
- Gem VII: Ruwix's Gem 3 page and a YouTube tutorial (`a-C4srP6cxI`) for what turns and jumbles; shop listings
  for the 92 mm.
- Gem VI: PeteTheGeek196's video `W3Vq7eRKpb0` shows the shallow wheels and the deep layers turning.
- Gem 10: PuzzleMad's review (December 2022) and a TwistyPuzzles forum thread (t=38246).
- Gem 9: TheCubicle's note that all layers must be aligned before a turn.

The photos are not in the repository (`dev-assets/dayan-gem/` is ignored).

## Geometry

Units: hexagons of a truncated octahedron at `x + y + z = 3`, squares at `x = t`; (1,1,0) and (1,1,1) are not
normalised. The regular truncated octahedron has `t = 2`.

| | Faces | Cuts |
| --- | --- | --- |
| I | `t = 2` | edges `x + y = 2` |
| II | `t = 1.705` (fit) | edges `x + y = 2`, faces `x = 1` |
| III | `t = 2` | hexagons `x + y + z = 2`, faces `x = 1.5` |
| IV | `t = 2` | hexagons `x + y + z = ±2`, centre `x + y + z = 0` |
| V | `t = 1.805` (fit) | near side `x + y + z = t`, far side `−(2t − 3)`, on four axes |
| VI | octagons `x = 1.324` (fit), pentagons `(1, 1, √2−1)` | wheels `x = 1`, layers `x = √2−1`; inside a wheel the same cuts again, turned 45° |
| VII | hexagons `x + y = 2`, squares `x = 1.5` (fit) | hexagons `x + y = 1.5`, squares `x = 1.25` (both fit) |
| VIII | hexagons `x + y + z = 3`, triangles 5 the other way | 1 and 3 |
| 9 | `t = √3` | edges `x + y = ±(3 − √3)/3` |
| 10 | `t = 2` | edges `x + y = 2`, faces `x = 1`: on the outside these fall into the seams of Gem I |

Proportions without "(fit)" follow from cuts meeting in one point on the photos. The fitted ones agree
between photos to about 0.5% (`tools/gem/refit.py`: 1.702/1.708; 1.787 to 1.800 on five; 1.326/1.324; 1.505/1.503,
1.495/1.496, 1.254/1.254; 1.731/1.726 and 0.422/0.422). In V the fit put the far cut 0.03 further out than `2t − 3`, which would shave
a sliver off every square; no photo shows one, so the two are tied and `t` sits between both readings.

Borders and corner radii come from the same fit, per puzzle. A border is equal on every side of a sticker. On
Gem VI the small stickers have a narrower border (0.9 mm) than the large ones (1.3 mm), as on the photos.

## Turning

- **Stops.** Jumbling edges stop where a cut they carry lands on another cut that is then clear: 70.53° and
  109.47° from solved, and at more angles from jumbled positions. These are found from the pieces, not listed.
- **Blocking.** A part cannot turn while a stickered piece lies across its cut; the app marks the pieces in the way.
- **Gem VI.** The local cuts make a wheel look the same after every 45°, so nothing blocks and the shape never changes.
- **Notation.** Parts are named by direction: `U`, `UF`, `UFR`; `2…` is the layer behind; `Uw` a deep layer and
  `M E S` the slices of VI. `'` is anticlockwise, `UF+` / `UF-` is the next stop, `UF+2` the second.

## Scrambles

`scramble.ts` starts from solved and lists every turn. Non-jumbling puzzles get 40 to 90 random turns. The jumbling
ones get 25 whole turns, then ten of the combo `UL- FR- UF FR+ UL+` in random places (half turns alone never
move a piece out of its orbit, the combo does), then the shared `jumbleWalk`. Measured over 12 seeds: 3 to 10% of
solved neighbours still together, at most 16% for the worst kind of pair; the largest group of jumbled pieces that still
fit together is 28% (I), 34% (II), 45% (VII) and 28% (10) of the puzzle. Generation takes at most 0.12 s.

LAYOVER

## Guesses and limits

- **Colours.** Faces seen on photos have the colours of one real puzzle; `specs.ts` lists which. The rest are made up:
  photos show at most a bit more than half of a puzzle. Gem VI is seen almost all round, Gem VIII on its four hexagons only.
- **Gem 9 jumbling.** The geometry would allow part turns; no source mentions them, so only half turns are offered.
- **Sizes.** VII's 92 mm is taken as the largest diameter; 10 is given I's 30 mm edge. Only gaps and borders depend on this.
- **Gem V.** The museum's axis list names a second family of edge axes that no photo or text shows; it is left out.
- **Inside.** The mechanism is not modelled: open positions show plain black cells.
- **No solver ladder**, so these pages have no "rungs" button (`WITHOUT_LADDER` in `src/rungs/data.ts`).

## Commands

```bash
npx vitest run tests/gem                                   # engine, meshes, overlaps, scrambles
npx vitest run -c tools/gem/vitest.config.ts               # favicons, and the meshes for the layover
python tools/gem/refit.py [gem|photo]                      # proportions, borders and cameras from photos (slow)
python tools/gem/layover.py [photo]                        # final meshes over photos -> fit-out/gem/layover/
node tools/gem/shot.mjs <dev server url> <out> <job.json>  # screenshots and clicks in headless Chrome
```
