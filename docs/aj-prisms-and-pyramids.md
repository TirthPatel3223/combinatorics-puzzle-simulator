# AJ's prisms and pyramids

Eight puzzles: cuboid and cube mechanisms inside bodies that are not boxes. They run on the grid engine
(`src/gridmods`, the puzzles in `aj.ts`): three axes at right angles, pieces that are boxes of that grid, and a body cut
out of them. A turn is possible when no piece lies across its cut, so nothing here needs a rule of its own.

Chunk 27 of `docs/hknowstore-missing-puzzles.md`. None of the eight has the same pieces and turns as a puzzle that was in
the app, so none was dropped. Nothing was read from hknowstore.com itself.

## Sources

| Puzzle | What it was measured on |
| --- | --- |
| AJ Tower Triangle Prism, AJ Triangle Domino, AJ Triangular Prism, AJ Master Hexagonal Prism III | photos of the real puzzles that the user provided (not in the repository) |
| AJ Master Triangular Prism | [a video of it](https://www.youtube.com/watch?v=qS3OaobsQLg), the solved puzzle at 2:14; its frames also give the order of the colours |
| AJ Master Hexagonal Prism | [TwistyPuzzles museum, item 2209](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=2209), four photos |
| AJ Domino Pyramid | [AJ Lu's video](https://www.youtube.com/watch?v=iK6eagGEskw): the base at 1:15, a side at 1:10 |
| AJ Pyramid | [Chewie's Custom Puzzles](https://www.chewiescustompuzzles.com/hand-modded-puzzles/p/aj-pyramid-aj-mod), four photos |

Reference photos are other people's and are not in the repository; they live in `dev-assets/` (gitignored).

## How the shapes were measured

**Prisms.** A camera was fitted to the corners of the prism in one photo, the faces were flattened, and the positions of
the grooves were read off them. All of them stand on the long diagonal of the grid, so one set of cuts had to explain the
lines of every face at once: a least-squares fit of the cut positions and the length. Lengths in cubies:

| Puzzle | Layers (x×y×z) | Side from the middle | Half the length | Middle of the body from that of the mechanism |
| --- | --- | --- | --- | --- |
| Tower Triangle Prism | 3×2×2 | 1.677 | 1.45 | (−0.02, 0.148, −0.1) |
| Triangle Domino | 2×3×3 | 1.207 | 1.19 | (0, 0.154, −0.167) |
| Triangular Prism | 3×3×3 | √2 | 1.47 | none |
| Master Triangular Prism | 4×4×4 | 3/√2 | 2.25 | none |
| Master Hexagonal Prism | 4×4×4 | 3/√2 | 2.14 | none |
| Master Hexagonal Prism III | 4×4×4 | 3/√2 | 2√3 | none |

Every groove of the Triangle Domino fits within 0.02 cubies and of the Tower within 0.05. The Tower and the Domino do
not fit with the body centred on the mechanism: one line stays 0.12 off.

The two hexagonal prisms have the same cuts and the same cross-section; III is longer, as long as the long diagonal of
the 4×4×4 inside. Both show all 56 pieces, but not on the same faces: the ends of III show four pieces each, those of the
shorter one sixteen. That is why both are here.

**Domino Pyramid.** A 3×3×2 (a LanLan 2×3×3, 19 mm a cubie) with its two layers level and the grid at 45° to the edges of
a square base. The base is 4.42 cubies wide (84 mm), lies flush with the bottom of the mechanism, and the tip stands 3.16
cubies above it (60 mm). The level layers turn by quarters, the sides by halves.

**AJ Pyramid.** A regular tetrahedron (the camera fits it to 1–2 px). Its grooves lie at 0.4 and 0.6 of the height of a
face in all three directions, and in places at 0.3 and 0.7: a grid with cuts at ±0.2 and ±0.4 of the distance to a tip.
Regions of that grid with no groove between them are one sticker; stickers that share a cell are one piece. Of the ways
to join the four faces that the two photo pairs allow, one is consistent: every sticker on every face fits a box. The
result has the structure of the [Duo Axis Cube](duo-axis-cube.md), AJ Lu's own 3×3×5 mod: every cell of a 3×3×3 is halved
along one of the three axes. One corner, seen only on a blurred face, was settled by the twist of the other seven.

**Slivers.** Where a groove meets an edge of a prism just short of another groove, the mechanism cuts a crumb of a face too
narrow for a sticker: 4 on the Tower and on the Triangle Domino, 6 on the Triangular and 12 on the Master Triangular Prism.
The real puzzles show plain plastic there, and so does the model; the sticker counts leave them out.

## Layover

`tools/gridmods/aj_layover.py` lays the app's own mesh over each photo (outlines traced by hand, the camera fitted) and
scores how far the sticker colours of the two agree (Dice, 1 is perfect). `--try` also lays the mirror image and every
order of the side colours, which is how the handedness of the two triangular cubes and the order of the Tower's sides were
settled.

| Puzzle | Views | Dice |
| --- | --- | --- |
| Tower Triangle Prism | one view of each end | 0.96, 0.97 |
| Triangle Domino | five solved sides, one turn from solved | 0.93 to 0.95, 0.88 |
| Triangular Prism | solved, one turn from solved | 0.95, 0.86 |
| Master Triangular Prism | three frames of the video | 0.89, 0.88, 0.86 |
| Master Hexagonal Prism | two museum photos | 0.89, 0.88 |
| Master Hexagonal Prism III | three photos | 0.91, 0.97, 0.80 |
| Domino Pyramid | a side, the base | 0.92, 0.97 |
| AJ Pyramid | two photos | 0.93, 0.88 |

The third photo of Hexagonal Prism III is the weak one, seen along the long sides, where the faces are foreshortened.

## Guesses

- **AJ Pyramid:** which axis has the thin layers. A 3×3×5 has them on one axis only, and the solved puzzle does not show
  which; x was taken, the axis along which most corners are halved. The centres of the other two axes are taken as whole.
- **Triangular Prism:** the colour of the lower end (blue).
- **Master Hexagonal Prism III:** the order of the six colours round the prism, where two sides were not seen together.
- **Tower Triangle Prism:** the colour of the third side (red), which no photo shows.
- **Domino Pyramid:** measured on small video frames, so its base and height are less exact than the others'.
- **Sticker borders** are even, as wide as the grooves of the photos suggest; they were not fitted to the pixel.

## Scrambles

The seven prisms and the Domino Pyramid never block, and random turns mix them.

The AJ Pyramid is bandaged by its halved cells: a 3×3 face always turns, but half of the left or right layer turns only
when all nine cells on that side are halved across it, which random turns almost never bring about. Its scramble weaves in
algorithms of the form `S 1R S'`, where `S` is a set-up that opens the layer (searched on the engine by
`tools/gridmods/aj-search.gen.ts`; twelve for the right side and eight for the left, chosen so that every halved cell
beside the middle is turned by at least two of them). Each leaves the cells halved as before, and moves halves that no
3×3 turn can part. Measured over six seeds: 110 to 225 moves, 5 to 16 of them thin layers, 42 to 46 of the 46 pieces
moved, and 16 to 19 of the 20 pairs of halves that share a cell parted; over the six, every pair.
