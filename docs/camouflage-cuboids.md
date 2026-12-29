# Boxes with hidden layers (7 puzzles)

Cuboids and cubes that show fewer layers than they have. Inside is a 4×4×4, a 5×5×5 or a centre-shifted 4×4×5. Some cells are glued
together and the outer ones are extended, so a few cuts are hidden, and the axes do not pass through the middle of the outside.

They run on the engine of the bandaged cubes ([bandaged.md](bandaged.md)). Every cut of the core is a cut of the puzzle there, hidden or not, and a layer
turns only when no piece lies across its cut. So the engine decides what is blocked; no turn is listed as allowed or forbidden.

| Part | File |
| --- | --- |
| Geometry, colours, the two extra rules | `src/bandaged/specs/hidden.ts` |
| Scramble algorithms | `src/bandaged/specs/hiddenPlans.ts` |
| Names in the library | `src/bandaged/hiddenIds.ts` |
| Measuring, probing, searching, layovers | `tools/camouflage/` |
| Tests | `tests/bandaged/hidden.test.ts` |

## The puzzles

Lengths are in layers of the core. "Cuts" are the ones that show in the solved puzzle.

| Puzzle | Core | Layer | Cuts x / y / z | From … to |
| --- | --- | --- | --- | --- |
| WitEden Camouflage 2×2×3 I | 4×4×4 | 11.5 mm | 0 / -1, 0 / 0 | ±2 / -3 … 2 / ±2 |
| WitEden Camouflage 2×2×3 II | 4×4×4 | 11.5 mm | as I, the thin layer is a ring of twelve | as I |
| WitEden Camouflage 3×3×4 | 4×4×4 | 11.5 mm | -1, 0 / -1, 0, 1 / 0, 1 | -3 … 2 / ±3 / -2 … 3 |
| Xu Mirror Camouflage 2×3×4 | 4×4×4 | 14.9 mm | 0 / -1, 0, 1 / 0, 1 | -2.30 … 2.68 / -2.77 … 2.21 / -2.38 … 2.60 |
| Xu Stealth Cube 4×4×4 | 5×5×5 | 12.6 mm | -1.5, -0.5, 0.5 / -0.5, 0.5, 1.5 / -1.5, -0.5, 0.5 | -3.75 … 2.75 / -2.75 … 3.75 / -3.75 … 2.75 |
| Xu Stealth Cube 3×4×5 | 5×5×5 | 12.3 mm | ±0.5, ±1.5 / ±0.5 / -1.5, -0.5, 0.5 | ±3.75 / ±2.75 / -3.75 … 2.75 |
| Lee Camouflage Mirror 4×4×4 | 4×4×5 | 16.3 mm | -1, 0, 1 / -1, 0, 1 / 0, 1, 2 | -2.39 … 2.64 / -2.78 … 2.25 / -1.93 … 3.10 |

None of them has the same pieces and turns as an older puzzle of the app. The 2×2×3 (Shifted), 2×3×4 and 3×4×5 there have layers of one
thickness and no hidden cuts, and the last two allow only half turns on two of their axes.

## Sources

