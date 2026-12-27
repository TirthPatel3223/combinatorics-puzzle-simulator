# Crazy cubes: twenty-six cubes with circles

Cubes from TheCubicle whose faces have a circle cut into them. When a face turns, its circle either turns with it or stays where it is, and that is what makes them hard.
They run on the shared engine [`src/assorted`](../src/assorted) (see [assorted.md](assorted.md)); all of them are in
[`families/crazy.ts`](../src/assorted/families/crazy.ts), with the measured sizes in one table, `CRAZY_SIZES`.

| Group | Puzzles (`?puzzle=`) |
|---|---|
| 2×2×2 | `mf8-crazy-2x2-plus-type-000`, `-001`, `-011`; `shengshou-crazy-2x2`; `shengshou-full-function-crazy-2x2`; `super-crazy-2x2` |
| 3×3×3 | `dayan-mf8-crazy-3x3-2-faces`, `-4-faces`; `shengshou-crazy-3x3`; `calvins-full-function-crazy-3x3-center-locking` |
| 3×3×3 Plus | `dayan-mf8-crazy-3x3-plus-mercury`, `-venus`, `-earth`, `-mars`, `-jupiter`, `-saturn`, `-uranus`, `-neptune` |
| 3×3×2 | `diansheng-crazy-3x3x2` |
| 4×4×4 | `shengshou-crazy-4x4`, `-v2`, `-v3` |
| 5×5×5 | `shengshou-crazy-5x5-v1`, `-v2`, `-v3`, `-v4` |

## What turns

A "1" face takes its circle along. A "0" face leaves it: the ring turns round a circle that stands still.

- **The eight planets** differ only in which faces are 1. mf8's own chart gives them; the shop's descriptions contradict it for some, and the chart was followed.

  | Planet | Code | Circle goes along (1) | Circle stays (0) |
  |---|---|---|---|
  | Mercury | 1 | white | the other five |
  | Venus | 101 | white, yellow | the other four |
  | Earth | 11 | white, green | the other four |
  | Mars | 111 | white, green, yellow | the other three |
  | Jupiter | 0 | the other five | white |
  | Saturn | 010 | the other four | white, yellow |
  | Uranus | 00 | the other four | white, green |
  | Neptune | 000 | the other three | white, green, red |

- **2 Faces and 4 Faces:** the circled faces are 0 faces; the others have no circle. A quarter turn of a neighbour lays an uncut piece across a circle, and that face is then **blocked** until the piece has gone. The app refuses such a turn.
- **ShengShou 3×3 and Calvin's:** every face is a 0 face. Calvin's middles are locked, which the padlocks say.
- **2×2×2:** there is no core between the halves. One corner is glued to the mechanism, and the circles that stay are those of the faces across from it. So which faces are 0 faces *changes while you play*: it goes with the glued
  corner ([`carry.ts`](../src/assorted/carry.ts)). On mf8's cubes that is the blue, orange and yellow corner.
- **ShengShou Crazy 2×2:** the discs also turn by themselves (`u`, `r`, ...).
- **3×3×2:** both circles go with the layer that holds the glued corner.
- **4×4×4 and 5×5×5:** the circles belong to the second layer. A face turns without its circle; `2U` takes the circle along.

## Scrambles

Every scramble starts solved and lists and plays each move. Scrambles draw from the layers in turn, group by group, so that rarely free layers are used too. Three puzzles need more than random turns:

- **3×3×2: the special move `M U2 M'`.** Ordinary turns never part a circle piece on top from the one below it: they reach 13,005,619,200 positions of 87,787,929,600 (Jaap Scherphuis). With a middle slice standing on end, half a
  turn of the big layer parts them. So the scramble mixes eight rounds of `M U2 M'` and `M U2 M' R U2`, from any side, with ordinary turns. It uses slices nowhere else, and it always ends as a flat 3×3×2.
- **2 Faces and 4 Faces: blocking.** Under random turns the circled faces (or the layer between them) would seldom be free. The scramble counts the layers with circles as a group of their own and never makes a blocked turn.
- **Jupiter, Saturn and Uranus: one or two 0 faces.** Only turns of those faces, or of the middle layer that takes their circle along, part a circle piece from its neighbour, so these scrambles are longer (80, 60 and 60 moves; the other planets have 40).

The 2×2×2s mix with plain turns, since the glued corner wanders and all faces become 0 faces in turn. On type 000 a circle quarter always stays tied to the one straight across the cube, like the two sides of an edge
(tested). In the first 4×4×4 the three circle parts at a corner never part, like a 2×2×2 inside.

