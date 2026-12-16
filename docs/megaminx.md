# Megaminx

A face-turning dodecahedron: twelve pentagonal faces, each turning in fifths of a revolution. First produced by Uwe Meffert (speedsolving wiki, *Megaminx*), and now made by Rubik's and by every speedcube maker. The simulator lives in `src/megaminx/`, the tab is `?puzzle=megaminx`.

**Which puzzle.** The standard 12-colour, 3-layer Megaminx with flat stickers: cuts parallel to every face, one centre, five edge pieces and five corner pieces per face. It is *not* the Hungarian Supernova (the same puzzle with deeper cuts, so each face shows a five-pointed star) and not a Kilominx (corners only) or a 5-layer Gigaminx. Ridged vintage Megaminxes and stickerless ones have the same cuts; only the sticker shapes differ.

## Settled

| fact | source |
|---|---|
| 12 faces, 12 fixed centres, 30 edges (2 stickers), 20 corners (3 stickers), 132 stickers, 11 per face | speedsolving wiki, *Megaminx* |
| Cuts: one plane per face, parallel to it. A face turn carries the layer beyond the plane (centre, 5 edges, 5 corners) a fifth of a turn. | counted on photos A, B, C (below) |
| Colour scheme: red–orange, green–lime, yellow–pale yellow, white–gray, purple–pink, blue–light blue are opposite; around white, clockwise: red, green, purple, yellow, blue | speedsolving wiki, *Megaminx*, "Colour scheme"; checked against a MoYu product photo (white face front, green on top, purple on its right) |
| WCA orientation: white on top, green in front | speedsolving wiki, *Megaminx notation* / WCA |
| WCA scramble notation (Pochmann, 2008): `U`, `U'`, `R++`, `R--`, `D++`, `D--`; each R/D move holds the L face (for R) or the U face (for D) and turns the rest of the puzzle two fifths, clockwise for `++`; 7 lines of five `R±± D±±` pairs ending in `U` or `U'` | speedsolving wiki, *Megaminx notation*, "Pochmann notation" and the example scramble in "Carrot notation" |
| Face names for the plain turns: `U F R BR BL L D DR DBR B DBL DL`, `B` opposite `F` | speedsolving wiki; the five lower-ring names are this simulator's choice (see Guesses and limits) |
| Order of the "sexy move" `R U R' U'` is 6 | computed on the engine (`tests/megaminx/engine.test.ts`); not checked against a published value |

## Frame and faces

Right-handed, y up (U), z to the front (F), x to the right (R). The five faces around U sit at azimuth 0°, 72°, 144°, 216°, 288° (from +z towards +x) at elevation atan(½) = 26.565° above the horizon: `F R BR BL L`. The five around D sit between them at 36°, 108°, 180°, 252°, 324°: `DR DBR B DBL DL`. Opposite pairs: U/D, F/B, R/DBL, BR/DL, BL/DR, L/DBR. Seen from above, clockwise from R: R F L BL BR, which are red, green, purple, yellow, blue: the wiki's order around white. Colours are in `config.ts` `FACE_COLORS`.

## Cut depth (the one free parameter)

The cell arrangement is 12 planes `n_f·x = c` (inscribed sphere radius 1, so a face is `n_f·x = 1`). The piece cells are the 63 sign patterns that are non-empty: 12 centres (one layer), 30 edges (two adjacent layers), 20 corners (the three layers at a vertex), and the core (no layer). `tests/megaminx/engine.test.ts` tries all 4096 sets of layers and proves nothing else is non-empty, for the chosen `c`. The topology and the 11-stickers-per-face pattern hold for c in [0.60, 0.83]; below that, cells of non-adjacent layers appear.

Everything else follows from `c`: the centre pentagon's inradius is (c√5 − 1)/(√5 − 1) of the face's, the corner stickers are rhombi with 108° at the solid's vertex and the edge stickers are trapezoids.

