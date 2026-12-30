# SengSo War Drums, 2, 4 and 5 layers

Truncated tetrahedra: four domed hexagons, four flat triangles, and all eight faces turn by 120°. The 3-layer drum has the pieces and turns of the Hanoiminx, which the app
already had. The other three run on [`src/assorted`](../src/assorted) (`families/drums.ts`).

| Puzzle | `?puzzle=` | Pieces | Turns |
|---|---|---|---|
| [War Drum 2-Layer](https://www.hknowstore.com/locale/en-US/product/SengSo-2-Layer-War-Drum-Octahedron-Puzzle-NS-CB5917) (CB5917, 39 mm edge) | `sengso-war-drum-2` | 32 | 8 faces |
| War Drum 4-Layer (CB5892) | `sengso-war-drum-4` | 128 | 8 faces, 8 second layers |
| [War Drum 5-Layer](https://www.hknowstore.com/locale/en-US/product/SengSo-5-Layer-War-Drum-Octahedron-Puzzle-NS-CB5893) (CB5893, 57 mm edge) | `sengso-war-drum-5` | 146 | 8 faces, 8 second layers |

**Sources.** Photos from [CubeIn](https://cubein.cn/products/shengshou-war-drum-8-axis-octahedron-puzzle-series), AtoutCubes and ZiiCube (solved, scrambled and in the middle of a turn), and the maker's instruction sheets.
The store itself was not opened: its robots.txt shuts out Claude.

**They do not change shape.** Some shops say so, but every scrambled photo shows the drum's own shape, and no turn of the model leaves it.

## Moves

`F R L D` turn the hexagons, `B DL DR U` the triangles opposite them, in that order (`U` lies opposite `D`). `2F` is the layer under `F`.
`'` turns anticlockwise. A triangle has the colour of the hexagon opposite: blue, green, yellow, red for F, R, L, D.

## Geometry

The highest point of a hexagon is 1 from the centre.

| | 2 layers | 4 layers | 5 layers |
|---|---|---|---|
| hexagons: 1 / radius of the dome | 0.305 | 0.215 | 0.275 |
| height of the triangles | 1.235 | 1.215 | 1.165 |
| cuts under a hexagon (flat) | 0.53 | 0.676, 0.474 | 0.639, 0.44 |
| cuts under a triangle, height at the distance 1 from its axis (and rise) | 0.715 (0) | 0.959 (0.28), 0.727 (0.12) | 0.983 (0.355), 0.822 (0.448) |

- **The cuts under the triangles are not flat.** With flat ones the 4- and 5-layer fits miss by 11.8 and 16.5 px rms (of 1600), with wide cones turned round the
  triangle's axis by 8.2 and 12.0, and with the touching ones below the 4-layer drum's by 7.1 and the 2-layer drum's by 8.7 instead of 9.8.
- **2 and 4 layers: two layers touch.** The innermost layers of two neighbouring triangles meet in the middle of the edge between two hexagons, so there is no piece between them. A cut that touches its
  neighbour and still looks the same all round its axis has to follow the cone height = distance / √2 there, and the grooves in the photos do. On either side of that line a slit stays open; the real drums have
  their small holes in the same places.
- **5 layers:** those two cuts stay apart, which leaves one more piece in the middle of each edge: 146 pieces against 128.

`tools/drums/fit.py`, `profile_.py` and `final.py` hold the points read off the photos and the fits, from flat cuts to the final shape (7 to 12 px rms at 1600 px).

## Scrambles

Random turns of all layers: 25, 40 and 50. No layer is ever in another's way, so no algorithms are needed. Thirty scrambles each:

| | Pieces at home | Neighbours still together |
|---|---|---|
| 2 layers | 31% (the eight middles, 25%, never leave) | 9% |
| 4 layers | 14% | 10% |
| 5 layers | 14% | 9% |

Points sampled inside every piece never crossed the edge of a turning layer (75 to 150 turns a puzzle).

## Layover

| Photo | From | Dice | Seam, % | Dice, wrong | Seam, wrong, % |
|---|---|---|---|---|---|
| 2 layers, 1 | CubeIn | **0.966** | **0.44** | 0.923 | 1.37 |
| 2 layers, 2 | CubeIn | **0.957** | **0.44** | 0.899 | 1.50 |
| 2 layers, 3 | AtoutCubes | **0.935** | **0.31** | 0.929 | 1.44 |
| 4 layers, 1 | CubeIn | **0.967** | **0.22** | 0.939 | 1.34 |
| 4 layers, 2 | CubeIn | **0.931** | **0.66** | 0.890 | 1.03 |
| 4 layers, 3 | CubeIn | **0.949** | **0.62** | 0.906 | 1.09 |
| 4 layers, 4 | AtoutCubes | **0.941** | **0.62** | 0.922 | 0.78 |
| 5 layers, 1 | CubeIn | **0.962** | **0.31** | 0.908 | 0.84 |
| 5 layers, 2 | CubeIn | **0.963** | **0.34** | 0.929 | 0.69 |
| 5 layers, 3 | CubeIn | **0.977** | **0.44** | 0.905 | 0.78 |
| 5 layers, 4 | CubeIn | **0.942** | **0.66** | 0.897 | 0.91 |
| 5 layers, 5 | AtoutCubes | **0.934** | **0.31** | 0.930 | 0.91 |

These drums are coloured by face, so on a solved one Dice hardly sees the cuts: it checks the body. The seam is the distance from the photo's dark lines to the model's grooves, in % of the picture, and
tells right cuts from wrong ones. "Wrong" has every cut 0.08 further out.

## Limits

- The two-digit sizes come from photos: about ±0.02 for the cuts, ±0.03 for the triangles' height. The 5-layer fit is the loosest.
- Inside a drum the cuts are carried on as they run at the surface. How the real mechanism looks there is not known.
- No solver ladder.
