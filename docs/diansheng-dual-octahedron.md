# DianSheng Galaxy Dual Octahedron

`?puzzle=diansheng-dual-octahedron` · engine `src/octahedra`, spec `src/octahedra/puzzles/dual.ts`

## The real puzzle

- DianSheng, "Galaxy" series, item X24, 2026. Chinese name 星系团 双子八面体 ("galaxy cluster, twin octahedron"). Magnetic with a ball core, stickerless (also sold transparent).
- A 3×3×3 in the shape of an octahedron: the design known as Trajber's Octahedron (early 1980s). The maker's pictures show an ordinary 3×3 core with six axles, which point at the six corners.
- **No further turns or layers.** The "twin" picture on the box is one corner layer turned by 45°: two octahedron outlines through each other. Nothing else can turn from there, as on any 3×3.
- Size: the maker prints 85 × 78 × 60 mm and shops list about that as the box (Cuboss: 83 × 74 × 59 mm packed, "56 × 56 × 56 mm" unpacked). The model takes an edge of 68 mm; **this is an estimate.**

Sources: TheCubicle product page and its six marketing pictures (`dev-assets/octa6/galaxy/photos/`, not in git), [Cuboss](https://cuboss.com/shop/diansheng-galaxy-dual-octahedron-m-ball-core/) (release date 5 March 2026), [TwistyPuzzles museum 401](https://twistypuzzles.com/museum/museum_showitem.php?pkey=401) (Trajber's Octahedron).

## Pieces and moves

26 pieces, 56 coloured areas (7 a face).

| Piece | Count | Colours | On a 3×3×3 |
| --- | --- | --- | --- |
| Corner | 6 | 4 | centre |
| Edge | 12 | 2 | edge |
| Face triangle | 8 | 1 | corner |

- `U D F B R L`: a corner layer, 90° clockwise; `'` anticlockwise, `2` half turn.
- `2U 2F 2R`: the middle layer under U, F or R. The **Middle** click mode (key `J`) turns these by clicking.
- Because the corner pieces carry four colours, their rotation shows (unlike a Rubik's Cube centre). A face triangle's twist does not show.

## Colours

| Face | Colour | Opposite |
| --- | --- | --- |
| DFL | white | UBR yellow |
| DBL | red | UFR orange |
| DFR | blue | UBL green |
| UFL | purple | DBR grey |

The face names are our choice of how to hold it. The arrangement comes from the pictures: orange, blue, white, purple clockwise round one corner (two marketing renders); white's neighbours blue, red, purple in that order (the product picture); grey beside blue and red (an exploded render); green and grey beside orange's side of the puzzle (an inside view). **Yellow's place follows by elimination** (a sliver of it shows next to grey).

## Cut distance

One free number: how far the cuts are from the centre, with a corner at 1. `tools/octahedra/dual_fit.py` fits it, with the camera, to the lines of three pictures (the camera starts from the octahedron's corners only):

| Picture | Fitted |
| --- | --- |
| product picture (solved) | 0.220 |
| maker's render (solved) | 0.212 |
| maker's render, F layer at 45° | 0.219 |

`CUT = 0.22`.

## Look

Stickerless (`src/octahedra/render/stickerless.ts`, spec field `stickerless`): a body in the colours of its outer faces all the way through (`src/render/through.ts`), and on every outer face a coloured cap with a rounded top edge and rounded corners, mitred where two colours meet at an edge of the octahedron. No border. Cap walls and the thin floor under each cap have the same colour; the real puzzle's pale core is not shown. The maker's logo is left off.

## Scramble

25 random turns of corner and middle layers, never the same axis twice running, every one listed and played. Measured by what is seen (400 seeds each; chance is 0.125):

| Turns | slot shows its own colour (corner / edge / triangle) | both sides of a seam alike (corner–edge / edge–triangle) |
| --- | --- | --- |
| 5 | 0.227 / 0.214 / 0.195 | 0.315 / 0.276 |
| 10 | 0.136 / 0.128 / 0.135 | 0.177 / 0.160 |
| 15 | 0.130 / 0.122 / 0.128 | 0.139 / 0.138 |
| 20 | 0.126 / 0.120 / 0.119 | 0.129 / 0.130 |
| 25 | 0.129 / 0.127 / 0.122 | 0.125 / 0.132 |
| 60 | 0.128 / 0.128 / 0.118 | 0.129 / 0.125 |

`npx vitest run -c tools/octahedra/vitest.config.ts dual_mixing --disableConsoleIntercept`

## Photo layover

The app's final meshes, rendered through a camera fitted to each picture (only the camera; the cuts and shapes are the app's), against three of the maker's pictures. Sheets (photo, render, blend, outlines, the photo's patches, line difference) are in `fit-out/dual/layover/`.

- **Tiles:** Dice of every cap against the patch of the picture it lies on. The patches are cut from the picture by a watershed on its own gradient; the model only gives one dot to start each one.
- **Lines:** Dice of the model's outlines and the picture's edges, both 7 px wide on a 700 px crop.
- **Perturbed:** the same model with every cut 10% further from (wide) or nearer to (deep) the centre, each with its own best camera.

| Picture | Tiles | corner / edge / triangle | Lines | Tiles wide / deep | Lines wide / deep |
| --- | --- | --- | --- | --- | --- |
| product picture, solved | **0.927** | 0.936 / 0.934 / 0.809 | 0.693 | 0.873 / 0.860 | 0.487 / 0.558 |
| maker's render, solved | **0.934** | 0.949 / 0.945 / 0.810 | 0.607 | 0.853 / 0.896 | 0.462 / 0.577 |
| maker's render, F layer at 45° | **0.901** | 0.930 / 0.878 / 0.924 | 0.721 | 0.820 / 0.858 | 0.530 / 0.607 |

Colour: every cap seen (21, 28, 28) has the colour of the patch under it.

Read this with care:

- The tile score passes 0.85 on all three, but it is loose: a 10% error in the cut costs only 0.04 to 0.08, and some perturbed models still pass 0.85. The face triangles feel the cut most.
- **The line score does not reach 0.85** for any model. The picture has two edges at every seam plus highlights, the model one thin gap. It does separate right from wrong, clearly on two pictures and narrowly (0.607 against 0.577) on the render.
- The same three pictures were used to fit the cut. Each was fitted on its own, so any one of them predicts the other two.

```
npx vitest run -c tools/octahedra/vitest.config.ts dual_mesh
PYTHONUTF8=1 python tools/octahedra/dual_fit.py
PYTHONUTF8=1 python tools/octahedra/dual_layover.py      # sheets in fit-out/dual/layover/
```

## Guesses and limits

- Edge length (68 mm), cap depth, bevel and corner radius are judged by eye.
- Yellow's face is by elimination.
- All three layover pictures are the maker's own, and at least two are renders, not camera photos. No owner's photo was looked for beyond the shop pages.
- The inside (ball core, magnets, moulded feet) is not modelled: pieces are solid.
