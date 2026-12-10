# MF8 Grilles 2 (Grilles Cube II)

Simulator for **MF8's Grilles Cube II** (`?puzzle=mf8-grilles-2`). Code in `src/grilles2/`. Research
in this file. Photos are in `dev-assets/grilles-2/photos/` (ignored by git, so not committed).

## 1. Identity and sources

| Field | Value | Source |
| --- | --- | --- |
| Name | Grilles Cube II (MF8 "Grilles II") | [Twisty Puzzles museum pkey 6789](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=6789) |
| Maker | MF8, designer Mr. Fok, 2018 | same |
| Body | black (standard), white (limited), stickerless | same |
| Edge length | 66 mm, weight 200 g | same |
| Classification | Hybrid, face- and corner-turning hexahedron (Six-Sided: Cube, shape preserving) | same |
| Original price | 46.00 USD | same |

**Not the same puzzle.** Grilles I is [pkey 11033](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=11033) (one set of corner turns, same axis system as Grilles II, 66 mm). Crazy Grilles is [pkey 11152](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=11152). Dogic V (pkey 2959) is unrelated.

Other sources read:

- [TheCubicle product page](https://www.thecubicle.com/products/mf8-grilles-ii): a 3×3-sized shape mod with two fully rotatable corner layers. The page returned HTTP 429 when fetched, so no images were taken from it.
- [PuzzleMad, "I grilled this cube" (2019)](https://puzzlemad.co.uk/2019/04/i-grilled-this-cube.html): "effectively a 3x3 Rubik cube", with a variant of the 4×4 curvy Dino corner-turning mechanism. Corners are built from three separate pieces. The puzzle is "extremely unstable" until its last piece goes in.
- [PuzzleMad, extension post (2019)](https://www.puzzlemad.co.uk/2019/06/an-extension-to-my-advice-for-twisty.html): "a combination of a standard 3x3 cube and a shallow cut Master (4x4) Dino cube"; caption "3x3 turns and 2-level deep corner turns"; "a single turned corner which a 3x3 can never achieve".
- [twistypuzzling, "Grilles II Cube Tutorial"](https://www.youtube.com/watch?v=-hnKfIOHnpo) (YouTube): "a face-turning and vertex-turning puzzle".
- YouTube results for the name also include zergosaur's "Grilles II Tutorial", QBAndo's and Cata Juegos' Spanish tutorials, PeteTheGeek196's unboxing, Del Rubikeo's review, Dimitrios Michas's "Grilles II swap 2 middle edges" and Danavi Puzzles' stickerless review. Only the first has been read so far.

## 2. Photos (`dev-assets/grilles-2/photos/`)

| File | What it shows (350 × 350 unless noted) |
| --- | --- |
| `large-01.jpg` | Solved black body, from the museum page. Green U, grey L, orange R. |
| `large-02.jpg` | Black body, green U, grey and orange sides, another angle. |
| `large-03.jpg` | Black body, green U, grey and orange sides, with a white sticker near the top-left. |
| `large-04.jpg` | Black body with a yellow sticker on the top edge: a turned state, not solved. |
| `large-05.jpg` | White body, grey top, orange and green sides. |
| `large-06.jpg` | White body, white top, red and blue sides: the other colour scheme. |
| `large-07.jpg` | Exploded view showing the separate pieces of a corner, the central core and the curved edges. |
| `small-01..07.gif` | 60 × 60 thumbnails of the same seven views. Too small to measure. |

Which views are straight-on and which are post-move has not been confirmed yet. The fit will settle it.

## 3. Mechanism (what the sources agree on)

- **Face turns.** A 3×3 face layer turns 90° about each of the six face axes.
- **Corner turns, two depths.** Each corner can turn about its body diagonal, at a deep and a shallow cut. The shallow ones are "not shown here but possible" (museum). Corner turns are 120° about the diagonal, which is the usual corner-turning convention. This has not been checked on the puzzle.
- **Parity.** A single turned corner is reachable. A 3×3 can never reach that state, so the puzzle is not doctrinaire 3×3 parity.
- **Edges.** Edge pieces are "double edges" and pair up. A corner can reverse an edge through a sequence of corner turns (PuzzleMad, citing the "Ultimate solution").
- **Notation.** The only notation seen so far is "up, up, down, down" for a corner turn (PuzzleMad). Other notation has not been confirmed.

## 4. Open unknowns (to settle from photos and tutorials)

1. Exact face-plane offset and the radii and centres of the deep and shallow corner spheres.
2. Whether corner-sphere cuts sit on the body diagonals at equal depth on every corner (the Mosaic-cube pattern).
3. Whether face slices and corner spheres together produce a doctrinaire puzzle, or whether some face turns are blocked in some states (bandaging or jumbling).
4. Piece counts. Museum signature for Grilles I is `HF2C2[F1.0 C4.1 E4.3 W8.3 X4.3][C4.1 E4.3]`. Grilles II has not been decoded yet.
5. Scramble: random legal moves, or a list of verified algorithms?

## 5. Sourcing lesson

Museum photos are at `https://twistypuzzles.com/museum/large/NNNNN-0k.jpg` (350 × 350). The thumbnails in `museum/small/` are 60 × 60 GIFs and are too small to fit a model. The `cgi-bin/puzzle.cgi` pages return HTTP 403 to fetchers, so use the `app/museum/museum_showitem.php?pkey=N` form. `thecubicle.com` returns 429 with `Retry-After: 60` when fetched repeatedly.

## 6. Model status (2026-12-10)

Code: `src/grilles2/` (engine, meshes, UI), tests in `tests/grilles2/`, tab `?puzzle=mf8-grilles-2`.

### Geometry the app uses (PROVISIONAL)

The cube is `[-1, 1]³`. Its cuts are:

- **Six face-slab planes** `|x|, |y|, |z| = 1/3` (`FACE_PLANE`): a 3×3 layout, a face turn carries the layer beyond one face.
- **Sixteen corner spheres**, centred on the cube's vertices: a **tip** sphere (radius 1) and a **deep** sphere (radius 1.25, `DEEP_RADIUS`). Corner turns are 120° about the body diagonal, at either depth.
- The deep radius is kept below `1 + FACE_PLANE`, so no far corner's sphere reaches into a face slab. That keeps every turn exact on cells: no turn is blocked, and the tests check this.

None of these numbers is fitted to a photo. The engine enumerates the cells of the arrangement numerically (`src/grilles2/cells.ts`).

### What the model gives

- **199 moving pieces** in 13 shapes; **270 stickers**. Verified in tests: every move keeps each piece whole (no straddling), each move maps cells onto cells, face turns have order 4, corner turns order 3, a random run and its inverse return to solved, and the piece volumes add up to the cube.
- **Scramble**: 100 random legal turns (12 face turns and 32 corner turns), listed and played in full.

### Known problems (not fixed)

1. **Sticker gap.** Four shapes (96 of the 199 pieces) get no sticker mesh: their face bands are thinner than the sticker margin, so the margin removes them. A scan of the plane offset (0.20–0.45), tip radius (0.8–1.0) and deep radius (1.0–1.3) found no setting where every sticker stays visible. That points to the cut family itself, not to the numbers: the real puzzle is probably not "planes at 1/3 plus spheres at the corners". The test `it.fails('gives every shape one sticker per coloured face')` records this gap, and will start failing once it is fixed.
2. **Colours.** U (green), R (orange) and L (white) follow the solved photos. D, F and B are placeholders.
3. **Favicon.** `public/favicons/mf8-grilles-2.svg` is a hand-made placeholder, not a render of the model.
4. **No verification against photos.** There is no photo fit, no layover (playbook §5) and no browser check of the UI yet.
5. **Piece count is a model output.** 199 comes from the provisional cuts. It has not been checked against the real puzzle, and the Grilles I signature (`HF2C2[…]`) has not been decoded.

### Next steps

- Fit the cut family to the photos. The solved views (`large-01`, `large-05`, `large-06`) and the exploded view (`large-07`) are the main inputs. The sticker outlines are the target.
- Decode the Grilles I piece signature with `PieceSignature.pdf` and check the piece types against it.
- Replace the placeholder favicon with a render of the fitted model, through `tools/favicons`.
