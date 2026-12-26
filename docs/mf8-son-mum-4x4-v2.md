# MF8 Son-Mum 4x4 V2

Interactive model at `?puzzle=mixup&mixup=4x4-son-mum-v2` (Mixup app, family `sonmum4-v2`). It is the 4x4 V1 (`docs/mf8-son-mum-4x4-v1.md`) with the
wedge cut of the 3x3 V2 (`docs/mf8-son-mum-v2.md`) added to every wing.

## 1. The real puzzle and sources

- thecubicle.com `mf8-son-mum-4x4-v2` (listed 2020-07-29; "works as a 4x4, but if you turn one or both middle layers half way you unlock new moves
  and further scramble the inner pieces"); the box says "Son-Mum 4x4 II". cubein.cn `mf8-son-mum-4x4-v2-mixup-shape-shifting-puzzle` has five photos
  (solved, mid-turn, scrambled) but its text ("3x3 inside a 4x4", "trapezoidal cuts") is generated marketing copy and was not used.
  `cubein.jpg` shows a 3x3 box (Son-Mum 3x3 I), not this puzzle. No Twisty Puzzles museum entry was found. No video with the V2 4x4 mechanism was found.
- Photos used (in `dev-assets/son-mum-4x4-v2/photos`, not in git): `cubicle-v2.jpg` (white face + box), `cubein-1.jpg` (white face), `cubein-2.jpg`
  (yellow face), `cubein-4.jpg` (blue face of a scrambled cube; only for the fit), `cubein-3.jpg` (mid-turn, only looked at).

## 2. Geometry

Counted from the photos on every face: 4 corners, 8 pentagon wings (2 per edge), 8 triangles (right angle at a corner of the son block), a 4x4 son grid,
i.e. 36 stickers per face, 216 in all. Pieces: 8 corners + 24 wings + 24 wedges + 96 son cells = **152**.

Fitted (`tools/sonmum4v2/fit_joint.py`, homography of every photo and the pattern fitted together, Dice of sticker masks, 3 independent faces):

| model | cubein-2 yellow | cubein-1 white | cubicle white | mean |
|---|---:|---:|---:|---:|
| free b, a, triangle legs | 0.941 | 0.939 | 0.942 | 0.941 |
| b = 0.5224, a = b/2 (4x4 V1), free legs | 0.943 | 0.931 | 0.934 | 0.936 |
| b = 5/9, a = 5/18 (3x3 V2 values) | 0.931 | 0.914 | 0.914 | 0.920 |
| **b = 0.5224, a = b/2, wedge plane apex on the inner edge (used)** | 0.923 | 0.947 | 0.947 | 0.939 |

The free fit gave b = 0.534, a = 0.266, a/b = 0.498, so the 4x4 V1 constants (`SON_B`, `SON_A`, `SON_K`) are used: they keep the exact 45 degree
realignment (b = (1 - a) / sqrt 2), and the 3x3 V2 values fit clearly worse.

**Wedge = the 3x3 V2 wing.** In a wing cell [b, 1]^2 x [0, b] (depths a and c across the two faces, m along the edge from the 0 plane to the corner end):

- wedge = cell and `a + c - sqrt2 m <= 2b` (apex on the midpoint of the cell's inner edge, m = 0; one right-triangle sticker on each of two faces),
- wing = the rest of the cell (convex, pentagon stickers).

This is the same plane, with the same apex rule, as the 3x3 V2 wing (`a + b - sqrt2 m <= 2D`). Fitting the plane constant freely moves it by only 0.018 and
changes Dice by 0.002, so the exact plane is kept; the long triangle leg then equals the son seam exactly, (1 + sqrt2) b - 1 = a.
The son cells are those of the 4x4 V1 (slanted walls, depth [b, 1]).

## 3. Moves

21 slices as on the 4x4 V1: outer `U D L R F B` and half-cube `Uw Dw Lw Rw Fw Bw` in 90 degrees, middle `M E S` and inner `Mr Ml Eu Ed Sf Sb` in 45 degree steps.
All 21 are legal from solved; after one odd 45 degree turn 13 stay legal, after the 90 degree turn all 21 again (same as V1). Wedges do not change
which slices are legal.

**What frees a wedge (checked against the 3x3 V2, tests in `tests/mixup/sonmum4v2.test.ts`):**

- no one or two turns from solved split a wedge from its wing;
- after the 3x3 V2 video sequence `E R U' R' E' F E` (QBAndo, youtube 6pc7FaiRnUM, 6:03-7:20) the edge lies across an edge position and `R` or `M` cuts
  `Wedge-UF-m` off, `F` or `S` cuts `Wedge-UF-p` off, exactly the turns the 3x3 V2 notes list; the inverse turn joins it again;
- a lone split wedge never returns to cube shape (random search: 0 hits), so the 3x3 V2's 8 two-edge swaps (27 moves, x4 about y) are used. All 32 variants are
  legal here, end cube-shaped and trade two wedges.

## 4. Scramble (`src/mixup/sonmum4v2Scramble.ts`)

Phase 1: two-edge wedge swaps (after 0-2 loose outer turns so they reach other edges), best of 6 per round, until 16 of 24 wedges are off their wing.
Phase 2: the 4x4 V1 scramble (52 separating algorithms, then a 6-move shape-shifting finale) and a [jumbling walk](jumbling-scrambles.md). Every move is a real legal turn, listed and animated.
Over 6 seeds: 277-395 moves, 16-17 wedges apart, no centre block or 2x2 quarter or wing pair left together, at most 12 of 144 neighbouring cells together,
86-128 of 152 pieces off the cube at the end, 1.4-2.1 s to compute, so it runs in a Web Worker (`src/mixup/scrambler.ts`, `scrambleWorker.ts`) with a
synchronous fallback. An explicit move count (`scrambleMixup(state, n)`) is the plain V1-style cube-shaped scramble.

## 5. Layover (final meshes rendered face-on over the real photos)

`tools/sonmum4v2/export_mesh.gen.ts` + `layover_face.py`; sheets (`real | render | 50/50 | photo + render outlines`) in `fit-out/son-mum-4x4-v2/`.
Only the face-to-photo homography is re-fitted; the constants are the model's.

| photo | overall Dice | corners | bars | wedges | son | sticker components |
|---|---:|---:|---:|---:|---:|---:|
| cubicle-v2 white | 0.926 | 0.961 | 0.966 | 0.702 | 0.936 | 36 |
| cubein-1 white | 0.931 | 0.952 | 0.976 | 0.749 | 0.946 | 36 |
| cubein-2 yellow | 0.915 | 0.947 | 0.960 | 0.785 | 0.920 | 36 |

Sensitivity (`tools/sonmum4v2/perturb.py`, mean over the three faces, homographies re-fitted): exact 0.939; b +4% 0.931; b -4% 0.900; son seam +10% 0.923;
wedge plane +0.10 0.908, -0.10 0.923. The wedge triangles score lowest because they are small slivers with about 2 mm of plastic round them.

## 6. Guesses and limits

- The mechanism (which slices stay legal after a 45 degree turn, how wedges separate) is the 4x4 V1 engine plus the 3x3 V2 wedge, not seen on a real
  4x4 V2: no source shows a V2 4x4 mid-turn in detail. `cubein-3.jpg` (mid-turn) was not decoded piece by piece.
- Wedge triangle legs are 0.185 / 0.261 in the model; the free fit prefers 0.198 / 0.279 (3 per cent of the half edge).
- The son cells have the 4x4 V1 interiors (overlapping hidden volumes); the inside of the puzzle is a core ball of radius 0.5.
- The credit line is "MF8": the designer is not documented.
- Owner checks that would settle it: a photo of an edge lying across an edge position, and which slices turn after one 45 degree turn.