None of these puzzles jumbles, and only the 3×3×2 changes shape, while a slice stands on end.

Twenty scrambles each. "Home" is the share of pieces in their place, "together" the share of neighbours that still belong together.

| Puzzle | Moves | Still home | Neighbours still together |
|---|---|---|---|
| mf8 Crazy 2×2 Plus · 000 | 40 | 0.05 | 0.10 (closest pair 0.17) |
| mf8 Crazy 2×2 Plus · 001 | 40 | 0.04 | 0.10 (closest pair 0.17) |
| mf8 Crazy 2×2 Plus · 011 | 40 | 0.04 | 0.16 (closest pair 0.29) |
| ShengShou Crazy 2×2 | 40 | 0.07 | 0.05 (closest pair 0.06) |
| ShengShou Full-Function Crazy 2×2 | 40 | 0.06 | 0.11 (closest pair 0.15) |
| Super Crazy 2×2 | 40 | 0.06 | 0.11 (closest pair 0.15) |
| DaYan + mf8 Crazy 3×3 (2 Faces) | 41 | 0.10 | 0.08 (closest pair 0.23) |
| DaYan + mf8 Crazy 3×3 (4 Faces) | 41 | 0.07 | 0.10 (closest pair 0.36) |
| Crazy 3×3 Plus - Mercury | 40 | 0.06 | 0.05 (closest pair 0.10) |
| Crazy 3×3 Plus - Venus | 40 | 0.06 | 0.04 (closest pair 0.06) |
| Crazy 3×3 Plus - Earth | 40 | 0.06 | 0.05 (closest pair 0.07) |
| Crazy 3×3 Plus - Mars | 40 | 0.06 | 0.05 (closest pair 0.08) |
| Crazy 3×3 Plus - Jupiter | 80 | 0.07 | 0.07 (closest pair 0.19) |
| Crazy 3×3 Plus - Saturn | 60 | 0.06 | 0.05 (closest pair 0.09) |
| Crazy 3×3 Plus - Uranus | 60 | 0.07 | 0.04 (closest pair 0.08) |
| Crazy 3×3 Plus - Neptune | 40 | 0.07 | 0.05 (closest pair 0.09) |
| ShengShou Crazy 3×3 | 40 | 0.07 | 0.08 (closest pair 0.27) |
| Calvin’s Crazy 3×3 (Centre-Locking) | 40 | 0.07 | 0.08 (closest pair 0.27) |
| DianSheng Crazy 3×3×2 | 60 | 0.12 | 0.21 (closest pair 0.30) |
| ShengShou Crazy 4×4 | 60 | 0.06 | 0.05 (closest pair 0.07) |
| ShengShou Crazy 4×4 V2 | 60 | 0.05 | 0.05 (closest pair 0.07) |
| ShengShou Crazy 4×4 V3 | 60 | 0.05 | 0.04 (closest pair 0.07) |
| ShengShou Crazy 5×5 V1 | 60 | 0.06 | 0.04 (closest pair 0.06) |
| ShengShou Crazy 5×5 V2 | 60 | 0.06 | 0.04 (closest pair 0.07) |
| ShengShou Crazy 5×5 V3 | 60 | 0.06 | 0.04 (closest pair 0.07) |
| ShengShou Crazy 5×5 V4 | 60 | 0.05 | 0.04 (closest pair 0.07) |

## Layover

The final meshes laid over product photos with the camera fitted and the model fixed: `sh tools/assorted/meshes.sh <id>...`, then `python tools/assorted/lay.py <id>...`. Sheets are in `fit-out/<id>/layover.png`.
The *wrong model* is the same puzzle with every cut moved by 0.05 half edges. Moves in the table were made on the photographed puzzle and on the model. Scores are Dice; under the goal of 0.85 in bold.

