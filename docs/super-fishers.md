# Calvin's Super Fishers

Four 3×3s from chunk 7 of the [HKNowStore list](hknowstore-missing-puzzles.md). They run on the engine of the [N×N mods](gridmods.md), `src/gridmods`; their numbers are in `supers.ts`.

| Puzzle | `?puzzle=` | HKNowStore | Pieces, stickers |
|---|---|---|---|
| [Super Fisher 3×3](https://www.thecubicle.com/products/super-fisher-3x3-cube) | `super-fisher-3x3-cube` | [CB5336](https://www.hknowstore.com/locale/en-US/product/Super-Fisher-3x3x3-Cube-Black-Body-6-color-stickers-NS-CB5336) | 26, 54 |
| [Lite-Super Fisher, Type 1](https://www.thecubicle.com/products/calvins-lite-super-fisher-cube-v1) | `calvins-lite-super-fisher-cube-v1` | [CB3539S](https://www.hknowstore.com/locale/en-US/product/Calvin-Lite-Super-Fisher-Cube-Black-Body-NS-CB3539S) | 26, 54 |
| [Lite-Super Fisher, Type 2](https://www.thecubicle.com/products/calvins-lite-super-fisher-cube-v2) | `calvins-lite-super-fisher-cube-v2` | [CB3539S2](https://www.hknowstore.com/locale/en-US/product/Calvin-Lite-Super-Fisher-Cube-Type-2-Black-Body-NS-CB3539S2) | 26, 54 |
| [Lite-Super Star Cube](https://www.thecubicle.com/products/calvins-lite-super-star-cube) | `calvins-lite-super-star-cube` | not seen | 26, 66 |

A sticker with bands counts as one. HKNowStore's pages may only be read through a web search. The photos are TheCubicle's.

## What they are

- **Super Fisher:** a 3×3 turned by 45° in its cube twice, about two different lines. After the first turn it is a Fisher cube. None of its axes is one of the cube, so a quarter turn of any outer layer
  breaks the shape. Top and bottom look like a Fisher cube; each side has a slanted cross and one upright cut.
- **Lite-Super Fishers:** the cuts of a plain Fisher cube. New are the stickers, those of a supercube: along the edges of the cube a sticker has a band in the colour of the next side.
  - **Type 1** has bands on all sides, and four around the sticker in the middle of each side. That sticker is on an *edge* of the 3×3. On a plain Fisher cube nobody sees whether it stands upside down. Here it
    shows. The shop calls it "standard Fisher cube but with super-cube stickers".
  - **Type 2** has bands on top and bottom only ("a few super-cube stickers"). They lie on pieces that show those colours anyway, so it is solved like a plain Fisher cube.
- **Lite-Super Star:** a square 3×3 whose upright edges are drawn out to points, so that from the top it is two equal squares. Bands on top and bottom only.

`[E' L2 E L' E' L E, R2]` turns two of those middle pieces upside down and moves nothing else. The test plays it on both types: Type 2 is solved after it, Type 1 is not.

## Geometry

Half the cube is 1; for the star, half the side of its square. Points were marked on the photos and cameras and sizes fitted together (`tools/gridmods/super_marks.py`).

| Puzzle | Cuts, fitted freely | Points miss by | Same for all directions | Points miss by |
|---|---|---|---|---|
| Super Fisher (three photos) | 0.353 / 0.333 | 0.60–0.82 % | 0.342 | 0.64–0.90 % |
| Lite-Super Fishers (one photo each) | 0.345 / 0.343 | 0.59, 0.61 % | – | – |
| Star (one photo) | 0.344 / 0.424, half height 1.114 | 0.49 % | 0.345, half height 1.051 | 0.52 % |

- **All four have a middle layer from −0.344 to 0.344 in every direction.** With layers of different thickness the shape-shifted puzzle would block itself.
- The star's half height is 1.065, tuned on the photo. Its points reach √2 = 1.414 (fitted freely 1.440).
- Black border 0.065, bands 0.13 wide.

## Turns and scrambles

They change shape, but they do not jumble. Inside each is a 3×3 whose cuts all go straight through, so every layer can turn after every move. The test checks all nine layers after every move of 60 scrambles
of each puzzle. 40 random turns are therefore a proper scramble, and no algorithm is needed. Over 200 scrambles 4.1 % of neighbouring pieces stay joined; scrambles four times as long leave 3.7 to 3.8 %.

Every move is listed and played from solved, and undoing the list solves the puzzle.

## Layover

The app's meshes over the photos; only the camera is fitted. *Wrong* is the same model with every cut 0.08 off. Pictures: `fit-out/gridmods/layover/<id>/`.

| Puzzle | Dice, photo by photo | Wrong |
|---|---|---|
| Super Fisher (silver, gold, blue) | 0.922, 0.903, 0.929 | 0.755, 0.796, 0.789 |
| Lite-Super Fisher, Type 1 | 0.930 | 0.780 |
| Lite-Super Fisher, Type 2 | 0.934 | 0.855 |
| Lite-Super Star | 0.921 | 0.838 |

## What is assumed

- **Only one photo each of the Lite-Supers was found**, so these three have no second layover. The sides it does not show are taken to follow the same rule as those it does.
- TheCubicle's V1 and V2 are taken to be HKNowStore's first one and Type 2. HKNowStore does not say what the difference is.
- The app has the black edition of the Super Fisher; the photos are of metal-coloured and blue ones. The silver one is stickered a quarter turn differently from the gold and the blue. The app has the colours of the gold and the blue.
- The logos on the stickers are left out.

## Tools

    python tools/gridmods/super_marks.py                                 # cameras and sizes from the marked points
    npx vite-node tools/gridmods/export.gen.ts <id>                      # meshes; with  wrong '{"shift":0.08}'  the wrong model
    python tools/gridmods/super_seed.py                                  # enters the photos for the layover
    python tools/gridmods/layover.py <id> --save
    npx vite-node tools/gridmods/mixing.gen.ts <id>
