# AJ Clover Mastermorphix Plus

Interactive 3D simulator at `?puzzle=aj-clover-mastermorphix-plus` (library group *Edge-Turning Cubes*). Code in
`src/ajmorphix/`, tests in `tests/ajmorphix/`, fitting and search tools in `tools/aj-clover-mastermorphix-plus/`.

Rebuilt in December 2026. The first model turned about the 12 edges of a cube with two cut spheres per axis, which is a
different puzzle: its axes miss the photo's by 62 px where the ones below miss by 1 px.

## 1. The real puzzle

| Fact | Source |
| --- | --- |
| 60 x 60 x 59 mm, 70 g, printed in resin, black with a sticker set | [Cubezz](https://www.cubezz.com/Buy-7699-AJ+Clover+Mastermorphix+Plus.html) |
| 62 mm, 67 g; photos of the solved puzzle, a half-turned one and the box. The Plus has extra cuts in the petals | [Los Mundos de Rubik](https://www.losmundosderubik.es/es/otros/2089-aj-clover-mastermorphix-plus.html) |
| "Face turning triakis tetrahedron with 12 axes and additionally unbandaged pieces", July 2024 | [SpeedCubeShop](https://speedcubeshop.com/products/aj-clover-mastermorphix-plus) |
| Solved, turned and scrambled on video | YouTube `odxXDtlAM-Y` (part 73) |

Not this puzzle: the normal AJ Clover Mastermorphix (no extra cuts), the 3x3 Mastermorphix, the QiYi Clover Pyraminx.
Photos are in the gitignored `dev-assets/aj-clover/photos/`.

## 2. Model

- The tetrahedron has its vertices on four alternate corners of the cube `[-1, 1]^3`. The **body** is the overlap of four
  balls, one per face, each through its face's vertices and rising `BODY_BULGE` above the flat face.
- The **12 axes** are the face normals of a triakis tetrahedron, `(1, 1, 3)` and its images: three per face, one beside each
  edge. Each has **one cut sphere**, a "disc" on the face. The four corners are in no disc and never move.
- Each disc overlaps three neighbours at 50.48 degrees (arccos 7/11): the other two of its face and the one across its edge.
- **The Plus's extra cuts** split each of those 18 lenses in three, along the two spheres as far from both axes as the
  axes are from each other. On a face, one of the two is the face's third disc.
- **59 pieces, 88 stickers:** the frame (four corners and the centre), 12 arms, 4 centres, 12 strips, 12 petals, 12 edge
  halves, 6 edge middles.
- **Stops:** a disc turns through any angle, but its neighbours can turn again only where cuts line up: 67.11 degrees
  (arccos 7/18) and 146.44 (arccos -5/6) either way from solved, also 79.33 and 134.23 once jumbled. No stop is a symmetry of
  the body, so **every turn changes the shape**.

Notation: `GR` is the disc on green beside red (the fixed corners name the faces). `GR+` / `GR-` is the next stop
clockwise / anticlockwise, `GR2+` the second. Brackets, inverses and repeats work.

## 3. Fitted values

| Constant | Value | How |
| --- | --- | --- |
| `AXIS_TILT` | 3 | Fitted freely it came out at 3.04; 3 is the exact triakis solution |
| `CENTER_DIST`, `CUT_RADIUS` | 2.108, 1.446 | Landmarks (1.09 px rms), then a dense mask fit on photos 6571 and 6575 |
| extra-cut radius | same as `CUT_RADIUS` | Fitted separately it came out equal |
| `BODY_BULGE` | 0.463 | Dense mask fit |
| Sticker margins | 1.6 mm from cuts, 2.3 mm from ridges | Measured: 1.5, and 1.9 to 2.6 |

## 4. Meshes

- **Body** (`render/roundedBody.ts`): one mesh lying exactly on the domed tetrahedron with its ridges rounded to 2.2 mm, cut
  by the spheres afterwards. Rounding each piece's ridge on its own left dents.
- **Stickers** (`render/outline.ts`): the borders are computed, not traced from a mesh. Every cut meets a dome in a circle, and
  keeping a margin from a circle on a sphere gives another circle, so a border is a chain of circular arcs with rounded
  corners. The margin is exact all along it.

## 5. Scramble

Every turn jumbles this puzzle, so random turns practically never bring it back to a tetrahedron. Pieces trade places
inside the shape only through sequences that leave it and come back. No published ones were found, so `search.gen.ts` looked for them on the
engine: two routes to the same shape with the pieces placed differently make one algorithm. There is none of 6 turns or
fewer.

| Algorithm | Turns | Moves | Splits |
| --- | --- | --- | --- |
| Lens swaps | 7 | 2 edge lenses, 2 face lenses, 2 centres | strips from centres |
| Edge cycle | 8 | 3 whole edge lenses | |
| Face lens cycle | 8 | 3 face lenses, 3 centres | strips from centres |
| Face lens swaps | 8 | 4 face lenses | strips from centres |
| Centre cycle | 10 | 3 centres only | strips from centres |
| Petal split | 10 | 4 strips, 2 petals, 2 centres | petals from strips |
| Petal cycle | 15 | 3 petals only | petals from strips |
| Edge split | 16 | 2 halves, 2 middles, 2 face lenses | halves from middles |
| Half swap | 17 | 2 halves, 3 face lenses, 2 centres | halves from middles |

1. **Algorithms.** 8 to 16 of them, each in a random one of the puzzle's 24 symmetries, forwards or backwards. Each is the
   best of 14 random picks, until at most 30 % of the stickers are on their own face (chance gives 25 %) and at least 8 of
   the 12 neighbours of each kind are split. The puzzle is then a mixed tetrahedron.
2. **Jumbling.** The [shared jumbling walk](../src/puzzle/jumble.ts), 20 to 45 turns, better of two, always leaving 4 discs free.

Over 12 scrambles: about 125 to 165 turns of algorithms and 21 to 45 of jumbling, about 0.1 s to make. After the algorithms 16 to
28 % of the stickers are on their own face. At the end the largest block of pieces still in line is 12 to 17 % of the puzzle.
Every turn is listed and played.

Arms are in no disc but their own, so they only ever spin where they are.

## 6. Verification

**Layover** of the app's final meshes over photos (`layover.py final`, sheet `fit-out/aj-clover/layover_final.png`). For the
last three only the camera was fitted.

| Photo | Sticker Dice |
| --- | --- |
| 6571 (fitted) | 0.90 |
| 6575 (fitted) | 0.91 |
| Cubezz red | 0.90 |
| Cubezz blue | 0.89 |
| Cubezz yellow | 0.88 |

Changing one value (radius by 0.06, tilt by 0.6, bulge by 0.08) without refitting the camera drops it to 0.65 to 0.71.

**Mechanism.** The half-turned photo 6573 matches `GB4- GY3-` best out of all 2,064 positions one or two turns from solved
(0.76, against 0.53 for solved). One of its discs sits slightly off its stop.

**Tests** cover the piece counts, stops, algorithms in all 48 variants, scrambles, sticker margins and smooth borders, and
that no two pieces overlap.

## 7. Known limits and guesses

- The mechanism inside is not modelled; turned pieces show plain black insides.
- The half-turned photo 6574 was not matched.
- Which angles a real puzzle clicks at was not seen; the stops are where the cuts line up.
- The normal version's piece count from one shop (42) does not match what its photos show (38 or 39). It is not used here.
- Building the pieces takes about 5 s when the page opens.