**Fit.** `tools/megaminx/outlines.gen.ts` writes the app's own sticker outlines on one face for every c from 0.60 to 0.95. `tools/megaminx/fit.py` then finds, for each c and each photo, the homography from the canonical face to the photo that best covers the photo's sticker mask (colour segmentation of one face; 8 free numbers, five starting rotations, Nelder–Mead on a blurred-mask Dice), and scores Dice. The homography can only move, turn, scale and tilt the whole face; it cannot change the centre pentagon's size next to the edge and corner stickers, so the Dice-versus-c curve measures c independently of the registration.

| photo | what | c = 0.64 | 0.66 | 0.67 | 0.68 | 0.69 | 0.70 | 0.72 | peak |
|---|---|---|---|---|---|---|---|---|---|
| A | flat stickered Rubik's-style, near face-on | 0.797 | 0.876 | **0.890** | 0.884 | 0.868 | 0.846 | 0.822 | 0.67 |
| B | ridged cubemeister.com Megaminx, oblique | 0.816 | 0.920 | **0.936** | 0.923 | 0.887 | 0.840 | 0.822 | 0.67 |
| C | flat stickered, held in a hand, oblique, a thumb covers one sticker; **held out**: not used to choose c | 0.708 | 0.806 | 0.835 | 0.851 | 0.861 | 0.861 | 0.819 | 0.69–0.70 |

Per family at c = 0.68 on A (fit): centre 0.92, edge 0.88, corner 0.90. The centre alone prefers a smaller c (0.65), the corner a larger one (0.68–0.70), which is what a slightly different bevel/sticker margin would do; the margins are not fitted.

**Chosen: c = 0.68** (`config.ts` `CUT`). It sits on the flat top of all three curves (peak ±0.01) and is the only value giving all three photos Dice ≥ 0.85 (0.884, 0.923, 0.851 on the outlines). 2/3 (0.667) fits A and B equally well but leaves C at 0.83. A perturbed model scores clearly lower: moving c by 0.04 from 0.68 costs 0.03–0.14 Dice on every photo (A 0.797 at 0.64, B 0.816, C 0.708).

## Layover of the final meshes

`tools/megaminx/render.gen.ts` renders the app's final meshes (rounded bodies and stickers) face-on, orthographic, headless in Node, onto a fixed 1200 px square; `tools/megaminx/layover.py` warps that render onto each photo with the homography fitted at the chosen c, and writes `fit-out/megaminx/layover_<photo>.png` (real | render | 50/50 blend | photo + render outlines) and `layover.json`. Not committed (`fit-out/` and `dev-assets/` are gitignored); regenerate with the commands in the tools' headers.

| photo | Dice | IoU | centre | edge | corner | separate stickers (model / photo) |
|---|---|---|---|---|---|---|
| A (Spinning Spark, Commons, CC BY-SA 3.0) | 0.885 | 0.794 | 0.926 | 0.879 | 0.897 | 11 / 11 |
| B (cubemeister.com, Commons, CC BY-SA 3.0) | 0.925 | 0.861 | 0.897 | 0.891 | 0.958 | 11 / 11 |
| C (নিৰঞ্জন বড়া, Commons, CC BY-SA 4.0; held out) | 0.849 | 0.738 | 0.946 | 0.852 | 0.829 | 11 / 11 |

C is 0.001 under the 0.85 target: the thumb hides most of one corner sticker and the face is seen at a steep angle. A and B, both clearly above 0.85, were the two used to pick c; C was used only as a check and then to pick between 0.67 and 0.68. The blend panels show the same shapes on all three: the large centre pentagon, trapezoidal edge stickers and rhombic corner stickers, with the model's outline on the real sticker edges.

Registration caveat: the homography is fitted to the sticker mask itself (the corners of a rounded real face are too blurry to pick by hand), so the layover shows that the sticker *shapes* and *relative sizes* match, which c controls, not that the outer outline of the face was placed independently.

Photos: Wikimedia Commons `Combination_Puzzle_Dodecahedron_Rubik.jpg` (A), `Megaminx_solved_cubemeister_com.jpg` (B), `Megaminx1.jpg` (C). Kept in the gitignored `dev-assets/megaminx/photos/`. `Megaminx_speedcube.jpg` (DaYan, stickerless) and `Megaminx.png` (stickerless) were looked at and not used.

## Moves

