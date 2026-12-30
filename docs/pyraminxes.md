# 29 puzzles of the Pyraminx family

They share the engine of the [ten tetrahedra](tetrahedra.md), `src/tetra/`. `pyra.ts` holds the cuts, `pyraConfig.ts` every
fitted number, `pyraSpecs.ts` names, colours, borders and notation. `arrange.ts` finds the pieces by itself: it samples the
solid, sorts the spots by the side of each cut they lie on, and keeps one piece of every kind. A part turns when no piece lies
across its cut.

| `?puzzle=` | What turns | Pieces / coloured faces |
| --- | --- | --- |
| `moyu-pyraminx-duo` | four corners, each with the three triangles beside it | 8 / 16 |
| `moyu-corner-twist-pyraminx` | a 2x2x2 that turns about four corners only | 4 / 12 |
| `moyu-bead-pyraminx`, `moyu-boomerang-pyraminx`, `moyu-windmill-pyraminx` | four corners on round cuts, 120 degrees | 8 / 16, 6 / 12, 10 / 16 |
| `moyu-triangle-pyraminx`, `moyu-maple-leaf-pyraminx` | the same | 14 / 28, 10 / 24 |
| `yj-petal-pyraminx`, `calvins-time-wheel-pyraminx` | four corners and a disc of six petals on every face, 120 degrees | 34 / 48 |
| `calvins-crazy-pyraminx` | the Petal's mould in black with stickers ([crazy-tetrahedra.md](crazy-tetrahedra.md)) | 34 / 48 |
| `qiyi-coin-pyraminx` | four corners and a coin on every face, 120 degrees | 20 / 28 |
| `qiyi-clover-pyraminx`, `zepuzzles-tricky-pyraminx` | six edges by 90 degrees (hidden 3x3x3); shape-shifts | 22 / 28, 22 / 36 |
| `mefferts-professor-pyraminx`, `yuxin-5x5-pyraminx` | five layers on each of four axes | 54 / 100 |
| `shengshou-6x6-pyraminx`, `timur-royal-pyraminx` | six layers on each of four axes | 86 / 144 |
| `qj-jing-pyraminx`, `mefferts-flat-jing-pyraminx` | four corners, one cut each (Halpern-Meier tetrahedron) | 14 / 28 |
| `shengshou-void-pyraminx` | the same without its centres | 10 / 24 |
| `qiyi-tori-pyraminx` | four corners; four plates with a hole and six strips | 10 / 16 |
| `kanyon-fot-face-obstructed-tetrahedron` | four faces round fixed circles; two edges block them | 24 / 38 |
| `mefferts-tetraminx-mod`, `qiyi-dna-pyraminx` | Pyraminx without tips | 10 / 28, 10 / 24 |
| `qiyi-dimension-pyraminx`, `qiyi-volcano-pyraminx` | the ordinary Pyraminx, tips included | 14 / 36 |
| `lefun-gemini-pyraminx` | a tilted 1x3x3; four half turns | 9 / 24 |
| `lee-3-axis-mutabilis-pyraminx` | six wedges on three cuts through one line; half turns | 6 / 16 |
| `lanlan-star-pyraminx` | twelve overlapping parts, a corner and the edge beside it; jumbles from the first move | 35 / 64 |
| `mf8-oskar-more-madness-pyraminx` | six faces of a double pyramid; jumbles | 26 / 48 |

**Layers of the big ones.** On the Professor, 5x5, 6x6 and Royal the grooves are cones round the corner axes, not planes: with
planes no photo could be matched. In the photos all grooves meet in points. For a given bulge and slope that leaves one set of
heights (`tools/tetra/grid.py`), and it agrees with a free fit to within about 0.05 of the inscribed radius.

**Scrambles** are real moves from solved, listed and played one by one, and can be undone back to solved. Star and More Madness
stop at every angle where another part comes free. The clash check (`tests/tetra/roundMeshes*.test.ts`) intersects the drawn
solids of every puzzle solved, at two stages of a turn, once more after it, and after a whole scramble: no two parts share more than
0.05 cubic millimetres. `tools/tetra/play.mjs` plays every puzzle in a browser: example, buttons, a click, scramble, undo to solved.

## Variants

