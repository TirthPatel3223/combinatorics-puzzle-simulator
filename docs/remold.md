# Thirty Skewb, minx and Pyraminx mods from TheCubicle

Puzzles that turn like a Skewb, Megaminx, Kilominx, Gigaminx, Pyraminx, Dino Cube or 3×3×3 but have another shape. One engine draws them all:
[`src/remold`](../src/remold). A puzzle is a body (planes, balls, cylinders, cones, domes, twisted sides), cuts, and the layers that turn; `specs.ts` holds
the thirty, and every measured size is in `config.ts` with a note.

Thirty-four more puzzles run on it: Skewbs, Dino, Redi, Ivy and Rex Cubes and the jumbling 4-Corner Cubes. They have their own page, [remold-cubes.md](remold-cubes.md). The QJ Tetrakaidecahedron, a Skewb in a
truncated octahedron, is on the page of the [3×3 solids](gridmods-solids.md). Four more cores in other solids are in [remold-solids.md](remold-solids.md).

| Puzzle | `?puzzle=` | Mechanism | Turns | Pieces seen |
|---|---|---|---|---|
| [QJ Skewb Diamond](https://www.thecubicle.com/products/qj-skewb-diamond) | `qj-skewb-diamond` | Skewb in an octahedron | halves 120° | 14 |
| [QJ Skewb Ultimate](https://www.thecubicle.com/products/qj-skewb-ultimate) | `qj-skewb-ultimate` | Skewb in a dodecahedron | halves 120° | 14 |
| [Meffert's Skewb Xtreme](https://www.thecubicle.com/products/mefferts-skewb-xtreme) | `mefferts-skewb-xtreme` | Skewb in a cube with notched edges | halves 120° | 14 |
| [QiYi Twisty Skewb](https://www.thecubicle.com/products/qiyi-twisty-skewb) | `qiyi-twisty-skewb` | Skewb in a cube wrung by 90° | halves 120° | 14 |
| [MoYu Fisher Skewb](https://www.thecubicle.com/products/moyu-fisher-skewb) | `moyu-fisher-skewb` | Skewb turned by 45° in a cube | halves 120° | 14 |
| [Lee Mirror Skewb](https://www.thecubicle.com/products/lee-mirror-skewb) | `lee-mirror-skewb` | Skewb, off centre | halves 120° | 14 |
| [FangCun Ghost Skewb](https://www.thecubicle.com/products/fangcun-ghost-skewb) | `fangcun-ghost-skewb` | Skewb, tilted, one half askew | halves 120°, line-up 27.7° | 14 |
| [mf8 Skewskewb](https://www.thecubicle.com/products/mf8-skewskewb-cube) | `mf8-skewskewb` | Skewb turned by 60° about a corner of the cube | halves 120° | 14 |
| [QiYi Sail Skewb](https://www.thecubicle.com/products/qiyi-sail-skewb) | `qiyi-sail-skewb` | Skewb | halves 120° | 14 |
| [Z Pillowed Skewb](https://www.thecubicle.com/products/z-pillowed-skewb) | `z-pillowed-skewb` | Skewb with puffed-up faces | halves 120° | 14 |
| [QJ Skewb Dodecahedron](https://www.thecubicle.com/products/qj-skewb-dodecahedron) | `qj-skewb-dodecahedron` | Skewb in a rhombic dodecahedron | halves 120° | 14 |
| [QJ Skewb Megaminx](https://www.thecubicle.com/products/qj-skewb-megaminx) | `qj-skewb-megaminx` | 3×3×3 in a dodecahedron | layers 90° | 26 |
| [GalaxyPuzzle Icosaminx](https://www.thecubicle.com/products/galaxypuzzle-icosaminx) | `galaxy-icosaminx` | Megaminx in an icosahedron | corners 72° | 62 |
| [Ghost Megaminx](https://www.thecubicle.com/products/ghost-megaminx) | `ghost-megaminx` | Megaminx, tilted, two layers askew | faces 72°, line-up 36° and 26.5° | 62 |
| [Ghost Gigaminx](https://www.thecubicle.com/products/ghost-gigaminx-ge-mod) | `ghost-gigaminx` | Gigaminx, tilted, three faces askew, two layers each | faces and slices 72°, six line-up turns | 242 |
| [Lee Mirror Kilominx](https://www.thecubicle.com/products/lee-mirror-kilominx-cube) | `lee-mirror-kilominx` | Kilominx, off centre | faces 72° | 20 |
| [Evgeniy Bubbleminx](https://www.thecubicle.com/products/evgeniy-bubbleminx) | `evgeniy-bubbleminx` | Megaminx with bowl-shaped cuts | faces 72° | 62 |
| [Calvin's Bai-Niao-Chao-Feng](https://www.thecubicle.com/products/calvins-bai-niao-chao-feng-twist-minx) | `calvins-bai-niao` | Megaminx with round cuts, turned by 36° | faces 72° | 62 |
| [Junior Megaminx Barrel V1](https://www.thecubicle.com/products/junior-megaminx-barrel-blue-red-yellow) | `megaminx-barrel-v1` | Kilominx in a cylinder | faces 72° | 20 |
| [Junior Megaminx Barrel V2](https://www.thecubicle.com/products/junior-megaminx-barrel-v2) | `megaminx-barrel-v2` | Kilominx in a cylinder | faces 72° | 20 |
| [Conaminx](https://www.thecubicle.com/products/conaminx) | `conaminx` | Pyraminx in a cone | corners and tips 120° | 11 |
| [Ahsoka Megaminx Ball](https://www.thecubicle.com/products/ahsoka-megaminx-ball-clear) | `ahsoka-megaminx-ball` | Megaminx in a ball | faces 72° | 62 |
| [Traiphum's Dinomorphix](https://www.thecubicle.com/products/traiphums-dinomorphix) | `traiphums-dinomorphix` | Dino Cube in a domed tetrahedron | points and faces 120° | 16 |
| [LeFun Ghost Pyraminx](https://www.thecubicle.com/products/lefun-ghost-pyraminx) | `lefun-ghost-pyraminx` | Halpern-Meier tetrahedron, tilted, one half askew | halves 120°, line-up 52.5° | 14 |
| [ShengShou Mirror Pyraminx](https://www.thecubicle.com/products/shengshou-mirror-pyramix) | `shengshou-mirror-pyraminx` | Jing’s Pyraminx, off centre | corners 120° | 14 |
| [YuXin Penrose Pyraminx](https://www.thecubicle.com/products/yuxin-black-penrose-pyraminx) | `yuxin-penrose-pyraminx` | Pyraminx with two round edges | corners and tips 120° | 14 |
| [Meffert's Pillowed Pyraminx](https://www.thecubicle.com/products/mefferts-pillowed-pyraminx) | `mefferts-pillowed-pyraminx` | Pyraminx with puffed-up faces | corners and tips 120° | 14 |
| [FanXin Pyraminx Mod V1](https://www.thecubicle.com/products/fanxin-pyraminx-mod-v1) | `fanxin-pyraminx-v1` | four tips and four rings | rings and tips 120° | 8 |
| [FanXin Pyraminx Mod V2](https://www.thecubicle.com/products/fanxin-pyraminx-mod-v2) | `fanxin-pyraminx-v2` | Pyraminx without tips, round cuts | corners 120° | 10 |
| [FanXin Pyraminx Mod V3](https://www.thecubicle.com/products/fanxin-pyraminx-mod-v3) | `fanxin-pyraminx-v3` | Jing’s Pyraminx, round cuts | corners 120° | 14 |

**None of the thirty jumbles.** The shop calls the Bai-Niao-Chao-Feng and the Skewskewb jumbling, but their mechanisms are a Megaminx and a Skewb that only
stand crooked in the body: a layer always turns by whole fifths or thirds, and nothing ever blocks it (a test turns every puzzle at random and checks that all
layers stay free). So they need no jumbling algorithms. What the ghosts need is a **line-up**, see below.

## How it works

- **Pieces** are found by sampling the body: points on the same side of every cut are one piece.
- **A turn is legal** when no piece lies across the edge of its layer. The panel shows blocked layers in red, and the pieces in the way light up.
- **Line-up turns.** Ghost Skewb, Ghost Megaminx, Ghost Gigaminx and Ghost Pyraminx are solved in a position where one or more layers stand at an odd angle, and most
  other layers are blocked. The lower-case buttons turn by exactly that angle. Scrambles start with them, so every turn of a scramble is a real one.
- **Solved** means that every sticker lies on the body again with its own colour, however the puzzle is held. One-colour puzzles are solved by shape alone. The
  Ahsoka ball has one picture across all pieces, so there every piece has one right place.
- **Scrambles** are random turns played one by one from solved, never the same layer twice in a row; tips come last, as the World Cube Association does it. Their
  length was chosen with `tools/remold/mixing.gen.ts`: it counts how many neighbouring pieces still sit together, and compares that with ten times as many turns.
- **The first picture** needs the pieces built, which takes the largest puzzles half a minute of computing. The page spreads it over up to eight workers.

### Mixing

Share of neighbouring pieces still together, in per cent, over 400 scrambles (60 for the Ghost Gigaminx). If the last two columns agree, more turns would not mix it further.

| Puzzle | Turns | Half the scramble | Scramble | Ten times as long |
|---|---|---|---|---|
| QJ Skewb Diamond | 14 | 13.0 | 8.5 | 8.3 |
| QJ Skewb Ultimate | 14 | 13.0 | 8.5 | 8.4 |
| Meffert's Skewb Xtreme | 14 | 12.9 | 8.5 | 8.2 |
| QiYi Twisty Skewb | 14 | 13.0 | 8.4 | 8.3 |
| MoYu Fisher Skewb | 14 | 13.0 | 8.5 | 8.3 |
| Lee Mirror Skewb | 14 | 13.1 | 8.4 | 8.3 |
| FangCun Ghost Skewb | 14 | 9.3 | 6.1 | 6.0 |
| mf8 Skewskewb | 14 | 13.0 | 8.5 | 8.4 |
| QiYi Sail Skewb | 14 | 13.0 | 8.4 | 8.2 |
| Z Pillowed Skewb | 14 | 13.0 | 8.4 | 8.3 |
| QJ Skewb Dodecahedron | 14 | 13.2 | 8.4 | 8.3 |
| QJ Skewb Megaminx | 30 | 8.0 | 5.0 | 5.0 |
| GalaxyPuzzle Icosaminx | 70 | 6.2 | 2.1 | 2.0 |
| Ghost Megaminx | 70 | 4.8 | 1.7 | 1.6 |
| Ghost Gigaminx | 150 | 3.7 | 1.3 | 1.2 |
| Lee Mirror Kilominx | 40 | 3.8 | 1.9 | 1.9 |
| Evgeniy Bubbleminx | 70 | 6.2 | 2.1 | 2.0 |
| Calvin's Bai-Niao-Chao-Feng | 70 | 6.2 | 2.1 | 2.0 |
| Junior Megaminx Barrel V1 | 40 | 3.8 | 1.9 | 1.9 |
| Junior Megaminx Barrel V2 | 40 | 3.8 | 1.9 | 1.9 |
| Conaminx | 18 | 15.2 | 13.2 | 13.1 |
| Ahsoka Megaminx Ball | 70 | 6.2 | 2.1 | 2.0 |
| Traiphum's Dinomorphix | 40 | 12.0 | 8.8 | 8.4 |
| LeFun Ghost Pyraminx | 18 | 8.2 | 6.8 | 6.5 |
| ShengShou Mirror Pyraminx | 18 | 13.8 | 12.0 | 12.0 |
| YuXin Penrose Pyraminx | 18 | 16.2 | 14.7 | 13.9 |
| Meffert's Pillowed Pyraminx | 18 | 18.4 | 16.9 | 16.4 |
| FanXin Pyraminx Mod V1 | 12 | 17.8 | 17.6 | 18.8 |
| FanXin Pyraminx Mod V2 | 18 | 10.5 | 8.3 | 8.0 |
| FanXin Pyraminx Mod V3 | 18 | 10.5 | 8.4 | 7.8 |

## Measurements and layover

Sizes were fitted to photos with a perspective camera (`fit.py`, `skewbs.py`, `minxes.py`, `pyras.py`, `tune.py`). Then the **final meshes** of the app were laid over
the photos (`export.gen.ts`, `layover.py`): only the camera is fitted there. Dice compares the stickers of the model with those of the photo; 1 is a perfect match.
"Moved cuts" is the same model with every cut 0.08 units off (the body reaches 1 from its middle to a face), with its own best camera, to show that the number tells
right from wrong. Puzzles of coloured plastic have no stickers to compare: there Dice is about the outline and the faces' colours, and **groove error** counts, the
median distance of the photo's dark lines from the model's grooves in per cent of the picture. Pictures: `fit-out/<puzzle>/`.

| Puzzle | Photo | Dice | Moved cuts | Groove error | Moved cuts |
|---|---|---|---|---|---|
| QJ Skewb Diamond | `dia1`, TheCubicle | 0.817 | 0.810 | – | – |
| QJ Skewb Diamond | `dia2`, TheCubicle | 0.855 | 0.838 | – | – |
| QJ Skewb Ultimate | `ult1`, TheCubicle | 0.949 | 0.823 | – | – |
| QJ Skewb Ultimate | `ult3`, CubeIn | 0.938 | 0.803 | – | – |
| QJ Skewb Ultimate | `ult4`, CubeIn | 0.949 | 0.819 | – | – |
| Meffert's Skewb Xtreme | `xt1`, CubeIn | 0.904 | 0.809 | – | – |
| Meffert's Skewb Xtreme | `xt2`, CubeIn | 0.908 | 0.816 | – | – |
| Meffert's Skewb Xtreme | `xt3`, TheCubicle | 0.905 | 0.814 | – | – |
| QiYi Twisty Skewb | `tw1`, KewbzUK | 0.884 | 0.795 | – | – |
| QiYi Twisty Skewb | `tw3`, KewbzUK | 0.913 | 0.815 | – | – |
| MoYu Fisher Skewb | `fisher1`, TheCubicle | 0.981 | 0.973 | 0.56 | 2.03 |
| Lee Mirror Skewb | `mirror1`, TheCubicle | 0.942 | 0.884 | – | – |
| Lee Mirror Skewb | `mirror2`, TheCubicle | 0.942 | 0.880 | – | – |
| FangCun Ghost Skewb | `ghost1`, TheCubicle | 0.927 | 0.841 | – | – |
| FangCun Ghost Skewb | `ghost2`, TheCubicle | 0.954 | 0.853 | – | – |
| mf8 Skewskewb | `skew2`, TheCubicle | 0.920 | 0.866 | – | – |
| mf8 Skewskewb | `skew3`, TheCubicle | 0.908 | 0.871 | – | – |
| QiYi Sail Skewb | `sail1`, TheCubicle | 0.953 | 0.853 | – | – |
| QiYi Sail Skewb | `sail2`, SpeedCubeShop | 0.949 | 0.846 | – | – |
| Z Pillowed Skewb | `pil1`, TheCubicle | 0.903 | 0.771 | – | – |
| Z Pillowed Skewb | `pil2`, TheCubicle | 0.889 | 0.760 | – | – |
| QJ Skewb Dodecahedron | `qd1`, TheCubicle | 0.874 | 0.808 | – | – |
| QJ Skewb Dodecahedron | `qd2`, TheCubicle | 0.867 | 0.797 | – | – |
| QJ Skewb Megaminx | `qm1`, TheCubicle | 0.875 | 0.773 | – | – |
| QJ Skewb Megaminx | `qm2`, TheCubicle | 0.922 | 0.753 | – | – |
| GalaxyPuzzle Icosaminx | `ico1`, TheCubicle | 0.940 | 0.758 | – | – |
| GalaxyPuzzle Icosaminx | `ico2`, TheCubicle | 0.949 | 0.754 | – | – |
| Ghost Megaminx | `gmm`, TheCubicle | 0.885 | 0.797 | – | – |
| Ghost Gigaminx | `gig0`, TheCubicle | 0.955 | 0.945 | 0.31 | 0.62 |
| Ghost Gigaminx | `gig1`, CubeIn | 0.946 | 0.960 | 0.31 | 0.56 |
| Ghost Gigaminx | `gig3`, CubeIn | 0.945 | 0.958 | 0.34 | 0.44 |
| Ghost Gigaminx | `gig6`, CubeIn | 0.954 | 0.951 | 0.34 | 0.66 |
| Ghost Gigaminx | `gig9`, CubeIn | 0.950 | 0.948 | 0.34 | 1.03 |
| Lee Mirror Kilominx | `kil`, TheCubicle | 0.909 | 0.719 | – | – |
| Evgeniy Bubbleminx | `bub1`, TheCubicle | 0.882 | 0.667 | – | – |
| Evgeniy Bubbleminx | `bub3`, TheCubicle | 0.882 | 0.670 | – | – |
| Calvin's Bai-Niao-Chao-Feng | `bai1`, SpeedCubeShop | 0.895 | 0.753 | – | – |
| Calvin's Bai-Niao-Chao-Feng | `bai2`, SpeedCubeShop | 0.903 | 0.767 | – | – |
| Calvin's Bai-Niao-Chao-Feng | `bai3`, TheCubicle | 0.912 | 0.752 | – | – |
| Junior Megaminx Barrel V1 | `bar1`, TheCubicle | 0.900 | 0.717 | – | – |
| Junior Megaminx Barrel V1 | `bar3`, SpeedCubeShop | 0.898 | 0.759 | – | – |
| Junior Megaminx Barrel V2 | `bar2`, TheCubicle | 0.801 | 0.540 | – | – |
| Junior Megaminx Barrel V2 | `bar4`, SpeedCubeShop | 0.875 | 0.572 | – | – |
| Conaminx | `con`, TheCubicle | 0.974 | 0.964 | 0.34 | 1.41 |
| Conaminx | `con2`, another shop | 0.961 | 0.963 | 0.31 | 1.44 |
| Ahsoka Megaminx Ball | `aho`, TheCubicle | 0.853 | 0.751 | – | – |
| Traiphum's Dinomorphix | `din4`, Puzzlcrate | 0.828 | 0.718 | – | – |
| Traiphum's Dinomorphix | `din5`, Puzzlcrate | 0.809 | 0.680 | – | – |
| Traiphum's Dinomorphix | `din6`, Puzzlcrate | 0.817 | 0.712 | – | – |
| LeFun Ghost Pyraminx | `lef1`, TheCubicle | 0.890 | 0.000 | – | – |
| LeFun Ghost Pyraminx | `lef2`, TheCubicle | 0.872 | 0.838 | – | – |
| ShengShou Mirror Pyraminx | `mir1`, TheCubicle | 0.875 | 0.814 | – | – |
| ShengShou Mirror Pyraminx | `mir2`, KewbzUK | 0.858 | 0.897 | – | – |
| ShengShou Mirror Pyraminx | `mir3`, KewbzUK | 0.891 | 0.840 | – | – |
| ShengShou Mirror Pyraminx | `mir4`, KewbzUK | 0.881 | 0.813 | – | – |
| YuXin Penrose Pyraminx | `pen1`, TheCubicle | 0.904 | 0.852 | – | – |
| YuXin Penrose Pyraminx | `pen2`, another shop | 0.912 | 0.855 | – | – |
| Meffert's Pillowed Pyraminx | `ppy3`, CubeIn | 0.854 | 0.798 | – | – |
| Meffert's Pillowed Pyraminx | `ppy4`, CubeIn | 0.888 | 0.828 | – | – |
| FanXin Pyraminx Mod V1 | `fan1`, TheCubicle | 0.970 | 0.942 | 0.31 | 0.84 |
| FanXin Pyraminx Mod V1 | `fc2`, CubeIn | 0.991 | 0.949 | 0.91 | 1.09 |
| FanXin Pyraminx Mod V2 | `fan2`, TheCubicle | 0.940 | 0.825 | 0.56 | 0.81 |
| FanXin Pyraminx Mod V2 | `fc1`, CubeIn | 0.956 | 0.863 | 1.09 | 1.31 |
| FanXin Pyraminx Mod V3 | `fan3`, TheCubicle | 0.943 | 0.945 | 0.44 | 0.91 |
| FanXin Pyraminx Mod V3 | `fc5`, CubeIn | 0.966 | 0.974 | 1.56 | 1.09 |

**Seven puzzles miss the goal of two independent photos at 0.85 or more:**

- **Only one usable photo:** MoYu Fisher Skewb, Lee Mirror Kilominx, Ghost Megaminx and Ahsoka Megaminx Ball. Other shops show the same picture, a scrambled puzzle or
  none. Their backs are not checked, nor is anything measured that the photo hides.
- **QJ Skewb Diamond:** 0.817 and 0.855, both from one photo of two puzzles **in their boxes**. The plastic window and glare hide so much that moved cuts score almost the
  same, so this photo proves little. The model rests on the mechanism: a Skewb in an octahedron has only one possible set of cuts.
- **Junior Megaminx Barrel V2:** 0.801 and 0.875. Fitting the sticker sizes again changed nothing; thin frames lose much for a few pixels.
- **Traiphum's Dinomorphix:** 0.81 to 0.83. Its rings are thin too. The printed logo and the glare on one corner are masked. Its "moved cuts" model has other domes and
  grooves, because its stickers follow the grooves.

Other notes on the numbers:

- **Most of these photos were also used for the fit.** So the numbers show that one set of sizes explains all photos of a puzzle, not that it was checked against unseen ones.
  The exception is the Ghost Gigaminx. `din5` and `din6` are two puzzles in one picture.
- The two QJ Skewb Dodecahedrons stand in one photo, in different positions.
- **Groove error decides** on the Fisher Skewb, Conaminx, Ghost Gigaminx and FanXin puzzles. On `fc5`, a small picture of the V3, moved cuts do no worse; on `fan3` they do.
- **Ghost Gigaminx:** the photos show it before its silver stickers were put on (it comes with three sets), so the mesh was laid over them without stickers. The angles were
  fitted to `gig1` alone; the other four photos, from other sides, then matched without another fit.
- ShengShou Mirror Pyraminx: `mir2`, taken from very low, disagrees with the other three by about 0.06 in one cut, and moved cuts fit it better. The other three agree.
- LeFun Ghost Pyraminx: on `lef1` the comparison of the moved cuts failed (0.000), which says nothing.
- A stickerless Twisty Skewb on white was left out: its white and red could not be told from background and plastic.

## What is a guess

- Everything on a side no photo shows, above all the far sides of the Ghost Megaminx. They are what the same mechanism makes of them.
- The odd angles of the ghosts come from the fits: 27.7°, 36° and 26.5°, 52.5°, and six angles of the Gigaminx.
- Inside the pieces: flat walls in black; on stickerless puzzles in the nearest of the piece's own outside colours (`src/render/through.ts`). No mechanism is drawn; the holes of the Kilominxes and the Windmill show a dark ball.
- The map on the Ahsoka ball was drawn for this model. It is not the one on the real ball.
- The borders are the same on every side of a sticker. On the real Mirror Pyraminx they are a little wider along the edges of the body.
- Some pieces show a sliver too thin for a sticker and have none there: four on the Mirror Skewb, five on the Ghost Skewb, eighteen on the Ghost Megaminx, ten on the
  Bai-Niao-Chao-Feng, one on the Ghost Pyraminx, about sixty on the Ghost Gigaminx.
- Names of the turns are the app's own where the puzzle has no usual notation.

## Not done

There is no solver ladder for these puzzles, so the "Solver rungs" link is hidden on their pages (`WITHOUT_LADDER` in `src/rungs/data.ts`).

## Tests

`tests/remold`: the pieces, stickers and free turns of each puzzle; that nothing ever blocks after the line-up; whole turns come round; twelve scrambles each play, read back
from their notation, and undo; and the final meshes are whole, stay inside the body and clear every cut in scrambled positions. A cut is a surface of revolution about the
axis of its turn, so a layer on its own side of it cannot touch the rest at any angle. The Windmill's cones reach past the cuts and have a test of their own.

## Sources

Shop pages and photos of [TheCubicle](https://www.thecubicle.com), CubeIn, KewbzUK, SpeedCubeShop and [Puzzlcrate](https://puzzlcrate.com/product/22247/) (Dinomorphix), and
[jaapsch.net](https://www.jaapsch.net/puzzles/dinocube.htm) for the Dino Cube. The photos are not in the repository (`dev-assets/` is ignored).

## Tools

```
npx vite-node tools/remold/check.gen.ts [ids]                   # pieces, stickers, free turns, a scramble there and back
npx vite-node tools/remold/mixing.gen.ts [ids] [scrambles]      # how well the scrambles mix
npx vite-node tools/remold/export.gen.ts <ids|all> [name] [{}]  # final meshes; '{"shift":0.08}' moves the cuts
python tools/remold/layover.py <ids|photo keys>                 # Dice and pictures in fit-out/<puzzle>
npx vite-node tools/remold/algorithms.gen.ts <id> [seconds] [n]  # algorithms that jumble a puzzle and bring it back into shape
python tools/remold/tune.py <id> <photos> <rounds> <size>=<value>:<step> …   # fits sizes of config.ts with the final meshes
python tools/remold/find.py, faces.py, pose.py                  # finds the camera of a new photo
ONLY=<ids> npx vitest run --config tools/remold/vitest.config.ts tools/remold/favicon.gen.ts   # public/favicons/<id>.svg
python tools/remold/jobs.py, node tools/remold/shot.mjs         # screenshots of the running app
```