| Puzzle | Photo | Outline | Colour areas | wrong model | Lines | wrong model |
|---|---|---|---|---|---|---|
| mf8 Crazy 2×2 Plus (one mould) | type 000, stickerless | 0.983 | 0.914 | 0.913 * | 0.530 | 0.355 |
| mf8 Crazy 2×2 Plus (one mould) | type 001, stickerless, after L | 0.985 | 0.930 | 0.920 * | 0.533 | 0.415 |
| mf8 Crazy 2×2 Plus (one mould) | type 011, stickerless, after B | 0.979 | 0.896 | 0.895 * | 0.491 | 0.409 |
| ShengShou Crazy 2×2 | no. 1, stickerless | 0.983 | 0.907 | 0.907 * | 0.316 | 0.237 |
| ShengShou Crazy 2×2 | no. 2, stickerless, after R u' | 0.990 | 0.898 | 0.887 * | 0.344 | 0.301 |
| ShengShou Full-Function Crazy 2×2 | no. 1, stickerless | 0.986 | 0.974 | 0.976 * | 0.792 | 0.534 |
| Super Crazy 2×2 | no. 1, stickers | 0.976 | 0.881 | 0.794 | 0.767 | 0.553 |
| DaYan + mf8 Crazy 3×3 (2 Faces) | no. 1, stickerless | 0.949 | 0.937 | 0.937 * | 0.672 | 0.611 |
| DaYan + mf8 Crazy 3×3 (2 Faces) | no. 2, stickerless | 0.937 | 0.975 | 0.975 * | 0.761 | 0.634 |
| DaYan + mf8 Crazy 3×3 (2 Faces) | no. 2, stickerless | 0.984 | 0.989 | 0.989 * | 0.784 | 0.673 |
| DaYan + mf8 Crazy 3×3 (4 Faces) | no. 1, stickerless | 0.934 | 0.991 | 0.991 * | 0.778 | 0.672 |
| DaYan + mf8 Crazy 3×3 (4 Faces) | no. 2, stickerless | 0.988 | 0.992 | 0.992 * | 0.818 | 0.705 |
| DaYan + mf8 Crazy 3×3 (4 Faces) | no. 2, stickerless | 0.938 | 0.982 | 0.982 * | 0.768 | 0.618 |
| Crazy 3×3 Plus - Mercury | no. 2, stickers | 0.986 | 0.908 | 0.744 | 0.974 | 0.785 |
| Crazy 3×3 Plus - Mercury | no. 1, stickerless | 0.987 | 0.949 | 0.949 * | 0.686 | 0.494 |
| Crazy 3×3 Plus - Venus | no. 2, stickers | 0.989 | 0.901 | 0.743 | 0.967 | 0.779 |
| Crazy 3×3 Plus - Venus | no. 1, stickerless | 0.991 | 0.944 | 0.943 * | 0.691 | 0.494 |
| Crazy 3×3 Plus - Earth | no. 2, stickers | 0.989 | 0.904 | 0.741 | 0.964 | 0.772 |
| Crazy 3×3 Plus - Earth | no. 1, stickerless | 0.987 | 0.962 | 0.962 * | 0.703 | 0.453 |
| Crazy 3×3 Plus - Mars | no. 2, stickers | 0.991 | 0.896 | 0.739 | 0.957 | 0.775 |
| Crazy 3×3 Plus - Mars | no. 1, stickerless | 0.983 | 0.944 | 0.944 * | 0.678 | 0.489 |
| Crazy 3×3 Plus - Jupiter | no. 2, stickers | 0.988 | 0.917 | 0.747 | 0.980 | 0.790 |
| Crazy 3×3 Plus - Jupiter | no. 1, stickerless | 0.987 | 0.967 | 0.967 * | 0.673 | 0.495 |
| Crazy 3×3 Plus - Saturn | no. 2, stickers | 0.988 | 0.896 | 0.754 | 0.962 | 0.790 |
| Crazy 3×3 Plus - Saturn | no. 1, stickerless | 0.986 | 0.953 | 0.953 * | 0.693 | 0.458 |
| Crazy 3×3 Plus - Uranus | no. 2, stickers | 0.992 | 0.904 | 0.752 | 0.968 | 0.798 |
| Crazy 3×3 Plus - Uranus | no. 1, stickerless | 0.989 | 0.974 | 0.974 * | 0.688 | 0.503 |
| Crazy 3×3 Plus - Neptune | no. 2, stickers | 0.988 | 0.910 | 0.742 | 0.973 | 0.776 |
| Crazy 3×3 Plus - Neptune | no. 1, stickerless | 0.989 | 0.957 | 0.957 * | 0.674 | 0.469 |
| ShengShou Crazy 3×3 | no. 1, stickerless, after M2 E2 S2 | 0.992 | 0.880 | 0.847 * | 0.719 | 0.600 |
| Calvin’s Crazy 3×3 (Centre-Locking) | no. 1, stickers, after M2 E2 S2 | 0.952 | **0.844** | 0.800 | 0.813 | 0.754 |
| DianSheng Crazy 3×3×2 | no. 1, stickers, after M2 S2 | 0.978 | 0.897 | 0.817 | 0.948 | 0.812 |
| DianSheng Crazy 3×3×2 | no. 2, stickers | 0.978 | 0.912 | 0.838 | 0.957 | 0.818 |
| ShengShou Crazy 4×4 | no. 1, stickerless | 0.988 | 0.978 | 0.978 * | 0.792 | 0.560 |
| ShengShou Crazy 4×4 V2 | no. 1, stickerless | 0.954 | 0.923 | 0.922 * | 0.644 | 0.536 |
| ShengShou Crazy 4×4 V3 | no. 1, stickerless | 0.949 | 0.919 | 0.918 * | 0.687 | 0.495 |
| ShengShou Crazy 5×5 V1 | no. 1, stickerless | 0.965 | 0.941 | 0.941 * | 0.826 | 0.525 |
| ShengShou Crazy 5×5 V2 | no. 1, stickerless | 0.953 | 0.980 | 0.980 * | 0.762 | 0.370 |
| ShengShou Crazy 5×5 V3 | no. 1, stickerless | 0.964 | 0.896 | 0.895 * | 0.661 | 0.442 |
| ShengShou Crazy 5×5 V4 | no. 1, stickerless | 0.966 | 0.893 | 0.892 * | 0.749 | 0.450 |