Some of these are one mechanism in several shells. They share an entry in the library, and the Variants tab beside the puzzle goes from one to the other
(`src/ui/variants.ts`); every one keeps its own link. They are the 5x5 (YuXin, Professor), the 6x6 (ShengShou, Royal), Jing's (flat, puffed),
the crazy ones with discs, the LimCube Trefoils and the ordinary Pyraminx (with DNA, Dimension, Volcano and Meffert's pillowed one). The YuXin 5x5 and Meffert's Professor differ in the curve of the faces, the borders and the maker only.
The Volcano and the FanXin V2 are finished but hidden from the production build (`UNRELEASED_PUZZLE_TABS`).

## Photo layovers

The Clover, Petal and Time Wheel were smoothed and the borders of the puffed ones evened out on 2026-12-26; the figures are from before.

Made as for the ten tetrahedra: final meshes, only the camera is fitted, "wrong" is the same model with its cuts about 10% off.
Groove is the median distance from the photo's grooves to the model's seams, in % of the picture's width. **On rows with a star the plastic
itself is coloured, so Dice covers whole faces and says nothing about the cuts; there only the groove column does.**

<!-- layovers -->
| Puzzle | Dice | Wrong | Groove % | Wrong |
| --- | --- | --- | --- | --- |
| Professor | 0.862, 0.663 | 0.622, 0.465 |  |  |
| YuXin 5x5 | 0.885 | 0.821 |  |  |
| ShengShou 6x6 * | 0.992 | 0.993 | 0.47 | 1.72 |
| Royal | 0.775, 0.841 | 0.569, 0.602 |  |  |
| Duo | 0.899, 0.914 | 0.864, 0.881 |  |  |
| Corner Twist * | 0.983, 0.991 | 0.984, 0.991 | 1.53, 0.31 | 1.37, 1.09 |
| Bead * | 0.986 | 0.986 | 1.12 | 1.44 |
| Boomerang * | 0.977 | 0.983 | 0.62 | 2.84 |
| Windmill * | 0.987, 0.989 | 0.987, 0.989 | 1.25, 0.44 | 1.37, 0.62 |
| Triangle * | 0.974 | 0.974 | 1.56 | 1.56 |
| Maple Leaf * | 0.989, 0.990 | 0.989, 0.989 | 1.19, 0.50 | 1.47, 0.87 |
| Petal * | 0.985, 0.984 | 0.984, 0.985 | 0.69, 0.66 | 1.37, 0.91 |
| Time Wheel | 0.781 | 0.673 |  |  |
| Coin | 0.889, 0.977 | 0.828, 0.975 | -, 0.87 | -, 1.41 |
| Clover | 0.892, 0.985 | 0.807, 0.949 | -, 1.03 | -, 1.22 |
| Jing | 0.907, 0.928 | 0.823, 0.825 |  |  |
| Flat Jing | 0.869 | 0.802 |  |  |
| Void | 0.904 | 0.848 |  |  |
| Tori * | 0.933, 0.885 | 0.926, 0.877 | 1.69, 1.84 | 2.31, 2.22 |
| FOT * | 0.987, 0.986 | 0.986, 0.986 | 0.47, 1.25 | 1.34, 1.53 |
| Tetraminx | 0.888 | 0.857 |  |  |
| DNA | 0.901 | 0.510 |  |  |
| Dimension | 0.782 | 0.579 |  |  |
| Volcano | 0.988, 0.855 | 0.988, 0.792 | 0.47, - | 1.19, - |
| Tricky | 0.862 | 0.764 |  |  |
| Gemini | 0.902, 0.898 | 0.832, 0.824 |  |  |
| Mutabilis | 0.924, 0.883 | 0.863, 0.801 |  |  |
| Star | 0.859 | 0.800 |  |  |
| More Madness | 0.901, 0.881 | 0.787, 0.747 |  |  |
<!-- /layovers -->

## Guesses and limits

- **Under 0.85 on four puzzles.** Every cut lands on the right groove there; what is off are tile edges and small shifts.
  - Royal, 0.775 and 0.841: the two photos, fitted freely, disagree about the bulge (radius 2.5 and 3.0). The model follows the museum's.
  - Professor, second photo, 0.663: that copy wears smaller stickers than the shop's, which reaches 0.862.
  - Dimension, 0.782: thin outlines, where a hair's shift costs a lot. Time Wheel, 0.781: its tiles sit slightly askew in the only photo.
- **Two layovers prove less than they seem to.** On the Triangle and on one Corner Twist photo the groove distance is no better than the wrong
  model's: the pattern matches by eye, but lies about 1.5% too low. On the Tori the right model wins only narrowly.
- One photo each: Bead, Boomerang, Triangle, Time Wheel, Void, Star, Tetraminx, Tricky, Dimension, DNA, YuXin 5x5, ShengShou 6x6 and
  Flat Jing. No second solved photo from another source was found.
- Colours nobody photographed: the lower faces of More Madness, the left and back caps of the Tetraminx, the green of the FOT, and
  the hidden faces of several others.
- Tricky keeps exact thirds, because inside it is a real 3x3x3; a free fit gives almost the same.
- Logos are not drawn. Mechanisms inside are simple cores. Sizes in millimetres are partly estimates.
- None of the 29 has a solver ladder. The photos are not in the repository (`dev-assets/` is ignored).

## Sources

- Product pages at [thecubicle.com](https://www.thecubicle.com), linked in the request by the names above, for photos and descriptions;
  [cubewerkz.com](https://cubewerkz.com/products/star-pyraminx) for the Star.
- TwistyPuzzles museum: [Gemini](https://www.twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=8447),
  [Royal](https://www.twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=1819) (86 pieces), and pkeys 8470, 8472, 8476, 3278, 2845, 1578, 1605.
- [Pyraminx Duo on Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Pyraminx_Duo.jpg) and
  [Wikipedia](https://en.wikipedia.org/wiki/Pyraminx_Duo).