- WitEden: Twisty Puzzles Museum, items 3846 (2×2×3 I), 3847 (II) and 3852 (3×3×4). It names Guan Yang and 2013, gives the sizes (46 × 46 × 57.5 mm and
  57.5 × 57.5 × 69 mm) and calls all of them variants of a bandaged 4×4×4. Photos also from [CubeIn](https://cubein.cn/products/witeden-camouflage-cubes).
- Stealth 4×4×4 and 3×4×5: CubeIn (82 mm; 68 × 80 × 92 mm; 5×5×5 core) and [tribox](https://select.tribox.com/). Museum item 6553 is the 3×4×5 that Mohammad Badir made in 2017;
  it says the name comes from Justin Eplett's 4×4×4 Stealth Cube.
- Mirror Camouflage 2×3×4: CubeIn (74 mm cube, a Camouflage 2×3×4 combined with a mirror cube).
- Camouflage Mirror 4×4×4: TheCubicle and tribox (82 mm, "center-shifted 4x4x5" core; shapes on the way have five or six layers).
- hknowstore.com does not allow automated visits. Only what web search shows of it was read.

## How the geometry was found

- WitEden and Stealth: from the sizes. A 57.5 mm edge is five layers of 11.5 mm; the edges of the Stealth 3×4×5 (68, 80, 92 mm) differ by one
  thin layer each. The photos give 2.2 to 2.3 thin layers for a thick one on every axis; 2.25 is used.
- The two mirror puzzles: `tools/camouflage/joint.py` fits one set of layers to all photos at once, each with its own camera. Three photos of the Xu cube agree to
  0.6 px, two of the Lee cube to 0.8 px. Left free, the edges came out within 2.3% of a cube, so a cube it is.
- Which thick layer hides a cut only shows in turned puzzles: see the turned photos in the layover table.

### The ring of the 2×2×3 II

Quarter turns can never part the three small pieces that belong to one corner, because a big piece always lies across the outer cuts.
But in the museum's scrambled puzzle (m03847-05) green and blue tiles sit side by side in one group. Another photo (m03847-04) shows how: the ring stands at 26.6° (atan ½),
where the line between the third and fourth tile of a side lies on the middle cut, and a side is turned from there. So the ring stops at 0°, 26.6°, 63.4° and 90° in every quarter,
and its pieces run to the middle like slices of a cake. That they do so inside is a guess; the stops are not.

### Which way the core of the Lee cube lies

The solved cube does not tell which of its six thick sides is the one that hides a cut. A photo at tribox (photo 2) does: half of the cube is swung round there.
`tools/camouflage/lee_axis.py` takes 22 corner points of the two halves and works out the axis. It lies at the middle cut in height (1.0 ± 0.1 layers above the lowest one) and
at the last cut from front to back (1.2 ± 0.1 layers behind the middle one). Of the nine places next to each other this one fits best: 6.5 px, the others 9 to 47.
The bottom layer in that photo says the same: it has made a quarter turn and is split three to one. So the thick layer at the back is two in one, and the fifth layer is in front.

### The cap of the Lee cube

The fifth layer sits in front of the 4×4×4 and is held by the layer behind it. It turns alone (`Fc`), or stays while that layer turns (`Fi`), only when all 16 of its cells
are there. The rule is the one of the CrazyBad 4×4×5 in this app.

## Photo layovers

`tools/camouflage/layover.py` finds the camera of each photo and lays the model over it. The score is how well stickers and black gaps match (1 = all). "Wrong" is the
same model with every cut moved by 7% of half the puzzle, with a camera of its own: it should score less. For turned photos every likely state was tried, and the best is given.

| Puzzle | Photo | Turned | Score | Outline | Wrong |
| --- | --- | --- | --- | --- | --- |
| 2×2×3 I | CubeIn, photo 2 |  | 0.93 | 0.99 | 0.93 |
| 2×2×3 I | museum 3846, photo 1 |  | 0.90 | 0.98 | 0.90 |
| 2×2×3 I | CubeIn |  | 0.89 | 0.94 | 0.88 |
| 2×2×3 I | museum 3846, photo 3 | yes | 0.90 | 0.97 | 0.87 |
| 2×2×3 II | museum 3847, photo 1 |  | 0.93 | 0.99 | 0.92 |
| 2×2×3 II | museum 3847, photo 4 | yes | 0.85 | 0.97 | 0.83 |
| 3×3×4 | museum 3852, photo 1 |  | 0.95 | 0.99 | 0.89 |
| 3×3×4 | CubeIn, photo 1 |  | 0.93 | 0.98 | 0.89 |
| 3×3×4 | CubeIn |  | 0.90 | 0.96 | 0.86 |
| 3×3×4 | museum 3852, photo 5 | yes | 0.91 | 0.99 | 0.87 |
| 3×3×4 | museum 3852, photo 2 | yes | 0.80 | 0.96 | 0.79 |
| 3×3×4 | museum 3852, photo 3 | yes | 0.77 | 0.96 | 0.76 |
| Xu mirror 2×3×4 | CubeIn, photo 2 |  | 0.91 | 0.98 | 0.86 |
| Xu mirror 2×3×4 | CubeIn, photo 5 |  | 0.89 | 0.97 | 0.86 |
| Xu mirror 2×3×4 | CubeIn, photo 1 |  | 0.84 | 0.94 | 0.83 |
| Stealth 4×4×4 | tribox, photo 1 |  | 0.91 | 0.99 | 0.81 |
| Stealth 4×4×4 | CubeIn, photo 6 |  | 0.89 | 0.99 | 0.82 |
| Stealth 4×4×4 | CubeIn, photo 2 |  | 0.85 | 0.93 | 0.74 |
| Stealth 4×4×4 | CubeIn, photo 1 |  | 0.84 | 0.98 | 0.77 |
| Stealth 4×4×4 | CubeIn, photo 5 | yes | 0.90 | 0.98 | 0.85 |
| Stealth 4×4×4 | tribox, photo 2 | yes | 0.89 | 0.98 | 0.83 |
| Stealth 4×4×4 | tribox, photo 4 | yes | 0.88 | 0.95 | 0.80 |
| Stealth 4×4×4 | tribox, photo 3 | yes | 0.87 | 0.97 | 0.81 |
| Stealth 4×4×4 | CubeIn, photo 3 | yes | 0.66 | 0.93 | 0.66 |
| Stealth 3×4×5 | CubeIn, photo 5 |  | 0.93 | 0.99 | 0.86 |
| Stealth 3×4×5 | CubeIn, photo 6 |  | 0.91 | 0.99 | 0.86 |
| Stealth 3×4×5 | museum 6553, photo 1 |  | 0.86 | 0.98 | 0.82 |
| Stealth 3×4×5 | museum 6553, photo 2 | yes | 0.82 | 0.96 | 0.80 |
| Stealth 3×4×5 | museum 6553, photo 3 | yes | 0.81 | 0.97 | 0.75 |
| Lee mirror 4×4×4 | tribox, photo 1 |  | 0.92 | 0.99 | 0.86 |
| Lee mirror 4×4×4 | TheCubicle |  | 0.84 | 0.98 | 0.77 |

What the numbers do not show well:

- Scores of the first five puzzles' solved photos hang on the borders too; for the 2×2×3s the wrong model scores nearly the same, because so few cuts are there to be moved.
  Their sizes come from the published millimetres.
- 3×3×4, photos 2 and 3 of the museum are taken mid-turn at an angle that was only guessed (65° and 25°). They serve to tell the sides apart: 0.80 against 0.78, and 0.77 against 0.75. Weak.
- Stealth 4×4×4, CubeIn photo 3: the camera fit did not settle (0.66 at best), so it proves nothing. CubeIn's photo 5 fits, but only with left and right swapped (0.90 against 0.65):
  that copy hides its left-right cut on the other side than the one at tribox, which the model follows.
- Stealth 3×4×5: the two turned museum photos (0.81, 0.82) show Badir's original, whose stickers are cut differently. Turned the other way they score 0.55.

## Which cuts open, and when

- 2×2×3 I and II: every shape was visited (5,670 and 17,010). The hidden cuts of the sides only ever open when the whole puzzle has been turned over by its
  halves, so that the old bottom lies there. They still matter: they stop `D`, `2D` and the halves when a turned half lies across them.
- Lee: the same goes for the caps and the layers under them, except in front. `B` and `2B` open otherwise too.
- The other puzzles have real openings: for example `Rw Lw` frees `F` or `B`, and a middle layer turned against its neighbours frees the Stealth ones.

## Scrambles

Free turns alone hardly ever open a hidden cut, so a scramble has three parts, all listed and played from solved:

1. Loops found on this engine (`tools/bandaged/algs.gen.ts`, `tools/camouflage/search.gen.ts`, `meet.gen.ts`, `ring.gen.ts`). Each keeps the solved shape and moves pieces on.
2. One opener: turns that free a hidden cut, and then turn it.
3. A walk of free turns that prefers single layers, which changes the shape.

`tools/camouflage/plans.py` picks them and writes `hiddenPlans.ts`. No loop through a hidden cut was found for the Stealth 4×4×4, the Xu mirror and the Lee cube
(1,016, 0 and 1 loops in all from the second search), so there only the opener and the walk turn those layers.

Measured over 60 scrambles each (`tools/bandaged/mix.gen.ts`), beside random walks of 1,500 to 3,000 turns. "Together" is the share of neighbours that still
sit side by side as in the solved puzzle; every piece moved in most scrambles.

| Puzzle | Turns | Pieces away from home | Together | Together after random walks |
| --- | --- | --- | --- | --- |
| 2×2×3 I | 66 | 94% | 0% | 7% |
| 2×2×3 II | 97 | 96% | 6% | 40% |
| 3×3×4 | 109 | 95% | 5% | 8% |
| Xu mirror 2×3×4 | 127 | 95% | 13% | 7% |
| Stealth 4×4×4 | 164 | 94% | 7% | 30% |
| Stealth 3×4×5 | 167 | 94% | 3% | 15% |
| Lee mirror 4×4×4 | 128 | 96% | 16% | 15% |

## Guesses

- Stealth: handmade copies differ. The 4×4×4 follows the copy at tribox (three turned photos); CubeIn's copy has left and right swapped. On the 3×4×5 the hidden cut
  lies as on Badir's original; on which side Xu's copy has it is not shown.
- 2×2×3 II: the inside of the ring.
- Lee: that the cap is held by the layer behind it is taken from the CrazyBad 4×4×5, the same kind of core.
