# XJ Tutt-Starminx

`/?puzzle=xj-tutt-starminx` · `src/tuttstarminx/` · tests in `tests/tuttstarminx/` · tools in `tools/tuttstarminx/`

A truncated icosahedron (12 pentagons, 20 hexagons, 32 colours) on which the 20 **hexagons** turn. Every
pentagon carries a pentagram and every hexagon is cut into six triangles.

## Sources

| What | Where | Used for |
| --- | --- | --- |
| TheCubicle product page, 9 photos | <https://www.thecubicle.com/products/xj-tutt-starminx>, `dev-assets/dodeca9/xj-tutt-starminx/photos/cubicle-1..9.png` | shape, cuts, colours, a half-turned part (7 and 9) |
| CubeIn product page, 7 photos | <https://cubein.cn/products/xinji-tuttstarminx-cube-11cm-deep-cut-20-axis-tuttminx>, `.../cubein/c-1..7.jpg` | designer, "20-axis", "cutting planes slice along its hexagonal faces", the other half of the colours |
| CubeIn video "Xinji tuttstarminx puzzle rotation" | <https://www.youtube.com/watch?v=vNEniubWZbE> | hexagons turning (0:11 to 0:22), parts turned while an overlapping part stands part-way (0:23 to 0:35) |
| Label on the box (cubicle-1) | photo | name "Tuttstarminx", 10 x 10 x 10 cm |

Maker: XJ Puzzle (Xinji). Design: paper_yuan. Year: 2026. No entry in the Twisty Puzzles Museum was found under
this name. The label says 10 cm and CubeIn says 11 cm; the model uses the label's 100 mm between opposite hexagons
(this only sets how wide borders are in millimetres).

## Which axes turn

The 20 hexagon axes, and nothing else. Four independent reasons:

1. **Geometry.** Take the plane parallel to a hexagon through the second ring of vertices. It runs along a long
   diagonal of three neighbouring hexagons, so through their centres, and along a diagonal of three neighbouring
   pentagons. The 20 such planes cut every hexagon into six triangles and draw the whole pentagram on every
   pentagon: 20 x 6 + 12 x 11 = 252 stickers, as counted on the photos. No second family is needed.
2. **A photo of a half-turned puzzle.** `cubicle-9` was fitted with the camera and the angle of one part free. The
   cap that moves is exactly the model's part A3, colours included.
3. **The shop's text**: "20-axis", cuts "along its hexagonal faces".
4. **The video**, in which only hexagons turn.

The pentagon axes cannot turn: a plane parallel to a pentagon would cut the solid along lines that are on no photo.

**It jumbles.** Hexagon axes are 41.81° and 70.53° apart (for the pairs whose caps overlap). A turn by 44.48° or
75.52° brings the cut of a turned piece onto the cut of a neighbour 70.53° away, three neighbours at a time, and
those can then turn while the solid is out of shape. The fitted angle of the part in `cubicle-9` is 75.9°, next to
the 75.52° stop, and the video shows such turns being made.

## Geometry (edge = 1)

| | value |
| --- | --- |
| hexagon distance | sqrt(3)(9 + 3 sqrt 5)/12 = 2.26728 |
| pentagon distance | 2.32744 |
| vertex radius | 2.47802 |
| cut depth | hexagon distance x sqrt(5)/3 = 1.68993 (74.5 %) |

| piece | number | stickers | in how many parts |
| --- | --- | --- | --- |
| pentagon centre | 12 | 1 | 5 |
| star point | 60 | 1 | 4 |
| side (pentagon triangle + hexagon triangle) | 60 | 2 | 3 |
| edge (two hexagon triangles) | 30 | 2 | 2 |
| hub, only its tip reaches the surface in a hexagon's centre | 20 | 0 | 1 |

So 162 coloured pieces, 20 hidden ones and a fixed core. The volumes add up to the solid. A turn moves 28 pieces.
Which inner pieces the real mechanism has is not known; hubs and core are what the planes leave over. The shop
speaks of "66 pieces" for the primary version: that is the size of the edition, not the piece count.

