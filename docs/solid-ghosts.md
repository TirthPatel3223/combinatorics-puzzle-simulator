# Ghosts in solids, and a Dia-in-Dia

Seven Ghost Cubes in bodies other than a cube, all by Manish Rathod (Manqube, India), and Ji's Dia-in-Dia Octahedron. The ghosts run on the engine of the
[N×N mods](gridmods.md), `src/gridmods`; their numbers are in `ghostSolids.ts`. The Dia-in-Dia runs on `src/assorted`, in `families/diamond.ts`.

| Puzzle | `?puzzle=` | Store code | Plastic, stickers in the shop | Pieces |
|---|---|---|---|---|
| [3×3 Hexagonal Ghost](https://manqube.com/puzzles/3x3x3-hexagonal-ghost/) | `manqube-3x3-hexagonal-ghost` | CB5512 | blue, white | 26 |
| [3×3 Hexagonal Bipyramid Ghost](https://thedesignerpuzzles.com/product/3x3x3-hexagonal-bipyramid-ghost-cube/) | `manqube-3x3-hexagonal-bipyramid-ghost` | CB5498 | black, silver | 26 |
| [3×3 Octahedron Ghost](https://manqube.com/puzzles/3x3x3-octahedron-ghost/) | `manqube-3x3-octahedron-ghost` | CB5618 | blue, golden yellow | 26 |
| [4×4 Hexagonal Bipyramid Ghost](https://manqube.com/puzzles/4x4x4-hexagonal-bipyramid-ghost/) | `manqube-4x4-hexagonal-bipyramid-ghost` | CB5554 | blue, orange | 56 |
| [4×4 Octahedron Ghost](https://thedesignerpuzzles.com/product/4x4x4-octahedron-ghost-cube-manqube/) | `manqube-4x4-octahedron-ghost` | none found | white, red | 56 |
| [4×4 Dodecahedron Ghost](https://manqube.com/puzzles/4x4x4-dodecahedron-ghost-cube/) | `manqube-4x4-dodecahedron-ghost` | CB5439 | black, cyan | 56 |
| [4×4 Icosahedron Ghost](https://manqube.com/puzzles/4x4x4-icosahedron-ghost/) | `manqube-4x4-icosahedron-ghost` | CB5530 | black, bright green | 56 |
| Dia-in-Dia Octahedron (Ji) | `ji-dia-in-dia-octahedron` | CB5815 | black, eight colours | 26 |

**Ghosts.** A 3×3×3 or 4×4×4 lies tilted in the body, and in the solved puzzle every layer of one stack stands at an angle of its own. The first turns line the layers
up; they are part of every scramble and are listed like any other. From then on every layer always turns, and every turn changes the shape. In the app they are all black with silver stickers ([why](mirror-and-ghost-look.md)), so the
puzzle is solved by shape. No puzzle in the app has the same body and cuts.

**Dia-in-Dia.** A plain 3×3×3 under an octahedron. The six tips are the core's centres and reach down to the middles of the edges, so what is left of each side is a triangle, cut into
four. It has the same pieces and turns as the [FanXin 3×3 Octahedron](gridmods-solids.md); it is here because it was asked for, and looks different. The tips show how
they are turned, as the FanXin's do.

## Where the numbers come from

`tools/gridmods/ghostfit.py` fits the tilt, the middle, the thickness of the layers, the angle of each layer, the height of the body and the cameras to several of the maker's photos at once, by
comparing the drawn cuts and edges with the dark lines in the photos. One photo of each puzzle is held out: only its camera is fitted.
A side of the body is 1 from the middle. `off` is 1 minus the correlation, so 0 is a perfect match.

| Puzzle | Body | Layer | Angles of the layers | Middle off by | Photos: off | Held out: off |
|---|---|---|---|---|---|---|
| 3×3 Hexagonal | six-sided prism, half height 0.94 | 0.426 | 83.2°, 22.3°, 67.9° | 0.035 | 0.12, 0.11 | 0.11 |
| 3×3 Hexagonal Bipyramid | six-sided double pyramid, tips at 1.13 | 0.406 | 16.6°, 60.7°, 43.6° | 0.022 | 0.20 | 0.22 |
| 3×3 Octahedron | octahedron, 0.84 times as high as a regular one | 0.404 | 33.6°, 85.5°, 19.2° | 0.007 | 0.16, 0.14, 0.09, 0.09 | 0.29 |
| 4×4 Hexagonal Bipyramid | six-sided double pyramid, tips at 1.23 | 0.283 | 46.9°, 81.7°, 22.2°, 67.8° | 0.031 | 0.24, 0.23 | 0.39 |
| 4×4 Octahedron | regular octahedron | 0.323 | 56.7°, 10.8°, 41.4°, 55.9° | 0.004 | 0.16, 0.10 | 0.08 |
| 4×4 Dodecahedron | regular dodecahedron | 0.303 | 8.9°, 48.1°, 13.3°, 88.3° | 0.019 | 0.18, 0.10, 0.12, 0.16 | 0.19 |
| 4×4 Icosahedron | regular icosahedron | 0.312 | 72.8°, 22.6°, 64.9°, 17.4° | 0.023 | 0.15, 0.20 | 0.21 |

- **In five of the seven the layers are stacked along an axis of the body itself:** square to a side in the 4×4 Octahedron, through a corner in the Dodecahedron and the Icosahedron, nearly square to a side in
  the bipyramids. The fit did not demand this; it only tried those axes among its starts.
- **3×3 Octahedron:** its body is not regular. Seen from the corners alone a regular one seemed to fit, but then the cuts that should be parallel are not. Pressed in along one
  diagonal, all of them fit together.
- **4×4 Hexagonal Bipyramid:** the least certain of the seven. The pattern is right on all three photos, but the held-out one shows cuts some pixels off along the rim. Its height is 1.23 by the fit
  and 1.05 to 1.1 by the marked corners alone.
- **4×4 Icosahedron:** two more photos could not be used. Outer layers stand turned in them.
- **3×3 Hexagonal:** one photo was left out, because its corners could not be placed.

**Dia-in-Dia:** a tip ends halfway from the corner to the middle and a layer at a quarter, which three photos agree with. Under the tips there is room for the neighbouring layers to turn; its form is worked out,
not seen.

**Guesses:** the blue, white and pink sides of the Dia-in-Dia, which are in no photo; the insides of all eight puzzles; how round the edges of the pieces are; and the exact shades.

## Does every piece have its own shape?

The puzzles are solved by shape, so a piece that fits another place would make a second solution. `tools/gridmods/ownshape.gen.ts` puts every piece in every place of its kind, all ways round, and
measures how far its outside would stick out or fall short. 0.01 is about 0.4 mm on the real puzzle.

| Puzzle | Centres, least | Edges, least | Corners, least | Pieces that nearly fit elsewhere (under 0.02) |
|---|---|---|---|---|
| 3×3 Hexagonal | 0.018 | 0.050 | 0.055 | 2 centres in 1 group |
| 3×3 Hexagonal Bipyramid | 0.011 | 0.067 | 0.110 | 2 centres in their own place, turned |
| 3×3 Octahedron | 0.015 | 0.049 | 0.122 | 2 centres in 1 group |
| 4×4 Hexagonal Bipyramid | 0.002 | 0.039 | 0.059 | 9 centres in 3 groups |
| 4×4 Octahedron | 0.003 | 0.006 | 0.014 | 24 centres in 9 groups; 18 edges in 9 groups; 4 corners in 2 groups |
| 4×4 Dodecahedron | 0.006 | 0.022 | 0.075 | 8 centres in 3 groups |
| 4×4 Icosahedron | 0.014 | 0.026 | 0.036 | 2 centres in 1 group |

Edges and corners each have a shape of their own, except in the 4×4 Octahedron. There the layers are stacked square to a side about the middle, so the top layer is nearly the bottom one turned over, and
some pieces can hardly be told from their twins. The centres that nearly match are the flat ones on sides square to the layers. Twins this close are the same on the real puzzle, as far as the photos
can show. The app calls a puzzle solved when every outside agrees within 0.006.

## Scrambles

After the line-up turns come 40 random turns on a 3×3 and 60 on a 4×4, played one by one from solved. Nothing ever blocks, so no algorithms are needed.
Share of neighbouring pieces still joined as they were (`mixing.gen.ts`, 200 scrambles):

| Puzzle | Scramble | Four times as long |
|---|---|---|
| 3×3 Hexagonal | 2.7% | 2.5% |
| 3×3 Hexagonal Bipyramid | 2.8% | 2.5% |
| 3×3 Octahedron | 2.6% | 2.4% |
| 4×4 Hexagonal Bipyramid | 2.7% | 2.5% |
| 4×4 Octahedron | 2.8% | 2.8% |
| 4×4 Dodecahedron | 2.4% | 2.3% |
| 4×4 Icosahedron | 2.3% | 2.3% |
| Dia-in-Dia (25 turns) | 4% | – |

## Layover

The app's meshes over the photos; only the camera is fitted. The wrong model has every cut 0.1 off (0.08 for the Dia-in-Dia). \* was held out of the fit. The photos are not in the repository.

| Puzzle | Photo | Right | Wrong |
|---|---|---|---|
| 3×3 Hexagonal | 212456 | 0.927 | 0.796 |
| 3×3 Hexagonal | 212517 | 0.931 | 0.812 |
| 3×3 Hexagonal | 212708 \* | 0.930 | 0.809 |
| 3×3 Hexagonal Bipyramid | 215620 | 0.893 | 0.806 |
| 3×3 Hexagonal Bipyramid | 215642 \* | 0.884 | 0.802 |
| 3×3 Octahedron | 213518 | 0.965 | 0.859 |
| 3×3 Octahedron | 213556 | 0.963 | 0.868 |
| 3×3 Octahedron | 213717 | 0.965 | 0.817 |
| 3×3 Octahedron | 213733 | 0.960 | 0.897 |
| 3×3 Octahedron | 213816 \* | 0.956 | 0.921 |
| 4×4 Hexagonal Bipyramid | 044755 | 0.897 | 0.769 |
| 4×4 Hexagonal Bipyramid | 044845 | 0.902 | 0.747 |
| 4×4 Hexagonal Bipyramid | 045112 \* | 0.858 | 0.783 |
| 4×4 Octahedron | 192450 | 0.911 | 0.790 |
| 4×4 Octahedron | 192618 | 0.937 | 0.743 |
| 4×4 Octahedron | 192645 \* | 0.918 | 0.771 |
| 4×4 Dodecahedron | 115534 | 0.922 | 0.756 |
| 4×4 Dodecahedron | 115601 | 0.918 | 0.787 |
| 4×4 Dodecahedron | 115623 | 0.929 | 0.811 |
| 4×4 Dodecahedron | 115640 | 0.934 | 0.802 |
| 4×4 Dodecahedron | 115722 \* | 0.915 | 0.775 |
| 4×4 Icosahedron | 155656 \* | 0.897 | 0.752 |
| 4×4 Icosahedron | 155743 | 0.905 | 0.747 |
| 4×4 Icosahedron | 155800 | 0.904 | 0.767 |
| Dia-in-Dia | 1 | 0.856 | 0.678 |
| Dia-in-Dia | 2 | 0.859 | 0.406 |
| Dia-in-Dia | 3 | 0.907 | 0.620 |
