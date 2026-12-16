# LimCube 3x3 Dreidel: research notes

A 3x3x3 whose eight corners also turn, inside a cone, in steps of 60°. Built from photos: the cut geometry was
**derived** from how the real puzzle's parts must clear each other and then **fitted** to a rectified photo face.

## Identity

| | |
|---|---|
| Name | LimCube (FangShi) **3x3 Dreidel**, the first release of the LimCube non-WCA line. This is the first version: its stickers include the tiny triangles that the later V2 ("simplified corner design") dropped |
| Designer / maker | Guan Yang / Lim Cube, 2014 (first sketches on the forum 2013) |
| Size | 68 mm edge, 184 g (museum entry) |
| Museum text | "A hybrid of corner turning and face turning cube. The cuts are inspired by the Dreidel Skewb. The cuts allow 60° turns." Mechanism: "doctrinaire axis system with fractional angles" |
| Colours | white (light grey), yellow, green, blue, red and **pink** in place of orange, from the sticker sheet (TheCubicle photo 4) and every stickered photo; white up, green front, red right |
| Not this | the Dreidel Curvy Copter (museum 8249, a hybrid made later "inspired by" it), the Dreidel Skewb, and the V2 |

Sources: [Twisty Puzzles museum 4957](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=4957) (read in the browser;
its eight photos are 350 px corner views, none face-on),
[PuzzleMad review, 10 May 2015](https://www.puzzlemad.co.uk/2015/05/a-cube-with-twist-like-something-from.html) (five 1500 px
photos: solved, two part-turned, scrambled, parity),
[TheCubicle listing](https://www.thecubicle.com/products/fangshi-limcube-3x3-dreidel) (eight 500 px photos: black, white, pink and
two transparent bodies, one stickerless, one part-turned, the sticker sheet).

What the review says of the behaviour, and the model follows: "a standard 3x3 cube but it also has corner turns as well";
"the corners are always able to turn through any multiple of 60°"; a 120° corner turn "just creates a new flat surface"; at 60°
"those straight diagonal cuts line up with the 3x3 face cuts", after which a face turn shape-shifts the puzzle; it "turns like a
dream"; 120°-only scrambles keep the shape and "split the edge triples off and move them around"; a scramble leaves "sticky-out
bits".

## Geometry (settled)

Cube [-1, 1]^3 (x = R, y = U, z = F), one unit = 34 mm.

* **Slice planes** x, y, z = ±S, **S = 1/3**: the 3x3 cuts.
* **Corner cones**: per corner, a cone with its **apex at the inner vertex (S, S, S)** of the corner cubie, the body diagonal as
  its axis and half-angle **arccos(1/√3) = 54.74°**, the angle between the axis and a cube edge. The three edges of the cubie
  lie on the cone, so the cone passes through every edge midpoint and through the corners of the centre squares. Everything
  inside a cone is the corner's *unit*; it turns about the diagonal by any multiple of 60°.
* **Planes inside a unit**: n . p = S for the six normals n = the images of e_x under 60° turns about the diagonal:
  (1,0,0), (2,2,-1)/3, (0,1,0), (-1,2,2)/3, (0,0,1), (2,-1,2)/3 (corner frame). The plane set is invariant under those turns, so
  a turned unit never straddles a slice plane. The three planes (2,2,-1)/3 etc. are the "straight diagonal cuts" of the photos.

This was not guessed. The slice depth, the cone apex and the cone angle were each swept against a rectified face (below) and each
has one sharp peak at the value above (score 0.92; neighbours at most 0.88: S = 0.32 gives 0.84, 0.35 gives 0.85; half-angle 53°
0.885, 56.5° 0.866; apex 0.27 or 0.40 gives 0.72 and 0.74). The prototypes are `tools/dreidel/model.py`, `pieces.py`,
`overlay1.py`.

### Pieces (found, not typed in)

The cells of those cuts, counted twice (grid sampling in Python, signature classification in TypeScript): **123 cells**, 122
visible pieces plus the hidden core, **29 stickers on every face** (174 in all), which is the count of the photo
(4 caps, 4 chamfer triangles, 4 kites, 1 centre, 8 slivers, 8 small bits).

| Piece | Count | Stickers | Where |
|---|---|---|---|
| core | 1 | 0 | the hidden cube [-S, S]^3 |
| centre | 6 | 1 | the face-centre square |
| kite | 12 | 2 | the middle of an edge, outside both cones |
| cap | 8 | 3 | the corner cubie with its three inner vertices chamfered |
| wing | 24 | 2 | the part of a unit along a cube edge, next to the cap |
| bit | 72 | 1 | the small triangles and slivers of a unit (three shapes of 24) |

Under the 24 cube rotations they fall into 8 shapes. A unit holds 13 cells: a cap, 3 wings and 9 bits.

### Moves

* Faces and slices `R L U D F B M E S`, 90° or 180°, notation as on a 3x3 (M follows L, E follows D, S follows F).
* Corner turns, lowercase `ufr` ... `dbl`, in steps of **60°** (`ufr`), 120° (`ufr2`), 180° (`ufr3`). The museum says "fractional
  angles" and the review "any multiple of 60°"; read as 60° steps (an interpretation, not free rotation).
* **No turn is ever blocked.** A layer turn is a rotation about its own axis, so it maps its slab onto itself; a corner turn maps
  its cone onto itself. Every piece lies wholly inside or wholly outside each region, so moving and static pieces stay apart. The
  state class still tests this (the straddle test) and a random audit found **0 overlapping pieces in 48 sampled states**
  (`state.overlaps()`; the test also checks that it would notice one). The real puzzle can lock when turned part way, which the
  model does not mimic: it only has the exact stops.