## Turning

A cut is a plane. If no piece lies across it, everything beyond it is on one side and everything else on the other,
so a turn never collides on the way, and the check at the start is the whole legality test (`state.ts`). Places are
interned rotations, so nothing drifts.

Notation: `A1` / `A1'` a third clockwise / anticlockwise, `A1+` / `A1-` to the next stop, `A1+44.5` to a given stop.
A1 to A5 touch the white pentagon, then rings B and C, and D1 to D5 touch the grey one. Letters and numbers are this
app's own: no notation is published.

## Look

`config.ts` holds everything fitted: gap 0.3 mm, bevel 0.45 mm along cuts, 0.6 mm on the edges of the solid,
stickers 1.1 mm from every edge of their cell (0.5 mm of flat black on every side), corner radius 0.6 mm.

Colours: `scheme.py` joins eight photos into one scheme. **Every one of the 32 faces is seen in a photo and all photos
agree**, so no place is a guess. The exact shades are approximate, above all for faces seen only at a slant. The
XJ logo (white) and the flower logo (grey) are not drawn.

## Layover

`camera.py` finds a first camera from sticker centres, `export.gen.ts` writes the app's own meshes, `layover.py`
refines the camera and compares sticker pixels. Sheets (`photo | render | blend | outlines`) are written to
`fit-out/tuttstarminx/layover-<photo>.png`. "Square" means faces seen at less than 60°.

| photo | Dice, square | IoU | Dice, all faces | cuts 3 % too deep | cuts 3 % too shallow |
| --- | --- | --- | --- | --- | --- |
| cubicle-5 (white side) | 0.935 | 0.878 | 0.897 | 0.732 | 0.811 |
| cubicle-6 (grey side) | 0.937 | 0.882 | 0.908 | 0.730 | 0.818 |
| CubeIn c-1 | 0.913 | 0.840 | 0.895 | 0.709 | 0.780 |
| CubeIn c-2 | 0.907 | 0.830 | 0.890 | 0.695 | 0.781 |
| cubicle-1 (small) | 0.904 | 0.825 | 0.887 | 0.727 | 0.792 |
| cubicle-9, one part turned (`turned.py`) | - | 0.803 | 0.891 | part left unturned: 0.839 | |

Per family on cubicle-5: edge 0.944, pentagon 0.951, side on the hexagon 0.942, side on the pentagon 0.870, star
point 0.848. The small stickers score lowest (0.80 to 0.85) because single pieces of the real puzzle sit up to about
0.3 mm out of line, in different directions, which is a lot on a star point. Growing or shrinking the model's
stickers does not help on the four larger photos: 0 is the best of -0.3 to +0.6 mm.

## Scramble

Three stages, all legal turns from solved, all listed and all played (`scramble.ts`):

1. 60 random third turns. They mix all four kinds of coloured piece.
2. Five algorithms that jumble and come back to the shape, each in a random one of 120 orientations, with four third
   turns after each. They were found on this model by meeting in the middle (`loops.gen.ts`); they are not the maker's.
3. `jumbleWalk` ends the scramble out of shape.

Measured over 12 seeds (`mixing.gen.ts`), medians:

| | after stages 1 and 2 | whole scramble |
| --- | --- | --- |
| turns | 115 | 129 |
| pieces away from home | 98 % (pentagon 100, star 98, side 98, edge 97) | 100 % |
| solved neighbours still together: pentagon-star / star-side / side-edge | 3 / 2 / 3 % | 2 / 2 / 2 % |
| most of one colour on any face | 50 % | |
| pieces out of shape | 0 | 71 % |
| largest chunk that moved as one | all | 31 % (at most 36 %) |
| parts that can still turn | 20 | 3 |

With 20 third turns a third of all neighbouring pairs are still together, with 40 about one in eight, with 60 about
one in twenty.

## Limits

- No solver ladder.
- Colours are flat; logos are left out.
- The inside (hubs, core) is a guess that no photo contradicts.
