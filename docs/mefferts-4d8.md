# Meffert's 4D8

An eight-pointed star that turns like a 2x2x2, with eight points that also turn on their own. `src/mefferts4d8/`, `?puzzle=mefferts-4d8`.

Sources: [TheCubicle](https://www.thecubicle.com/products/mefferts-4d8-puzzle) (two photos), [Twisty Puzzles museum](https://www.twistypuzzles.com/app/museum/museum_showitem.php?pkey=2701) (Heinz Molidor, conceived 2001, sold 2009; 67.3 mm tip to tip, 101 g; five photos).

The shop says it turns "somewhat similar to a skewb". The museum's photos of it part way through turns show otherwise: halves turn about the cube's axes, and tips turn a third.

## Shape

- Every side sticker lies in one of the eight planes ±x±y±z = 1, a stella octangula. Each point stands on a black octant of a small octahedron at |x|+|y|+|z| = 1.124 and is cut off at 2.231.
- Fits on four photos: 1.114, 1.127, 1.136 and 1.119; 2.227, 2.244, 2.236 and 2.219.
- Black border 2.1 mm round the side stickers and 1.15 mm round the small end ones (fits: 2.0 to 2.2 and 1.0 to 1.2 mm).
- No piece leaves its octant, so nothing blocks.

**Colours.** Four: opposite planes share one, and a tip's end repeats the colour of the plane it is parallel to. Every tip shows all four. All photos of both units agree. The model has the shop unit's pink, orange, green and blue; the museum's has orange, yellow, green and blue.

## Moves and scramble

`U D R L F B` with `'` and `2`; a tip is named by its three faces (`ufr`, `dbl`) and turns a third clockwise, `'` back.

The black pieces look alike, so only the tips count: 7! × 3⁷ = 11,022,480 positions. A scramble picks one of the 5,040 arrangements at random, reaches it in exactly 11 turns of U, R and F, then twists every tip at random. Positions with more than one of the 12 neighbouring pairs still together are drawn again.

## Layover

| photo | whole puzzle | faces seen squarely | per kind of piece (squarely) | wrong model |
|---|---|---|---|---|
| 8a (museum) | **0.950** | 0.980 | cap 0.97, side 0.98 | 0.816 |
| 8b (museum) | **0.922** | 0.991 | cap 0.99, side 0.99 | 0.803 |
| 8c (TheCubicle) | **0.875** | 0.979 | cap 0.98, side 0.98 | 0.784 |
| 8d (TheCubicle) | **0.868** | 0.981 | cap 0.98, side 0.98 | 0.736 |

The wrong model has the tips' feet and ends 10% further out. The whole-puzzle score of 8c and 8d is lower because the reflections under the puzzle count against it.

To repeat: `npx vitest run -c tools/octa/vitest.config.ts export4d8`, then `python tools/octa/layover.py 4d8`.

## Limits

- The photos' puzzles have a few more ridges between the black pieces than the model.
- No solver stages yet.
