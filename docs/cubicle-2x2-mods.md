# Fourteen 2×2 shape mods from TheCubicle

Tetrahedra, stars, rhombohedra, twisted, squashed and round cubes. Thirteen have the three cuts of a 2×2×2 through the middle, some with more layers on top; the Pyraminx Diamond is a 3×3×3 without its edges.
They are a family of the generic engine [`src/assorted`](../src/assorted), described in [assorted.md](assorted.md), in the file [`pocket.ts`](../src/assorted/families/pocket.ts).

| Puzzle | `?puzzle=` | What it is | Pieces |
|---|---|---|---|
| [QiYi Pyramorphix](https://www.thecubicle.com/products/qiyi-pyramorphix) | `qiyi-pyramorphix` | 2×2×2 as a tetrahedron, stickerless | 8 |
| [MoZhi Pyramorphinx](https://www.thecubicle.com/products/mozhi-pyramorphinx) | `mozhi-pyramorphinx` | The same with stickers on black | 8 |
| [Meffert's Pyraminx Diamond](https://www.thecubicle.com/products/mefferts-pyraminx-diamond) | `mefferts-pyraminx-diamond` | Octahedron that turns about its six tips | 14 |
| [Calvin's Pyraminx Star 2×2](https://www.thecubicle.com/products/calvins-pyraminx-star-2x2) | `calvins-pyraminx-star-2x2` | Two tetrahedra through each other | 8 |
| [Meffert's PyraStar](https://www.thecubicle.com/products/mefferts-pyrastar) | `mefferts-pyrastar` | The same in Meffert's colours | 8 |
| [LimCube 2×2 Transform Pyraminx](https://www.thecubicle.com/products/fangshi-limcube-2x2-transform-pyraminx) | `fangshi-limcube-2x2-transform-pyraminx` | Pyramorphix with a turning circle at every edge | 32 |
| [LimCube 2×2 Transform Rhombohedron II](https://www.thecubicle.com/products/limcube-2x2-transform-rhombohedron-ii) | `limcube-2x2-transform-rhombohedron-ii` | 2×2×2 whose eight corners turn too | 32 |
| [LimCube Rhombohedron III](https://www.thecubicle.com/products/limcube-rhombohedron-iii) | `limcube-rhombohedron-iii` | Trefoil Pyraminx as a rhombohedron · two tips lock layers | 62 |
| [LimCube 2×2 Frame Pyraminx](https://www.thecubicle.com/products/fangshi-limcube-2x2-frame-pyraminx) | `fangshi-limcube-2x2-frame-pyraminx` | Twelve open frames round a 2×2×2 ball · frames stop each other | 12 |
| [DianSheng Galaxy Penrose 2×2](https://www.thecubicle.com/products/diansheng-galaxy-penrose-2x2) | `diansheng-galaxy-penrose-2x2` | Cube with three round edges and three colours | 8 |
| [Calvin's Twisted 2×2](https://www.thecubicle.com/products/calvins-twisted-2x2) | `calvins-twisted-2x2` | Twisted by a quarter turn from top to bottom | 8 |
| [DianSheng Galaxy Squished 2×2](https://www.thecubicle.com/products/diansheng-galaxy-squished-2x2) | `diansheng-galaxy-squished-2x2` | Squashed along a long diagonal | 8 |
| [DianSheng Galaxy Barrel 2×2](https://www.thecubicle.com/products/diansheng-galaxy-barrel-2x2) | `diansheng-galaxy-barrel-2x2` | A barrel | 8 |
| [DianSheng Galaxy X2 Cube](https://www.thecubicle.com/products/diansheng-x2-cube) | `diansheng-x2-cube` | 2×2×2 set at 45° to the sides | 8 |

Pieces are those that can be seen when solved. The Frame Pyraminx has the eight parts of its ball as well.

## Geometry

All proportions are in `POCKET_SIZES`. A cube is [-1, 1]³; a tetrahedron has its tips on four corners of it.

- **Pyramorphixes, stars, X2.** Flat cuts through the middle and flat sides: nothing to fit but the borders of the stickers.
- **Transform Pyraminx.** Six cones about the middles of the edges, tip 0.3 from the middle, slope 1.26; each is cut into four petals by the halves.
- **Rhombohedron II.** An octahedron with a tetrahedron on two opposite sides. Eight cones about the corners, half angle 52°. At 54.7° they would meet in the six tips of the octahedron; the photos show small holes there.
- **Rhombohedron III.** Eight flat caps at a third of the octahedron's distance. The two long tips are one piece each: the caps beside them are not cut through them.
- **Frame Pyraminx.** Plates 0.09 thick with bars 0.11 wide, on a ball of radius 0.5. The windows have round corners and a sloping rim, and are cut after the edges are rounded.
- **Penrose.** Two sides run into each other over an edge of radius 1, half the edge of the cube; the three round edges do not touch.
- **Squished.** Shortened to 0.53 along the diagonal through the white-blue-red corner. The cuts stay square to each other, so they run askew over the sides.
- **Twisted.** The four upright sides are ruled surfaces between the turned top and bottom edges.
- **Barrel.** Radius 1, half height 0.98.
- **Pyraminx Diamond.** Holes 0.2 and triangles 0.225 of a side's height from its edges, both with round corners. The triangles are level with the sides. Each tip is one piece: `stops` in its look ends the rounding of an edge at the inside corners of a hole, where it would run on as a groove across the tip.

## Moves

- **Halves** `U D F B R L`, by 90°. The X2 has `U D` and the upright halves `FR BR BL FL`.
- **Transform Pyraminx:** circles `u d f b r l`, by 90°. **Rhombohedra:** corners `UFR` … `DBL`, by 120°.
- **Rhombohedron III:** when solved only the corners `UFR` and `DBL` turn; the tips lie across the other six. After a quarter turn of a half four corners are free.
- **Frame Pyraminx:** edges `u d f b r l`, by 45°. A half of the ball turns only when the four edges beside it lie along its axis, and an edge does not turn through a neighbour that is in its way. This is
  the mechanism of the [Discrete Pyraminx](../src/discretepyraminx), whose search for a way past each other is used here. How far the inner ends of the frames reach in (`foot`) was measured on two photos; every value from 0.14 to 0.5 gives
  the same rules, and at 0.11 the edges could never be lined up, which the real puzzle can.
- A layer that is locked has a red button. Layers named in small letters have the number keys, since Shift reverses a turn.

## Scrambles

Every turn is a real one, shown in the Scramble card and played from solved; undo takes it all back.

- **Always free** (all but the two below): 20 to 40 random turns. Those that change shape end out of shape. The two stars and the Diamond keep theirs whatever is turned.
- **Rhombohedron III:** 45 turns, each picked among the layers that are free at that moment. About half of them are corners.
- **Frame Pyraminx:** random turns would hardly ever free the ball. Nine rounds: the edges are walked past each other until the four beside a random axis are lined up, some are turned end for end, and a half of the ball
  turns. The last walk leaves the edges out of shape. About 70 turns.

How well it mixes, over 40 seeds (`mixing.gen.ts`): the share of pieces still at home, and of neighbours still side by side as when solved.

| Puzzle | Turns | Home | Together | Puzzle | Turns | Home | Together |
|---|---|---|---|---|---|---|---|
| QiYi Pyramorphix | 25 | .13 | .05 | LimCube Rhombohedron III | 45 | .05 | .05 |
| MoZhi Pyramorphinx | 25 | .13 | .05 | LimCube 2×2 Frame Pyraminx | 71 | .01 | .07 |
| Meffert's Pyraminx Diamond | 25 | .50 | .04 | DianSheng Galaxy Penrose 2×2 | 25 | .05 | .03 |
| Calvin's Pyraminx Star 2×2 | 20 | .13 | .05 | Calvin's Twisted 2×2 | 25 | .03 | .04 |
| Meffert's PyraStar | 20 | .13 | .05 | DianSheng Galaxy Squished 2×2 | 25 | .06 | .04 |
| LimCube 2×2 Transform Pyraminx | 40 | .07 | .05 | DianSheng Galaxy Barrel 2×2 | 25 | .03 | – |
| LimCube 2×2 Transform Rhombohedron II | 35 | .06 | .06 | DianSheng Galaxy X2 Cube | 25 | .04 | .06 |

The Diamond's six tips only turn on the spot, so they always count as home; its triangles are mixed. The middles of the barrel's pieces are too far apart for the second measure.

## Checks against photos

The final meshes are laid over product photos by a fitted camera (`layover.gen.ts`, then `lay.py`), as in [assorted.md](assorted.md). The score is the Dice overlap of the stickers, colour by colour; for puzzles without
stickers that of the coloured faces, and the cut lines are scored alone. "Wrong" is the same puzzle with deliberately wrong cuts under the same camera. The Frame is open, so `frame.py` compares its coloured areas, windows and all.

| Puzzle | Photo | Outline | Right | Wrong | Lines right / wrong |
|---|---|---|---|---|---|
| QiYi Pyramorphix | `qiyi-pyramorphix-1.jpg` | 0.971 | 0.976 (faces) | 0.976 (faces) | 0.355 / 0.095 |
| MoZhi Pyramorphinx | `mozhi-pyramorphinx-1.jpg` | 0.968 | 0.931 | 0.754 | 0.938 / 0.546 |
| MoZhi Pyramorphinx | `mozhi-pyramorphinx-3.jpg` | 0.97 | 0.922 | 0.766 | 0.917 / 0.549 |
| Meffert's Pyraminx Diamond | `eridian-1.jpg` | 0.94 | 0.887 | 0.792 | 0.885 / 0.719 |
| Meffert's Pyraminx Diamond | `mefferts-pyraminx-diamond-1.jpg` | 0.96 | 0.903 | 0.794 | 0.946 / 0.757 |
| Calvin's Pyraminx Star 2×2 | `calvins-pyraminx-star-2x2-1.jpg` | 0.984 | 0.915 | 0.798 | 0.889 / 0.767 |
| Calvin's Pyraminx Star 2×2 | `calvins-pyraminx-star-2x2-2.jpg` | 0.983 | 0.932 | 0.863 | 0.917 / 0.822 |
| Meffert's PyraStar | `mefferts-pyrastar-1.jpg` | 0.971 | 0.905 | 0.795 | 0.82 / 0.712 |
| LimCube 2×2 Transform Pyraminx | `limcube-2x2x2-transform-pyraminx-series-cubes-14.jpg` | 0.97 | 0.984 (faces) | 0.983 (faces) | 0.657 / 0.382 |
| LimCube 2×2 Transform Pyraminx | `fangshi-limcube-2x2-transform-pyraminx-1.jpg` | 0.975 | 0.988 (faces) | 0.642 (faces) | 0.577 / 0.406 |
| LimCube 2×2 Transform Rhombohedron II | `cubezz-6119-1.jpg` | 0.939 | 0.887 (faces) | 0.846 (faces) | 0.564 / 0.324 |
| LimCube 2×2 Transform Rhombohedron II | `limcube-2x2-transform-rhombohedron-ii-1.jpg` | 0.918 | 0.962 (faces) | 0.714 (faces) | 0.506 / 0.42 |
| LimCube Rhombohedron III | `lc-trefoil-tetrahedron-7.jpg` | 0.962 | 0.981 (faces) | 0.976 (faces) | 0.606 / 0.444 |
| LimCube Rhombohedron III | `lc-trefoil-tetrahedron-8.jpg` | 0.975 | 0.981 (faces) | 0.983 (faces) | 0.62 / 0.433 |
| LimCube 2×2 Frame Pyraminx | `limcube-framework-pyraminx-hollow-cube-1.jpg` | – | 0.891 (areas) | 0.857 (areas) | – |
| LimCube 2×2 Frame Pyraminx | `limcube-framework-pyraminx-hollow-cube-8.jpg` | – | 0.904 (areas) | 0.865 (areas) | – |
| DianSheng Galaxy Penrose 2×2 | `diansheng-galaxy-penrose-2x2-1.jpg` | 0.994 | 0.992 (faces) | 0.562 (faces) | 0.824 / 0.291 |
| DianSheng Galaxy Penrose 2×2 | `diansheng-galaxy-penrose-2x2-1.jpg` | 0.986 | 1 (faces) | 0.309 (faces) | 0.711 / 0.339 |
| Calvin's Twisted 2×2 | `calvins-twisted-2x2-2.jpg` | 0.988 | 0.875 | 0.742 | 0.852 / 0.613 |
| Calvin's Twisted 2×2 | `calvins-twisted-2x2-4.jpg` | 0.987 | 0.863 | 0.66 | 0.867 / 0.628 |
| DianSheng Galaxy Squished 2×2 | `diansheng-galaxy-squished-2x2-1.jpg` | 0.936 | 0.969 (faces) | 0.969 (faces) | 0.735 / 0.27 |
| DianSheng Galaxy Squished 2×2 | `diansheng-galaxy-squished-2x2-3.jpg` | 0.986 | 0.981 (faces) | 0.981 (faces) | 0.839 / 0.386 |
| DianSheng Galaxy Barrel 2×2 | `diansheng-galaxy-barrel-2x2-1.jpg` | 0.98 | 0.955 (faces) | 0.617 (faces) | 0.736 / 0.438 |
| DianSheng Galaxy Barrel 2×2 | `diansheng-galaxy-barrel-2x2-3.jpg` | 0.977 | 0.943 (faces) | 0.376 (faces) | 0.703 / 0.322 |
| DianSheng Galaxy X2 Cube | `diansheng-x2-cube-1.jpg` | 0.988 | 0.973 (faces) | 0.972 (faces) | 0.673 / 0.239 |
| DianSheng Galaxy X2 Cube | `diansheng-x2-cube-2.jpg` | 0.979 | 0.957 (faces) | 0.949 (faces) | 0.547 / 0.21 |

All 26 scores are above 0.85. To be read with care:

- **"Faces"** compares where the coloured areas of a stickerless puzzle end, not which colour they have; and it says little about cuts between parts of one colour. There the lines count: they are above the wrong
  model everywhere, but low in themselves, as such seams hardly show in a photo. Which colour is where was compared by eye.
- **Frame Pyraminx:** weak evidence. In the wrong model only the cuts are moved by 0.05 and the windows stay as they are, so it scores nearly as well (0.86). The sizes of the bars rest on measurements in the photos.
- **Penrose:** both views are from one product picture.
- **One photo only:** QiYi Pyramorphix and Meffert's PyraStar.

## Guesses

- **QiYi Pyramorphix:** its fourth side, never seen in a photo, is taken to be blue.
- **One photo only:** QiYi Pyramorphix and Meffert's PyraStar. The back of the PyraStar follows Calvin's star: parallel sides have the same colour.
- **Frame Pyraminx:** which edges stop which follows from the shape of the frames, not from a video of the puzzle.
- **Pyraminx Diamond:** the inside below the arms.

There are no solver ladders for these puzzles.

## Sources

The fourteen product pages above. Photos also from cubein.cn ([Trefoil](https://cubein.cn/products/lc-trefoil-tetrahedron), [Transform series](https://cubein.cn/products/limcube-2x2x2-transform-pyraminx-series-cubes), Framework Pyraminx),
[cubezz.com](https://www.cubezz.com/Buy-6119-Funs) (Rhombohedron II) and a [review of the Pyraminx Diamond](https://eridianshores.wordpress.com/2024/06/12/cube-review-3-the-pyraminx-diamond/).
Through search results: the twistypuzzles.com museum ([Transform series](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=6471), [Pyraminx Diamond](https://twistypuzzles.com/museum/museum_showitem.php?pkey=4802),
[Pyrastar](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=627)) and forum ([Framework Pyraminx](https://twistypuzzles.com/forum/viewtopic.php?t=33089), [Trefoil](https://twistypuzzles.com/forum/viewtopic.php?t=37055)),
and a [printable Transform Octahedron](https://www.printables.com/model/1132128-2x2-transform-pyraminx-octahedron-ii-limcube-puzzl).

## Tools

`sh tools/assorted/pocket.sh [id…]` makes the meshes and layovers of these puzzles, `python tools/assorted/frame.py` the Frame's. Tests: `tests/assorted/pocket.test.ts` and the shared ones beside it. After a change to a spec run `npm run bake`.
