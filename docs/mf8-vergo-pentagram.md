# MF8 & Vergo Pentagram

Interactive 3D simulator at `?puzzle=mf8-vergo-pentagram` (library group *Corner-Turning Dodecahedra*). Code in
`src/pentagram/`, tests in `tests/pentagram/`, fitting, layover and solver tools in `tools/pentagram/`.

## 1. The real puzzle

| Fact | Source |
| --- | --- |
| Designed by Eric Vergo (2010), mass-produced by MF8 from 2014; his print has a 36 mm edge and weighs 145 g | twistypuzzles.com museum, pkey 1982 |
| Corner-turning, geometry of the face-turning icosahedron, allows jumbling | same |
| Piece signature DC2[F3 C4 X9 T12][C4]: 12 F, 20 C, 60 X and 60 T pieces | same; pkey 8707 adds the hidden O, C1 and E3 |
| Black copy with factory colours, solved and turned | [PuzzleMad, March 2015](https://www.puzzlemad.co.uk/2015/03/blood-sweat-and-tears-plus-im-on-fire.html) |
| Stickerless copy jumbled; white sticker sheet with 16 stickers a face | TheCubicle's product photos (the shop text calls it face-turning, which is wrong) |

The photos are in the gitignored `dev-assets/dodeca9/mf8-vergo-pentagram/photos/`.

## 2. Model

- Units: the distance from the centre to a face is 1. All constants are in `src/pentagram/config.ts`.
- **20 axes**, one through each corner, each with **one flat cut** at phi/3 of the way to the corner (0.67872). At exactly this
  depth the cuts pass through the middles of the edges, four at each. That draws the pentagram.
- **152 visible pieces, 192 stickers**, 16 on each face. 50 hidden pieces are modelled too, so the inside is solid when it turns.

| Piece | Count | Stickers | Museum's letter |
| --- | --- | --- | --- |
| corner | 20 | 3 | C |
| triangle | 60 | 1 | X or T |
| tip (point of the star) | 60 | 1 | X or T |
| centre | 12 | 1 | F |
| edge, axle (hidden) | 30 + 20 | 0 | E3, C1 |

- Move the depth by 0.02 and visible edge pieces or extra slivers appear, which the signature and the sheet do not have.
- A turn carries 28 visible and 4 hidden pieces. **120° turns** keep the shape and never block.
- **Jumbling stops** from solved: 44.48° and 75.52° (and those plus 120° or 240°). Six corners are then blocked and 14 are free. More
  stops, such as 31.04° and 88.96°, appear once it is jumbled. The engine finds them by geometry; no list is stored.
- In 720 random jumbled states the hidden pieces never blocked a turn that the visible ones allow (`explore.gen.ts`).

### Fits

| What | Result |
| --- | --- |
| Cut depth, five photos each fitted alone (`fit.py`) | 0.9969 to 0.9978 of the exact depth, about 0.1 mm; the exact depth is used |
| Black border on the photos, on a 36 mm edge | 0.77 to 0.94 mm along cuts, 0.88 to 1.10 mm along the dodecahedron's edges |
| One jumbling turn on the museum's photo of Vergo's print (`turn_fit.py`) | 44.26° measured, 44.48° predicted |
| TheCubicle's jumbled photo (`jumbled_photo.py`, `match.gen.ts`) | two turns, `L4+ J2-`: 164.48° (120° + 44.48°) and 75.52° |

For the jumbled photo the camera comes from the face that is still in place (11 points, 2.6 px). A search through short jumbled
sequences then ranks how well the colour regions agree. `L4+ J2-` came first of the 11,824 two-turn states, and its outlines fall on
the photo's. Longer sequences score a little higher, but that is expected with more freedom, and the three compared by eye
fit worse or differ only at the back.

### Guesses

- The edge length of MF8's copy (40 mm, as in its 9 cm series). It only scales the borders.
- Where orange and grey sit: the photos of the black copy do not show it, so the usual MF8 scheme is assumed. The other ten colours are
  placed as on that copy.
- Sticker corner radius and the rounding of the plastic, judged by eye.

## 3. Layover

`python tools/pentagram/layover.py` (about 4 min) renders the app's final meshes with only the camera fitted, and compares the stickers
with the photo. The sheet is `fit-out/pentagram/layover.png`; the jumbled photo is `fit-out/pentagram/layover_jumbled.png`
(`jumbled_photo.py --sheet`). The gate is Dice 0.85.

| Photo | Dice | IoU | front face | corner | triangle | tip | centre | depth at 97 % / 103 % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| solved, three faces | 0.897 | 0.813 | 0.927 | 0.897 | 0.878 | 0.908 | 0.932 | 0.78 / 0.74 |
| museum, light blue | **0.825** | 0.702 | 0.917 | 0.822 | 0.816 | 0.836 | 0.839 | 0.73 / 0.68 |
| museum, blue | 0.869 | 0.769 | 0.910 | 0.872 | 0.859 | 0.875 | 0.883 | 0.76 / 0.71 |
| blue face | 0.895 | 0.810 | 0.911 | 0.898 | 0.883 | 0.904 | 0.907 | 0.81 / 0.75 |
| green star | 0.905 | 0.826 | 0.909 | 0.903 | 0.901 | 0.905 | 0.920 | 0.81 / 0.75 |

The museum's light blue photo misses the gate, on its steep side faces; its front face reaches 0.917. The border width was chosen from the
same five photos and each was also used in a depth fit, so none is a fully independent test. The comparison ignores colour: the
museum's copy has its stickers on in another order. The jumbled photo is of the stickerless version and has no Dice.

## 4. Scramble

Three stages. Every turn is listed and played, and undoing them all solves the puzzle.

1. **40 random 120° turns.** They keep the shape and never block.
2. **16 jumbling algorithms** (`src/pentagram/algorithms.ts`), each from a random one of the 120 sides (mirrored too), forwards or
   backwards, with two 120° turns after each. The sequences were found on the engine of the AJ Bauhinia Dodecahedron II, which has the same
   axes and stops, and are checked again on this one. No published ones were found.
3. **The jumbling walk** ([jumbling-scrambles.md](jumbling-scrambles.md)), which ends at a shape that is well broken up and has at least
   half the stickers of every side on pieces out of shape.

`mixing.gen.ts`, 12 scrambles:

| | Result |
| --- | --- |
| turns | 212 to 256, mean 226 |
| before the walk: pieces in place / stickers on their own face | 2.8 % / 8.8 % (chance 8.3 %) |
| solved neighbours still together: corner + triangle, corner + tip, triangle + tip | 1.5 %, 1.5 %, 1.8 % |
| the same with a centre: corner, triangle, tip | 8.8 %, 8.9 %, 7.4 % (chance 8.3 %) |
| largest intact chunk | 25.0 to 31.6 %, mean 27.3 % |
| calmest side: stickers on pieces out of shape | 50.0 to 64.7 %, mean 57.6 % |
| time to build, in a worker | 0.2 to 1.2 s |

There is no solver ladder for this puzzle.
