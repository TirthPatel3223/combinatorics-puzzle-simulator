# Nineteen edge-turners and copters from TheCubicle

Helicopter Cubes, Curvy Copters, LanLan's cubes with hearts, and LimCube's Morphos and Circle Pyramorphixes. They are families of the generic engine
[`src/assorted`](../src/assorted), described in [assorted.md](assorted.md): a puzzle is a body, cuts, and the parts that turn. The files are
[`copters.ts`](../src/assorted/families/copters.ts), [`hearts.ts`](../src/assorted/families/hearts.ts) and [`morpho.ts`](../src/assorted/families/morpho.ts).

| Puzzle | `?puzzle=` | What it is | Pieces |
|---|---|---|---|
| [Z Helicopter Cube](https://www.thecubicle.com/products/z-helicopter-cube) | `z-helicopter-cube` | Twelve edges turn, all cuts flat · jumbling | 32 |
| [Z Corner-Cut Helicopter Cube](https://www.thecubicle.com/products/z-corner-cut-helicopter-cube) | `z-corner-cut-helicopter-cube` | Helicopter Cube without its corners · eight golden triangles | 32 |
| [YuXin Corner Helicopter 2×2](https://www.thecubicle.com/products/yuxin-corner-helicopter-2x2) | `yuxin-corner-helicopter-2x2` | Halves by 90°, corners by 120°, edges by 180° | 64 |
| [mf8 3×3 Curvy Copter](https://www.thecubicle.com/products/mf8-3x3-curvy-copter) | `mf8-3x3-curvy-copter` | Edges and faces turn · small square centres · jumbling | 50 |
| [mf8 Curvy Copter III](https://www.thecubicle.com/products/mf8-curvy-copter-iii) | `mf8-curvy-copter-iii` | Deeper arcs that cross in the middle of a face · jumbling | 74 |
| [LanLan Honey Copter](https://www.thecubicle.com/products/lanlan-honey-copter) | `lanlan-honey-copter` | A Redi Cube with four hearts on every face | 20 |
| [LanLan Gear Honey Copter](https://www.thecubicle.com/products/lanlan-gear-honey-copter) | `lanlan-gear-honey-copter` | A 3×3 with hearts and hidden gears · half turns | 20 |
| [LanLan Clover Octahedron](https://www.thecubicle.com/products/lanlan-clover-octahedron-cube) | `lanlan-clover-octahedron-cube` | 24 discs, two on every edge · jumbling | 61 |
| [WitEden + SMAZ 2×2 Curvy Chop](https://www.thecubicle.com/products/smaz-2x2-curvy-chop-cube) | `smaz-2x2-curvy-chop-cube` | The upper half of a Curvy Copter · four edges turn | 21 |
| [Manish Cubo-Copter Plus](https://www.thecubicle.com/products/manish-cubo-copter-plus) | `manish-cubo-copter-plus` | Curvy Copter Plus as a cuboctahedron · jumbling | 68 |
| [Manish Hexacopter](https://www.thecubicle.com/products/manish-hexacopter) | `manish-hexacopter` | Curvy Copter in a hexagonal prism · every turn changes the shape | 44 |
| [LanLan Scopperil](https://www.thecubicle.com/products/lanlan-scopperil) | `lanlan-scopperil` | A 4×4 cut from a rhombic dodecahedron · one colour for every eighth | 56 |
| [LimCube Morpho Deidamia](https://www.thecubicle.com/products/fangshi-limcube-morpho-deidamia) | `fangshi-limcube-morpho-deidamia` | Skewb + Curvy Copter · jumbling | 96 |
| [LimCube Morpho Helena](https://www.thecubicle.com/products/fangshi-limcube-morpho-helena) | `fangshi-limcube-morpho-helena` | The Deidamia with split edges · jumbling | 120 |
| [LimCube Morpho Helenor Octavia](https://www.thecubicle.com/products/fangshi-limcube-morpho-helenor-octavia) | `fangshi-limcube-morpho-helenor-octavia` | 2×2 + Curvy Copter, two holes in every quarter · jumbling | 120 |
| [LimCube Morpho Marinita](https://www.thecubicle.com/products/fangshi-limcube-morpho-marinita) | `fangshi-limcube-morpho-marinita` | The Deidamia with 2×2 cuts and round holes · jumbling | 120 |
| [LimCube Venom Cube](https://www.thecubicle.com/products/fangshi-limcube-venom-cube) | `fangshi-limcube-venom-cube` | A hollow 2×2 of 24 frames whose edges turn | 24 |
| [LimCube Circle Pyramorphix I](https://www.thecubicle.com/products/limcube-circle-pyramorphix-i) | `limcube-circle-pyramorphix-i` | Pyramorphix with a turning circle in every side | 20 |
| [LimCube Circle Pyramorphix II](https://www.thecubicle.com/products/limcube-circle-pyramorphix-ii) | `limcube-circle-pyramorphix-ii` | Eight round layers, about the sides and the tips | 32 |

Pieces are those that can be seen when solved. Each Morpho has eight small hidden parts under its corners as well.

## Geometry

Proportions are in one object a family: `CURVY_33`, `CURVY_3`, `MANISH`, `OCTA`, `YUXIN`, `HONEY`, `GEARED`, `MORPHO`, `CIRCLE`. The cube is [-1, 1]³, and an edge axis points at the middle of an edge.
"Tip" is how far out on its axis a cone begins, "slope" how fast it opens.

- **Helicopter Cubes.** Twelve flat cuts, each through the middles of two faces and two corners. The Corner-Cut one is the same puzzle in a cuboctahedron: the eight triangles are all golden.
- **mf8 3×3 Curvy Copter.** Cones with tip 0.541 and slope 0.352, and a small square centre. The six faces turn too, once every edge beside them is home.
- **mf8 Curvy Copter III.** Tip −0.332, slope 1.093: the arcs of opposite edges cross at the middle of a face.
- **Curvy Chop.** Only the four upper edges (UF, UR, UB, UL) turn. The product photos show the yellow bottom with moulded petals and the lower corner triangles as one solid block, and the
  scrambled photo confirms it: the block is whole there. Its half turns swap pieces of different kinds, so the look of the solid stays and the colours mix.
- **Cubo-Copter Plus and Hexacopter.** The Curvy Copter's cones in a cuboctahedron and in a hexagonal prism stood on a corner. The Cubo-Copter has the extra cut of the Curvy Copter Plus on each wing.
- **Clover Octahedron.** Twenty-four discs, two on every edge, whose curved cut ends in the corner of the octahedron. Its curve was fitted to the outlines of the stickers on a face flattened
  from three photos, 0.9 px of 580 off on average. The discs stop only at 96.38° and 131.81°, never at 180°.
- **Honey Copter.** A Redi Cube: the eight corners turn. The outline of the hearts was traced from a flattened face and turned round the corner's axis.
- **Gear Honey Copter.** Only half turns. Hidden gears take the middle layer along at half the angle (`drags` in the spec), as in a Gear Cube. The hearts are arcs and the straight lines that touch them. Between the four hearts of a face lies a hollow, as on the photos of the real cube; its cuts end at a ball round the core, so that nothing can be seen through.
- **Scopperil.** A 4×4×4 inside a rhombic dodecahedron, cut at 0 and ±0.3; one colour for each eighth.
- **YuXin Corner Helicopter 2×2.** Three planes, eight corner cones, twelve edge cones; every one of the 26 layers is always free.
- **Morphos.** Twelve edge cones whose sides steepen towards the outside, so that a petal runs from the middle of a face to the cube's corner. With them come the four planes of a Skewb, and on the
  Marinita and the Octavia the three of a 2×2×2 as well. Helena's edges are split in two. On the Marinita the Skewb halves turn and the 2×2×2 halves do **not** (a buyer says so on
  [its product page](https://www.thecubicle.com/products/fangshi-limcube-morpho-marinita)); on the Octavia it is the other way round. Marinita has round holes near the corners, Octavia a second, smaller set inside.
- **Venom Cube.** A hollow 2×2×2 of 24 frames whose edges turn as well.
- **Circle Pyramorphixes.** A 2×2×2 cut as a tetrahedron, with a cone round every side (I) or every side and tip (II). On the I a circle is locked while a piece without a circle lies across it.

### Stops

| | Stops of an edge, besides 180° |
|---|---|
| Curvy Copters, Deidamia, Curvy Chop | 70.53°, 109.47° |
| Helena | the same and 35.26°, 144.74° |
| Marinita, Octavia | 70.53°, 109.47° and 54.74°, 125.26° |
| Clover Octahedron | 96.38°, 131.81° (no 180°) |

The Skewb halves also stop at 60° when the pieces allow it.

## Scrambles

Every turn is a real one, shown in the Scramble card and played from solved; undo takes it all back. A jumbling puzzle gets three parts: rounds of algorithms, plain turns that keep the shape,
and at the end a jumbling walk of legal turns that leaves it out of shape.

The algorithms were found with `tools/assorted/search.gen.ts` and picked with `choose.gen.ts`; they are in [`algorithms.ts`](../src/assorted/algorithms.ts). Each jumbles on the way, ends in the solved shape, and moves
pieces that plain half turns never move, or takes split pieces apart. Examples:

| Puzzle | Algorithm | What for |
|---|---|---|
| Helena | `UF- DFR DL- DFR DL+ UF+` | parts the two halves of an edge |
| Marinita | `UF- UBR' BL- UBR' BL+ UF+` | turns a Skewb half past two edges that stand aside |
| Octavia | `UF4- DB4- R2 DB4+ UF4+` | the same with a half of the 2×2×2 |
| Cubo-Copter Plus | `UF- UR+ FL+ UF FL- UR- UF2-` | parts the wings |

- **Curvy Chop.** There is no such algorithm: a search of all 217,000 states near solved found nothing that half turns do not do. It scrambles with 24 half turns and then the walk.
- **Hexacopter and Clover Octahedron** have hardly any plain turns that keep the shape, so algorithms and the walk do all the work. Three kinds of pieces of the Hexacopter and the 24 two-coloured edge pieces of the
  octahedron only move in the walk; no short algorithm for them was found.
- **Always free:** Honey, Gear Honey, YuXin, Venom, Scopperil and the Pyramorphixes scramble with random turns.

How well it mixes, over many seeds (`mixing.gen.ts`): the share of pieces still at home before the walk, and the largest group of pieces still together after it.

| Puzzle | Home | Largest group | Puzzle | Home | Largest group |
|---|---|---|---|---|---|
| Helicopter | .10 | .44 | Corner-Cut | .09 | .44 |
| 3×3 Curvy Copter | .04 | .58 | Curvy Copter III | .24 | .41 |
| Curvy Chop | .35 | .17 | Cubo-Copter Plus | .24 | .35 |
| Hexacopter | .37 | .17 | Clover Octahedron | .47 | .25 |
| Deidamia | .03 | .28 | Helena | .03 | .29 |
| Marinita | .03 | .29 | Octavia | .04 | .37 |

Without a walk (home share): YuXin .09, Venom .04, Scopperil .05, Pyramorphix I .09, II .06, Gear Honey .27, Honey .47 (its eight corners only turn on the spot).

## Checks against photos

The final meshes are laid over product photos by a fitted camera (`layover.gen.ts`, then `lay.py`), as in [assorted.md](assorted.md). The score is the Dice overlap of the stickers, colour by colour; for puzzles without
stickers that of the coloured faces, and the cut lines are scored alone. "Wrong" is the same puzzle with deliberately wrong cuts under the same camera.

| Puzzle | Photo | Outline | Right | Wrong | Lines right / wrong |
|---|---|---|---|---|---|
| Z Helicopter Cube | `z-helicopter-cube-0.jpg` | 0.978 | 0.893 | 0.787 | 0.941 / 0.846 |
| Z Helicopter Cube | `z-helicopter-cube-1.jpg` | 0.985 | 0.894 | 0.786 | 0.941 / 0.849 |
| Z Corner-Cut Helicopter Cube | `z-corner-cut-helicopter-cube-0.jpg` | 0.971 | 0.914 | 0.764 | 0.959 / 0.898 |
| Z Corner-Cut Helicopter Cube | `z-corner-cut-helicopter-cube-1.jpg` | 0.966 | 0.904 | 0.771 | 0.958 / 0.906 |
| YuXin Corner Helicopter 2×2 | `yuxin-corner-helicopter-2x2-0.jpg` | 0.985 | 0.965 (faces) | 0.965 (faces) | 0.527 / 0.356 |
| YuXin Corner Helicopter 2×2 | `yuxin-corner-helicopter-2x2-1.jpg` | 0.988 | 0.97 (faces) | 0.97 (faces) | 0.509 / 0.329 |
| YuXin Corner Helicopter 2×2 | `yuxin-corner-helicopter-2x2-3.jpg` | 0.975 | 0.998 (faces) | 0.998 (faces) | 0.643 / 0.287 |
| mf8 3×3 Curvy Copter | `mf8-3x3-curvy-copter-1.jpg` | 0.985 | 0.896 | 0.791 | 0.94 / 0.726 |
| mf8 3×3 Curvy Copter | `mf8-3x3-curvy-copter-2.jpg` | 0.985 | 0.863 | 0.852 | 0.581 / 0.494 |
| mf8 3×3 Curvy Copter | `mf8-3x3-curvy-copter-0.jpg` | 0.989 | 0.991 (faces) | 0.991 (faces) | 0.617 / 0.377 |
| mf8 Curvy Copter III | `mf8-curvy-copter-iii-0.jpg` | 0.988 | 0.921 | 0.812 | 0.968 / 0.706 |
| mf8 Curvy Copter III | `mf8-curvy-copter-iii-1.jpg` | 0.988 | 0.915 | 0.808 | 0.95 / 0.678 |
| mf8 Curvy Copter III | `mf8-curvy-copter-iii-jumbling-cube-6.jpg` | 0.981 | 0.708 | 0.705 | 0.415 / 0.402 |
| LanLan Honey Copter | `lanlan-honey-copter-2.jpg` | 0.984 | 0.88 | 0.788 | 0.91 / 0.77 |
| LanLan Honey Copter | `lanlan-honey-copter-3.jpg` | 0.988 | 0.889 | 0.791 | 0.889 / 0.748 |
| LanLan Honey Copter | `lanlan-honey-copter-0.jpg` | 0.989 | 0.891 | 0.8 | 0.962 / 0.867 |
| LanLan Gear Honey Copter | `lanlan-gear-honey-copter-0.jpg` | 0.982 | 0.882 | 0.729 | 0.942 / 0.7 |
| LanLan Clover Octahedron | `lanlan-clover-octahedron-cube-0.jpg` | 0.987 | 0.891 | 0.596 | 0.972 / 0.658 |
| LanLan Clover Octahedron | `lanlan-clover-octahedron-edge-turning-jumbling-puzzle-4.jpg` | 0.983 | 0.881 | 0.591 | 0.96 / 0.644 |
| LanLan Clover Octahedron | `lanlan-clover-octahedron-edge-turning-jumbling-puzzle-5.jpg` | 0.973 | 0.848 | 0.593 | 0.926 / 0.634 |
| WitEden + SMAZ 2×2 Curvy Chop | `smaz-2x2-curvy-chop-cube-0.png` | 0.985 | 0.869 | 0.831 | 0.858 / 0.813 |
| WitEden + SMAZ 2×2 Curvy Chop | `smaz-2x2-curvy-chop-cube-1.png` | 0.984 | 0.898 | 0.817 | 0.895 / 0.748 |
| WitEden + SMAZ 2×2 Curvy Chop | `smaz-2x2-curvy-chop-cube-2.jpg` | 0.965 | 0.877 | 0.828 | 0.965 / 0.913 |
| Manish Cubo-Copter Plus | `manish-cubo-copter-plus-by-calvins-puzzle-3.jpg` | 0.982 | 0.876 | 0.771 | 0.88 / 0.655 |
| Manish Cubo-Copter Plus | `manish-cubo-copter-plus-by-calvins-puzzle-5.jpg` | 0.986 | 0.915 | 0.77 | 0.956 / 0.708 |
| Manish Cubo-Copter Plus | `manish-cubo-copter-plus-3.jpg` | 0.985 | 0.852 | 0.749 | 0.863 / 0.669 |
| Manish Cubo-Copter Plus | `manish-cubo-copter-plus-6.jpg` | 0.977 | 0.885 | 0.77 | 0.891 / 0.647 |
| Manish Hexacopter | `calvins-puzzle-manish-hexacopter-3.jpg` | 0.99 | 0.873 | 0.841 | 0.817 / 0.747 |
| Manish Hexacopter | `calvins-puzzle-manish-hexacopter-5.jpg` | 0.982 | 0.87 | 0.843 | 0.865 / 0.817 |
| Manish Hexacopter | `calvins-puzzle-manish-hexacopter-12.jpg` | 0.988 | 0.882 | 0.858 | 0.851 / 0.789 |
| LanLan Scopperil | `lanlan-scopperil-0.jpg` | 0.962 | 0.78 | 0.595 | 0.858 / 0.75 |
| LanLan Scopperil | `lanlan-scopperil-1.jpg` | 0.957 | 0.796 | 0.605 | 0.867 / 0.753 |
| LimCube Morpho Deidamia | `limcube-morpho-deidamia-butterfly-puzzle-3.jpg` | 0.985 | 0.859 | 0.634 | 0.915 / 0.651 |
| LimCube Morpho Deidamia | `limcube-morpho-deidamia-butterfly-puzzle-12.jpg` | 0.982 | 0.838 | 0.689 | 0.866 / 0.655 |
| LimCube Morpho Deidamia | `limcube-morpho-deidamia-butterfly-puzzle-13.jpg` | 0.978 | 0.859 | 0.657 | 0.872 / 0.601 |
| LimCube Morpho Deidamia | `limcube-morpho-deidamia-butterfly-puzzle-6.jpg` | 0.986 | 0.977 (faces) | 0.527 (faces) | 0.554 / 0.293 |
| LimCube Morpho Helena | `limcube-morpho-helena-butterfly-puzzle-2.jpg` | 0.981 | 0.854 | 0.642 | 0.888 / 0.679 |
| LimCube Morpho Helena | `limcube-morpho-helena-butterfly-puzzle-5.jpg` | 0.985 | 0.856 | 0.671 | 0.892 / 0.677 |
| LimCube Morpho Helena | `limcube-morpho-helena-butterfly-puzzle-12.jpg` | 0.98 | 0.978 (faces) | 0.687 (faces) | 0.728 / 0.287 |
| LimCube Morpho Helenor Octavia | `fangshi-limcube-morpho-helenor-octavia-0.jpg` | 0.983 | 0.952 (faces) | 0.676 (faces) | 0.649 / 0.533 |
| LimCube Morpho Marinita | `limcube-morpho-marinita-butterfly-cube-2.jpg` | 0.982 | 0.978 (faces) | 0.576 (faces) | 0.722 / 0.3 |
| LimCube Morpho Marinita | `limcube-morpho-marinita-butterfly-cube-7.jpg` | 0.99 | 0.978 (faces) | 0.75 (faces) | 0.63 / 0.282 |
| LimCube Morpho Marinita | `fangshi-limcube-morpho-marinita-0.jpg` | 0.985 | 0.936 (faces) | 0.934 (faces) | 0.633 / 0.515 |
| LimCube Venom Cube | `fangshi-limcube-venom-cube-0.jpg` | 0.977 | 0.307 (faces) | 0.318 (faces) | 0.542 / 0.395 |
| LimCube Circle Pyramorphix I | `limcube-circle-pyramorphix-series-pyrastar-ii-12.jpg` | 0.951 | 0.97 (faces) | 0.97 (faces) | 0.574 / 0.313 |
| LimCube Circle Pyramorphix I | `limcube-circle-pyramorphix-i-0.jpg` | 0.949 | 0.965 (faces) | 0.964 (faces) | 0.475 / 0.25 |
| LimCube Circle Pyramorphix II | `limcube-circle-pyramorphix-series-pyrastar-ii-7.jpg` | 0.952 | 0.956 (faces) | 0.649 (faces) | 0.381 / 0.182 |
| LimCube Circle Pyramorphix II | `limcube-circle-pyramorphix-series-pyrastar-ii-13.jpg` | 0.965 | 0.968 (faces) | 0.966 (faces) | 0.607 / 0.42 |
| LimCube Circle Pyramorphix II | `limcube-circle-pyramorphix-ii-0.jpg` | 0.974 | 0.958 (faces) | 0.956 (faces) | 0.586 / 0.337 |

**Under the goal of 0.85 on two photos, or to be read with care:**

- **Scopperil:** 0.78 and 0.80. The lines agree (0.86), but in the photos the pieces stand slightly apart and off their places, and both photos show the same view.
- **Stickerless puzzles** (YuXin, Marinita, Octavia, both Pyramorphixes): the faces overlap well, but that says little about the cuts, so the line scores count. They are clearly above the wrong model and low in themselves,
  because seams between parts of one colour hardly show in a photo.
- **Curvy Copter III:** 0.92 on both photos with black plastic. The third shows white stickers on white plastic, where neither model can be told from the other.
- **Venom:** the score means nothing. The cube is hollow and its pieces sit loosely in the photo.
- **One photo only:** Gear Honey Copter, Octavia, Venom.

## Guesses

- **Clover Octahedron:** how the colours of its two halves face each other.
- **Scopperil:** the three eighths at the back (DFL blue, DBL white, DBR pink). The photo shows pink and green beside red.
- **Gear Honey Copter:** a half turn of a side turning the middle by a quarter follows LanLan's other gear cubes.
- **Morphos:** the depth of the round holes. **Venom:** the shape of the arms inside.
- **Circle Pyramorphix I:** that its tips have no layer of their own, read from the photos.

There are no solver ladders for these puzzles.

## Sources

Product pages of thecubicle.com, cubein.cn, speedcubeshop.com and kewbz.co.uk (photos). Through search results: the twistypuzzles.com museum (Helena 8269, Scopperil 3686, Circle Pyramorphix 8098, Copter 3×3×3 2249, Honey Copter 6462),
amazon.com (Marinita), puzzlemaster.ca (Helena), kubekings (Octavia, Deidamia), ziicube.com, hknowstore.com (Venom), store.tribox.com.

## Tools

In `tools/assorted`, run with `ONLY=<id> npx vitest run --config tools/assorted/vitest.config.ts <file>`: `layover.gen.ts` then `lay.py`, `mixing`, `search`, `choose`, `legal`, `stops`, `clash` (do pieces collide while turning),
`counts` and `favicon` (all `.gen.ts`). Tests: `tests/assorted`, above all `copters.test.ts`. After a change to a spec run `npm run bake`.