* State: one interned orientation per piece, so long sessions never drift. Corner turns of 60° give rational entries (k/3).

## Photo fit and layover

Rectified faces (four corner picks per face, then a homography refined with cues the model does not depend on: the straight
slice lines must lie in plastic and the nine cell centres on stickers), the final meshes rendered face-on and orthographic
(`tools/dreidel/render.gen.ts`), sticker masks compared (`tools/dreidel/layover.py`). The render is mapped onto the face
[-1, 1]^2, so only the face's pattern is compared; its colours do not matter.

| Photo | Face | Dice | IoU | cap | centre | kite | bit | wing |
|---|---|---|---|---|---|---|---|---|
| PuzzleMad solved (black body, 1500 px) | top (white) | **0.901** | 0.819 | 0.92 | 0.89 | 0.95 | 0.87 | 0.74 |
| TheCubicle white body (independent photo, 500 px) | left (green) | **0.880** | 0.785 | 0.92 | 0.96 | 0.91 | 0.77 | 0.69 |
| same | right (red) | **0.899** | 0.816 | 0.93 | 0.96 | 0.90 | 0.83 | 0.61 |
| PuzzleMad solved | left (red), steep angle | 0.728 | 0.573 | 0.79 | 0.93 | 0.81 | 0.57 | 0.38 |
| PuzzleMad solved | right (blue), steep angle | 0.693 | 0.530 | 0.76 | 0.90 | 0.76 | 0.52 | 0.29 |

* The geometry was fitted on the PuzzleMad top face; the white-body photo (a different puzzle and photographer) was never used
  in the fit and scores as well. The two steep-angle faces are low-quality (strong foreshortening and blur at 500-1500 px) and are
  shown for completeness; they are not counted.
* Every render has 29 sticker components, as the photos have (the white-body faces: 29 and 29).
* A deliberate error (the render shifted 2% and scaled 4%) scores 0.72 to 0.77 on the same faces: clearly lower.
* The sticker margin and the rounding of the cube's outer edges were fitted with the same score (sweeps in `fit-out/`, not in
  git): sticker inset 0.8 mm (0.55 mm and 1.2 mm score lower), outer edge rounding 1.8 mm (0.75 mm leaves the thin edge stickers
  too large: 0.877 -> 0.903 as it grows), gap 0.34 mm. The real cube has chunky rounded edges.
* **Weakest family: wings** (0.6 to 0.74). They are the thinnest stickers and sit on the cube edge, where the real rim is
  wider and less regular than the model's; the photos are 500 px there.

Sheets (`real | render | 50/50 blend | photo with render outlines`) are written to `fit-out/limcube-dreidel/` (gitignored).

## Scramble

A real move sequence from solved, listed and played move by move, built like the Curvy Copter Plus scramble, by algorithms:

1. a plain 3x3 scramble (12 face and slice turns);
2. six rounds of a shape-keeping algorithm in a random one of its 48 orientations (24 rotations x mirror), each followed by two
   or three plain turns;
3. three shape-shifting algorithms, in orientations that leave the puzzle out of shape;
4. eight free moves (60° or 180° corner turns between face turns), then enough 60° twists that at least four units stick out.

The 25 algorithms (12 shape-keeping, 13 shape-shifting; `src/dreidel/algorithms.ts`) are **generated, not copied**: the search
`tools/dreidel/search.gen.ts` tries every commutator [A, B] of single moves and of pairs with single moves (tens of thousands of them) that has a corner turn in it, keeps the effects that move few pieces and are not 3x3 moves, and groups them into classes
(14 shape-keeping and 70 shape-shifting classes; the catalogue takes 12 and 13 of them, picked for variety of size and of pieces moved). Examples: `M ufr2 M' ufr2'` moves
exactly 9 pieces (6 bits, 3 wings) and nothing a 3x3 could; `R2 ufr2 E ufr2' R2 E'` moves 26 including a 3-cycle of kites;
`M ufr M' ufr'` leaves 6 pieces sticking out. `tests/dreidel/algorithms.test.ts` checks the exact effect of every one, and that
all 48 variants of each do the same to the pieces in their place.

Measured over 40 seeds: 94 moves, 9 algorithm groups, **119 of 122 pieces displaced**, 89% of stickers off their face (minimum
81%), about 52 pieces out of line, every piece kind moved (11.5 of 12 kites, 5.8 of 6 centres, 7.8 of 8 caps, 23.6 of 24 wings,
70 of 72 bits); 26 ms to build. A plain random walk reaches about the same displacement, so the algorithm scramble is
chosen because it is how this kind of puzzle is scrambled by hand and because it is built from moves that really are legal
sequences on the engine, not for a higher number; it is the design of the Curvy Copter Plus scramble.

## Known limits

* Pieces are exact cells with no inner mechanism, so the model never jams as the real puzzle does part way through a turn.
* Only the exact 60° steps are offered, not free angles.
* Wing stickers fit worse than the rest (above); the outer rim is a fitted rounding, not a measured profile.
* The V2 and the transparent/white bodies' internal details are not modelled.

## Rebuilding the fit

```
python tools/dreidel/overlay1.py                       # registers the top face, sweeps S, half-angle, apex
npx vitest run -c tools/dreidel/vitest.config.ts render   # fit-out/limcube-dreidel/face*.p?m
python tools/dreidel/layover.py                        # the table above (photos in dev-assets/limcube-dreidel/)
npx vitest run -c tools/dreidel/vitest.config.ts favicon
SEARCH=keep1,keep2,shift1,shift2 npx vitest run -c tools/dreidel/vitest.config.ts search --reporter=verbose
```