How to read it:

- **\* On stickerless photos the colour score does not test the cuts.** Its areas are whole sides, so right and wrong model score alike. The *lines* column is the one that tells them apart, and there the right model wins every time.
  Seams on such photos are faint, so its values are low in themselves; those of the ShengShou Crazy 2×2 (0.32 and 0.34) are weak evidence.
- **Two photos or views** exist for the mf8 2×2 mould, the ShengShou Crazy 2×2, the 2 and 4 Faces, all planets and the 3×3×2. The planets have one photo with stickers and one without, but the shop
  used the same shot, with another sign, for several of them: they are not independent from planet to planet.
- **Only one photo** was found for the ShengShou Full-Function 2×2, Super Crazy 2×2, ShengShou 3×3, Calvin's, and all the 4×4×4s and 5×5×5s. The goal of two photos is not met for these eleven.
- **Calvin's is at 0.844.** Its corners are rounder than the model's; border, bulge, circle and cuts were all tried without passing 0.85.
- The sizes were fitted to these same photos, so the scores show that the shape is right, not that it was predicted.
- On the black planets the sign was left out of the comparison; the app shows the code and a block in the planet's colour instead of the printed emblem. The app's planets are the stickerless ones.

## What is a guess

- 2 Faces and 4 Faces: that whole pieces block a circle follows from the shape and from an owner's report, not from a rule stated by the maker.
- Which three faces of the Super Crazy 2×2 are 0 faces (taken over from ShengShou's), and which corner of the 3×3×2 is the glued one.
- ShengShou Crazy 2×2: that its discs turn alone is read off a photo of a mixed one.
- 5×5×5: that the circles go with the second layer is taken over from the 4×4×4, where owners describe it.
- The shop's photos for types 001 and 011 show signs that seem to be swapped; the types here follow the names.
- Everything inside the cubes.

## Sources

Product pages and photos of [TheCubicle](https://www.thecubicle.com); mf8's chart of the planets among the Earth's product photos;
[Jaap Scherphuis on the Crazy 2×3×3](https://www.jaapsch.net/puzzles/crazy233.htm);
[PuzzleMad on the Crazy 2×2 Plus](http://www.puzzlemad.co.uk/2023/12/i-can-see-why-elon-wants-to-go-to-mars.html) and [its first look](http://www.puzzlemad.co.uk/2023/10/);
[the Twisty Puzzles forum on the 2- and 4-Faces](https://twistypuzzles.com/forum/viewtopic.php?t=25893); [Wikibooks on the Crazy 3×3 Plus](https://en.wikibooks.org/wiki/How_to_Solve_the_Crazy_3x3_Plus_Cube);
[Wikipedia on the Crazy 4×4](https://en.wikipedia.org/wiki/Combination_puzzle); ziicube.com on the 5×5×5s.

## Not done

No solver ladder: the "Solver rungs" link is hidden on these pages.

## Tools

`crazyfit.py` fits a cube's sizes and the camera to hand-marked corners; `crazyphotos.py` writes the results as entries of `photos.json`; `tests/assorted/crazy.test.ts` holds the facts above as tests.
