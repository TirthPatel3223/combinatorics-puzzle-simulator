# Fifteen shape mods from TheCubicle

Square-1 mods, Skewb mods, two flat or squashed pyraminxes, a cubic Megaminx and two Mastermorphixes. One engine draws them all:
[`src/shapemods`](../src/shapemods). A puzzle is a body (planes, balls, a cylinder), cuts, and the parts that turn; `specs.ts` holds the fifteen.
Eleven plain Squares run on it too ([squares.md](squares.md)), and seven larger and odder ones ([big-squares.md](big-squares.md)).

| Puzzle | `?puzzle=` | Mechanism | Turns | Pieces |
|---|---|---|---|---|
| [Calvin's Mirror Square-1](https://www.thecubicle.com/products/calvins-mirror-square-1) | `calvins-mirror-square-1` | Square-1, off centre | layers 30°, slice 180° | 18 |
| [Lee Mirror Square-2](https://www.thecubicle.com/products/lee-mirror-square-2) | `lee-mirror-square-2` | Square-2 (twelve wedges a layer), off centre | layers 30°, slice 180° | 26 |
| [ZePuzzles Ghost Square-0](https://www.thecubicle.com/products/zepuzzles-ghost-sq-0) | `zepuzzles-ghost-square-0` | Square-0 (four quarters a layer), tilted, layers askew | layers 90°, slice 180°, line-up `u` 45°, `d` 10° | 10 |
| [Kanyon Ghost Square-1](https://www.thecubicle.com/products/kanyon-ghost-sq-1-54mm) | `kanyon-ghost-square-1` | Square-1, tilted, one half askew | as a Square-1, line-up `s` 24° | 18 |
| [Lee Square-2 Barrel](https://www.thecubicle.com/products/lee-square-2-barrel) | `lee-square-2-barrel` | Square-2, one half turned 90° | as a Square-2, line-up `s` 90° | 26 |
| [Lee Square-2 Shift Cube](https://www.thecubicle.com/products/lee-square-2-shift-cube) | `lee-square-2-shift-cube` | Square-2, one half turned 90° | as a Square-2, line-up `s` 90° | 26 |
| [Calvin's Mirror 2-Layer Super Square-1](https://www.thecubicle.com/products/calvins-mirror-2-layer-super-square-1) | `calvins-mirror-2-layer-super-square-1` | two rings round a split disc | rings 30°, slice 180° | 18 |
| [Calvin's Mirror 2-Layer Cheese](https://www.thecubicle.com/products/calvins-mirror-2-layer-cheese-puzzle) | `calvins-mirror-2-layer-cheese` | two layers of six wedges, off centre | layers 60°, three slices 180° | 12 |
| [ZePuzzles Slim Pyraminx](https://www.thecubicle.com/products/zeal-slim-pyraminx) | `slim-pyraminx` | one layer | corners and tips 180° | 9 |
| [ZePuzzles Pyramonx](https://www.thecubicle.com/products/zepuzzles-pyramonx) | `pyramonx` | Tetraminx in the corner of a cube | corners 120° | 10 |
| [QiYi Corner Mastermorphix](https://www.thecubicle.com/products/qiyi-corner-mastermorphix) | `qiyi-corner-mastermorphix` | Skewb | corners 120° | 14 |
| [MFJS Container Cube](https://www.thecubicle.com/products/mfjs-container-cube) | `mfjs-container-cube` | Skewb in a box √2 high | halves 120° | 14 |
| [Tony Fisher Golden Dodecahedron](https://www.thecubicle.com/products/tony-fisher-golden-dodecahedron) | `golden-dodecahedron` | Skewb, tilted, off centre, one half askew | halves 120°, line-up `a` 60° | 14 |
| [Tony & Traiphum Pillowed Hexaminx](https://www.thecubicle.com/products/tony-traiphum-pillowed-hexaminx) | `pillowed-hexaminx` | Megaminx | faces 72° | 62 |
| [QiYi Ivy Mastermorphix](https://www.thecubicle.com/products/qiyi-ivy-mastermorphix) | `qiyi-ivy-mastermorphix` | Ivy Cube | faces 120° | 10 |

## How it works

- **Pieces** are found by sampling the body: points on the same side of every cut are one piece. A cut can exist on one side of another cut only, which is how
  the halves of the shift cubes and ghosts get their own layers.
- **A turn is legal** when no piece lies across the edge of the part that turns. The panel shows blocked parts in red, and the pieces in the way light up.
- **Line-up turns.** Five puzzles are solved in a position where nothing but one or two parts can move: their halves or layers stand at an odd angle. The lower-case
  buttons (`s`, `u`, `d`, `a`) turn by that angle. Scrambles start with them.
- **Solved** means that every coloured spot lies on the body again with its own colour, however the whole puzzle is held. One-colour puzzles are therefore solved by
  shape alone.
- **Scrambles** are random free turns played from solved: slices with random layer turns on the Square-1 family.

## Measurements and layover

Every size was fitted to a photo with a perspective camera (`tools/shapemods/fits.py`, `fits2.py`, `ghost0.py`, `golden.py`, `kanyon.py`). Then the **final
meshes** of the app were laid over the photos (`layover.gen.ts`, `layover.py`). Dice compares the stickers of the model with those of the photo: 1 is a perfect match.
"Moved cuts" is the same model with every cut 0.05 units off (half the cube is 1), to show that the number tells right from wrong.

| Puzzle | Photo | Dice | Moved cuts |
|---|---|---|---|
| Calvin's Mirror Square-1 | shop | 0.931 | 0.875 |
| Lee Mirror Square-2 | shop | 0.937 | 0.863 |
| ZePuzzles Ghost Square-0 | 1 | 0.950 | 0.892 |
| ZePuzzles Ghost Square-0 | 2 | 0.937 | 0.892 |
| ZePuzzles Ghost Square-0 | 3 | 0.962 | 0.912 |
| ZePuzzles Ghost Square-0 | 4 | 0.954 | 0.899 |
| Lee Square-2 Barrel | shop | 0.900 | 0.793 |
| Lee Square-2 Shift Cube | six colours | 0.909 | 0.826 |
| Lee Square-2 Shift Cube | silver | 0.868 | 0.806 |
| Calvin's Mirror 2-Layer Super Square-1 | shop | 0.937 | 0.851 |
| Calvin's Mirror 2-Layer Cheese | shop | 0.962 | 0.903 |
| ZePuzzles Slim Pyraminx | 1 | 0.918 | 0.827 |
| ZePuzzles Slim Pyraminx | 2 | 0.914 | 0.839 |
| ZePuzzles Pyramonx | 1 | 0.964 | 0.894 |
| ZePuzzles Pyramonx | 2 | 0.911 | 0.877 |
| QiYi Corner Mastermorphix | 1 | 0.957 | 0.941 |
| QiYi Corner Mastermorphix | 2 | 0.958 | 0.951 |
| QiYi Corner Mastermorphix | 3 | 0.955 | 0.952 |
| MFJS Container Cube | shop | 0.996 | 0.994 |
| Tony Fisher Golden Dodecahedron | shop | 0.936 | 0.866 |
| Tony & Traiphum Pillowed Hexaminx | shop | 0.883 | 0.645 |
| QiYi Ivy Mastermorphix | shop | 0.969 | 0.880 |
| Kanyon Ghost Square-1 | two (front, back) | outline 0.972, 0.988 | – |

- **Only one usable photo** exists for the Mirror Square-1 and Square-2, the Barrel, the Super Square-1, the Cheese, the Container Cube, the Golden Dodecahedron, the
  Ivy Mastermorphix and the Hexaminx (its other photos are taken through the box). Their backs are not checked. All photos but `more/` are the shop's own; there
  was no photo from straight ahead, so every camera is a perspective one.
- **The Dice says little** about the Container Cube, whose grooves are the colour of the faces: only its outline is compared, and moved cuts score as high. The crossings
  of its grooves were marked by hand for the camera. On the Corner Mastermorphix the lines are thin, so moved cuts lose little there as well.
- **Kanyon** is black on black: its 68 marked points on grooves and edges miss the model by 12 thousandths of half the cube's edge on average.
- **The Barrel** fits its outline and its middle layer; the curved cuts on the right half miss by a few hundredths of its width.

## What is a guess

- Everything on a side no photo shows, on the puzzles with one photo.
- Inside the pieces: flat walls, black; on the stickerless puzzles (Container Cube, Corner and Ivy Mastermorphix) every spot has the nearest of its piece's own outside colours (`src/render/through.ts`), so that nothing black shows when a layer turns. No mechanism is drawn.
- Super Square-1: that the disc is two half cylinders through both layers. That each ring turns apart from the disc is in the shop's text.
- Ghost Square-0 (45° and 10°), Kanyon (24°) and Golden Dodecahedron (60°, fitted 62°): the odd angles come from the fits, rounded to likely numbers.
- Slim Pyraminx: the thickness follows the shop's size (80 × 28 mm); the photo alone says 11% thicker.
- Corner Mastermorphix: the dome's radius is 5 (three photos say 5.5; the difference is hardly visible).
- Ghost Square-1: the one in the shop is bare black. The model has silver stickers like the other ghost cubes, by request.
- Container Cube: √2 is the height at which the cuts meet the edges as in the photo; the fit says 1.47.
- Names of the turns are the app's own; the real puzzles have no notation.

## Not done

There is no solver ladder for these puzzles, so the "Solver rungs" link is hidden on their pages (`WITHOUT_LADDER` in `src/rungs/data.ts`).

## Tools

```
npx vitest run --config tools/shapemods/vitest.config.ts tools/shapemods/layover.gen.ts    # final meshes for the layover
python tools/shapemods/layover.py                                                           # after the fits: Dice and pictures in fit-out/shapemods/layover
npx vitest run --config tools/shapemods/vitest.config.ts tools/shapemods/favicon.gen.ts    # public/favicons/<id>.svg
bash tools/shapemods/shots.sh OUT 1280 820 all corner face edge scramble                    # screenshots, with a dev server on port 5391
python tools/shapemods/check.py PREFIX 4                                                    # browser checks for shot.mjs
```

The photos are not in the repository (`dev-assets/` is ignored).
