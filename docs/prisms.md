# Prisms, pyramid towers and the Rhomdo Plus

Thirteen puzzles from TheCubicle on one engine, `src/prisms`. Every number of their shapes is in `src/prisms/specs.ts`.

| Puzzle | Link | Pieces | Turns |
| --- | --- | --- | --- |
| [ShengShou 2-Layer Pentahedron](https://www.thecubicle.com/products/shengshou-2-layer-pentahedron) | `?puzzle=shengshou-2-layer-pentahedron` | 12 | ends 120°, sides 180° |
| [ShengShou 3-Layer Pentahedron](https://www.thecubicle.com/products/shengshou-3-layer-pentahedron) | `?puzzle=shengshou-3-layer-pentahedron` | 18 | same, and the middle layer |
| [ShengShou 4-Layer Pentahedron](https://www.thecubicle.com/products/shengshou-4-layer-pentahedron) | `?puzzle=shengshou-4-layer-pentahedron` | 60 | four level layers, two layers a side |
| [mf8 Pentahedron](https://www.thecubicle.com/products/mf8-crazy-pentahedron-standard) | `?puzzle=mf8-pentahedron` | 20 | three level layers, curved side cuts |
| [mf8 5-Layer Pentahedron](https://www.thecubicle.com/products/mf8-5-layer-pentahedron-standard) | `?puzzle=mf8-5-layer-pentahedron` | 30 | five level layers, curved side cuts |
| [ZePuzzles J2 Triangular Prism](https://www.thecubicle.com/products/zepuzzles-j2-triangular-prism) | `?puzzle=j2-triangular-prism` | 14 | halves 120°, sides 180° |
| [Jumble Prism I](https://www.thecubicle.com/products/mf8-oskar-jumble-prism-i) | `?puzzle=jumble-prism-1` | 11 | six corners, jumbling only |
| [Jumble Prism II](https://www.thecubicle.com/products/mf8-oskar-jumble-prism-ii) | `?puzzle=jumble-prism-2` | 11 | same puzzle, other colours |
| [ShengShou 4-Layer Pyramid Tower](https://www.thecubicle.com/products/shengshou-4-layer-pyramid-tower) | `?puzzle=shengshou-4-layer-pyramid-tower` | 28 | four faces 120°, two layers each |
| [ShengShou 5-Layer Pyramid Tower](https://www.thecubicle.com/products/shengshou-5-layer-pyramid-tower) | `?puzzle=shengshou-5-layer-pyramid-tower` | 50 | two layers each |
| [ShengShou 6-Layer Pyramid Tower](https://www.thecubicle.com/products/shengshou-6-layer-pyramid-tower) | `?puzzle=shengshou-6-layer-pyramid-tower` | 76 | three layers each |
| [ShengShou 7-Layer Pyramid Tower](https://www.thecubicle.com/products/shengshou-7-layer-pyramid-tower) | `?puzzle=shengshou-7-layer-pyramid-tower` | 110 | three layers each |
| [mf8 Rhomdo Plus](https://www.thecubicle.com/products/mf8-standard-rhomdo-plus) | `?puzzle=rhomdo-plus` | 98 | twelve faces, jumbling |

Only pieces that show are counted. A fourteenth puzzle, the YJ Star Barrel, runs on this engine too; it is described in [gridmods-3x3.md](gridmods-3x3.md).

## Sources

- TheCubicle's product pages (above) and their photos.
- cubein.cn's product photos of the same puzzles: `shengshou-pentahedron-2-3-4-5-layer-series`, `dayan-crazy-pentahedron-eight-planets-3-layer-5-layer`, `shengshou-4x4-magic-tower-pyramid`, `shengshou-5x5-pyramid-magic-tower`, `shengshou-6x6-magic-tower`, `ss-7t`, `zepuzzles-j2-triangular-prism-cube`, `mf8-rhomdo-plus-dode-trapezo-rhombus-puzzle`.
- TwistyPuzzles museum: [2973](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=2973) Jumble Prism (Oskar van Deventer, after an idea of Bram Cohen, mf8 2012), with Matt Galla's count of its shapes; [3738](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=3738) mf8 pentahedra (Daqing Bao, 2012); [1983](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=1983) Rhomdo (Eric Vergo, 2011); [10915](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=10915) and [11847](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=11847) ShengShou's two and four layers.
- [Jaap's page on the pentahedron](https://www.jaapsch.net/puzzles/pentahed.htm).

## Shapes

Lengths are in units of the distance from the middle to a side; for the Jumble Prism, of its edge.

- **Pentahedra.** The sides lie on balls (radius 3.3, 3.9 and 4.3 for ShengShou, 1.95 for mf8). ShengShou's cuts are flat; the 2- and 3-layer ones have one side cut through the middle, the 4-layer one a second at 0.357. mf8's side cuts are balls of radius 1.713. They cross the axis at 0.374 on the 3-layer puzzle, which leaves a small triangle in the middle of each end, and at 0.3805 on the 5-layer one, where they meet in a point.
- **Pyramid towers.** Domed tetrahedra whose faces turn, with domed cuts. The middle cuts of the even ones do not close: they leave a star in each face, through which the mechanism shows white.
- **J2.** Half as high as 0.934, side cuts at 0.3015.
- **Jumble Prism.** Nothing to fit but one number: square sides, and each corner is cut off by the plane through its three neighbours. The upright middle line and the half circle on each side are only sticker lines, not cuts; the half circle's radius, 0.325, was measured as 0.302 to 0.354 on the photos.
- **Rhomdo Plus.** Six rhombi and six trapezoids, all cut at depth 0.683. The extra lines of the Plus lie just where a neighbour's cut comes to rest after a turn of 70.53° or 109.47°: 18 more planes, each only inside one edge piece.

`tools/prisms/*.py` marks the lines on the photos and fits shape and camera together.

## Turning and stops

A layer can turn when no piece lies across its cut. On the jumbling puzzles it stops where a cut side of a moving piece falls on another layer's cut **and frees a layer that is not free just beside that angle**. Without the last condition the Rhomdo stopped at 38.94° too, where only layers the turn never touches were free.

- Jumble Prism: 82.82°, 138.59°, 221.41° and 277.18° from solved. `UF+` turns the upper front corner to the first stop anticlockwise, `UF2-` to the second clockwise.
- Rhomdo rhombi from solved: 70.53°, 109.47°, 180°, 250.53°, 289.47°. Only a rhombus' half turn keeps the shape.

Following every stop, the Jumble Prism has exactly **967** shapes with more than one corner free, 495 if mirror images count once, which are Matt Galla's numbers. Counting the shapes with one free corner too, I get 2537 where he gives 1847. I have not found out why; most likely the two counts take different angles as stops there.

## Scrambles

The other ten never change shape and get random turns (16 to 46, by size).

- **Jumble Prism:** six rounds of algorithms that leave the shape and end in it again with some pieces moved (`src/prisms/algorithms.ts`, found by `tools/prisms/search.gen.ts`), then a jumbling walk.
- **Rhomdo Plus:** random rhombus half turns, eleven algorithms chosen to part the split pieces that are still whole, half turns between them, then a jumbling walk.

Every move is listed and played from solved, and undoing them all solves the puzzle. Means over 40 scrambles (`tools/prisms/mixing.gen.ts`):

| | Moves | Pieces at home after the algorithms | Touching pieces still together | Largest block at the end |
| --- | --- | --- | --- | --- |
| Jumble Prism | 75 (65 to 89) | 26 % | 22 % | 36 % (4 of 11 pieces) |
| Rhomdo Plus | 139 (132 to 147) | 15 % | 5 % | 9 % |

The Rhomdo's trapezoid centres stay unturned until the final walk. They have to: a trapezoid has no symmetry, so in the solved shape its centre can sit only one way.

## Layover

The app's final meshes drawn over the photos (`tools/prisms/layover.gen.ts`, then `layover.py`; sheets in `fit-out/<id>/layover.png`). *Moved* is the same puzzle with every cut moved by 0.05, to show what a score can tell.

| Puzzle | Photo | Outline Dice | Area Dice | Moved | Lines | Moved |
| --- | --- | --- | --- | --- | --- | --- |
| ShengShou 2-Layer Pentahedron | `museum/10915-02.jpg` | 0.972 | 0.978 faces | 0.979 | 0.574 | 0.442 |
| ShengShou 2-Layer Pentahedron | `photos/shengshou-2-layer-pentahedron-1.jpg` | – | 0.968 faces | 0.968 | 0.466 | 0.232 |
| ShengShou 3-Layer Pentahedron | `cubein/shengshou-pentahedron-2-3-4-5-layer-series-8.jpg` | 0.879 | 0.984 faces | 0.985 | 0.437 | 0.290 |
| ShengShou 3-Layer Pentahedron | `photos/shengshou-3-layer-pentahedron-1.jpg` | – | 0.878 faces | 0.878 | 0.612 | 0.292 |
| ShengShou 4-Layer Pentahedron | `museum/11847-01.jpg` | 0.987 | 0.940 faces | 0.935 | 0.629 | 0.339 |
| ShengShou 4-Layer Pentahedron | `museum/11847-03.jpg` | 0.984 | 0.985 faces | 0.979 | 0.681 | 0.382 |
| ShengShou 4-Layer Pentahedron | `photos/shengshou-4-layer-pentahedron-1.jpg` | – | 0.972 faces | 0.960 | 0.521 | 0.403 |
| mf8 Pentahedron | `cubein/dayan-crazy-pentahedron-eight-planets-3-layer-5-layer-13.jpg` | 0.937 | 0.931 stickers | 0.850 | 0.863 | 0.548 |
| mf8 Pentahedron | `photos/mf8-crazy-pentahedron-standard-2.jpg` | – | 0.953 stickers | 0.866 | 0.927 | 0.554 |
| mf8 Pentahedron | `cubein/dayan-crazy-pentahedron-eight-planets-3-layer-5-layer-14.jpg` | 0.946 | 0.947 stickers | 0.857 | 0.899 | 0.503 |
| mf8 5-Layer Pentahedron | `cubein/dayan-crazy-pentahedron-eight-planets-3-layer-5-layer-9.jpg` | 0.937 | 0.914 stickers | 0.763 | 0.850 | 0.480 |
| mf8 5-Layer Pentahedron | `photos/mf8-5-layer-pentahedron-standard-2.jpg` | – | 0.929 stickers | 0.761 | 0.915 | 0.493 |
| J2 Triangular Prism | `cubein/zepuzzles-j2-triangular-prism-cube-2.jpg` | 0.943 | 0.894 stickers | 0.867 | 0.806 | 0.722 |
| J2 Triangular Prism | `cubein/zepuzzles-j2-triangular-prism-cube-7.jpg` | 0.714 (*) | 0.908 stickers | 0.898 | 0.775 | 0.706 |
| Jumble Prism I | `photos/mf8-oskar-jumble-prism-i-1.jpg` | – | 0.919 stickers | 0.713 | 0.917 | 0.637 |
| Jumble Prism I | `museum/02973-01.jpg` | 0.966 | 0.873 stickers | 0.752 | 0.803 | 0.658 |
| Jumble Prism II | `photos/mf8-oskar-jumble-prism-ii-1.jpg` | – | 0.903 stickers | 0.733 | 0.887 | 0.655 |
| Jumble Prism II | `museum/02973-01.jpg` | 0.966 | 0.873 stickers | 0.752 | 0.803 | 0.658 |
| ShengShou 4-Layer Pyramid Tower | `cubein/shengshou-4x4-magic-tower-pyramid-3.jpg` | 0.970 | –  | – | 0.591 | 0.283 |
| ShengShou 4-Layer Pyramid Tower | `photos/shengshou-4-layer-pyramid-tower-1.jpg` | – | 0.978 faces | 0.994 | 0.664 | 0.555 |
| ShengShou 5-Layer Pyramid Tower | `cubein/shengshou-5x5-pyramid-magic-tower-5.jpg` | 0.968 | –  | – | 0.682 | 0.241 |
| ShengShou 5-Layer Pyramid Tower | `photos/shengshou-5-layer-pyramid-tower-1.jpg` | – | 0.986 faces | 0.986 | 0.675 | 0.475 |
| ShengShou 6-Layer Pyramid Tower | `cubein/shengshou-6x6-magic-tower-3.jpg` | 0.978 | –  | – | 0.703 | 0.260 |
| ShengShou 6-Layer Pyramid Tower | `photos/shengshou-6-layer-pyramid-tower-1.jpg` | – | 0.976 faces | 0.992 | 0.602 | 0.482 |
| ShengShou 7-Layer Pyramid Tower | `cubein/ss-7t-2.jpg` | 0.977 | –  | – | 0.804 | 0.302 |
| ShengShou 7-Layer Pyramid Tower | `photos/shengshou-7-layer-pyramid-tower-1.jpg` | – | 0.951 faces | 0.951 | 0.667 | 0.522 |
| Rhomdo Plus | `cubein/mf8-rhomdo-plus-dode-trapezo-rhombus-puzzle-1.jpg` | 0.971 | 0.879 stickers | 0.747 | 0.891 | 0.530 |
| Rhomdo Plus | `cubein/mf8-rhomdo-plus-dode-trapezo-rhombus-puzzle-3.jpg` | 0.942 | 0.881 stickers | 0.762 | 0.904 | 0.504 |

(*) Teal plastic on a grey ground, which the outline finder cannot separate; the sheet shows the outline lying well.

How to read it:

- Every photo has an outline or area Dice over 0.85.
- **On the stickerless puzzles (ShengShou) that says nothing about the cuts**: with moved cuts the area score is the same or even higher. There only *Lines* tests the cuts, the share of seam lines found within 2 pixels. It lies between 0.44 and 0.80, always above the moved model's, but the seams are thin and same-coloured, and it is not close to 0.85.
- On the J2 the sticker score hardly tells the moved cuts apart either (0.894 against 0.867, 0.908 against 0.898).
- The cameras were fitted on these same photos, so the scores measure fit, not prediction.
- The second photo of both Jumble Prisms is the museum's photo of number I.

## Guesses and limits

- Colours are picked from photos by eye, and I did not confirm the place of every colour on faces the photos do not show.
- The inside of the pieces is not modelled after the real mechanism.
- No solver ladder exists for these puzzles, so their pages don't show the solver button (`WITHOUT_LADDER` in `src/rungs/data.ts`).
- The 3-Layer Pentahedron and the J2 have the weakest fits (outline 0.879; about 7 pixels mean error on the J2).