- A **face turn** `R`: layer beyond the face's cut plane, a fifth of a turn clockwise as seen from outside the face. `'` is counter-clockwise, `2`, `3`, `4` are that many fifths (`R3 = R2'`, `R4 = R'`). Names are read longest first: write `B R`, with a space, for the two faces B and R.
- **WCA moves** `R++ R-- D++ D--`: hold L (for R) or U (for D) and turn the rest of the puzzle two fifths, `++` clockwise. In the engine this is `{face: L, k: 2, bulk: true}`: everything *except* the held layer turns by +144° about the held face's outward normal. It ends up as the plain `L2` turn plus the whole puzzle turned, so it turns the centres. (`R++` is not `R2`: `R` is a different face.)
- Brackets: `(…)n` repeats, `(…)'` inverts, `[X, Y]` is `X Y X' Y'`.
- Nothing ever blocks. A move is always legal because the cut planes are parallel to the faces: every layer lies on one side of its own plane, a turn about the face's own axis keeps that plane, so a turning layer never meets the rest (`tests/megaminx/engine.test.ts`, "turning never collides").

State: each piece's rotation from its solved place, as an index into the 60-element rotation group of the dodecahedron with an integer multiplication table (`geometry.ts` `MUL`), so a move is a table lookup and nothing drifts. `isSolved` holds when every face is one colour *however the puzzle is held* (best of 60), because the WCA moves turn the centres.

Panel examples: `R U R' U'`, `(R U R' U')6` (order 6: back to solved), the commutator `[R, U]` (moves 4 corners and 3 edges, no centre) and a WCA line. A search for few-piece algorithms (`tools/megaminx/algs.gen.ts`) found no commutator or conjugate of two adjacent faces that moves fewer than 7 pieces, so the examples claim nothing more than that.

## Scramble

The official WCA scramble, played move by move from solved: 7 lines, each `R±± D±± ×5` then `U` or `U'`; 77 turns, all listed in the Scramble card line by line and animated (45 ms each, adjustable with the speed slider). `tools/megaminx/mixing.gen.ts`, 200 seeds:

- stickers off their face (best way of holding the puzzle): 82.0%, reached by about 6 lines and flat from there (1 to 8 lines: 59, 73, 78, 80, 82, 81, 82, 83%), so 7 lines is on the plateau;
- off the home slot: centres 93%, edges 97%, corners 95%;
- building and applying one scramble takes 0.3 ms, so no worker is needed.

## Look

Dodecahedron body: every cell's faces inset in their own plane (0.3 mm gap, 0.7 mm outer bevel, 0.12 mm inner bevel), hulled; the solid's 30 edges and 20 vertices are rounded by three facets per edge and one per vertex, sized so the flat of a face stops 1 mm in. Stickers: the cell's face pulled in 1.2 mm from each cut line, or 1 mm + the flat border from each rounded edge, so the black plastic that shows around every sticker is the same width on every side (`tests/megaminx/mesh.test.ts` ray-casts the body: all 132 stickers, every side, within 0.06 mm of 0.35 mm). Corner stickers take a 1 mm corner radius, the rest 1.5 mm. Sizes assume the face inradius is 31 mm (a 62 mm puzzle, as MoYu's Aohun is listed).

## Guesses and limits

- **Cut depth** is fitted to three photos of three different puzzles that agree to ±0.01, but makers differ: a deeper cut gives the Hungarian Supernova. Only the plain Megaminx is modelled.
- Colour shades, 31 mm inradius, gap, bevels, edge rounding and sticker corner radii are not measured, only chosen to look like the photos (borders in the layover blend match to the eye, not fitted).
- The real puzzle's centres are fixed to the core and only turn about their own axes; here a centre belongs to its layer and turns with it, which is invisible (a plain colour) and gives the same states.
- The names of the five lower-ring faces (`DR DBR B DBL DL`) are this simulator's choice; only `U F R BR BL L D B` and the opposite pair `F`/`B` are confirmed by the sources read. The speedsolving *Megaminx* page's face list could not be fetched in full. The WCA moves, which are what scrambles use, do not depend on these names.
- No face-turn blocking, jumbling or twisting: the Megaminx has none.
