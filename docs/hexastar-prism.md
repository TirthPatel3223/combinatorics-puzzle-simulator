# Galaxy Puzzle Hexastar Prism

Interactive 3D model in `src/hexastar/` (tab `?puzzle=galaxy-hexastar-prism`). The geometry is fitted to
photos of the real puzzle; the move set is a best-judgment model of a jumbling-only puzzle whose axes do
not line up. Each fact below says where it comes from.

## 1. What the puzzle is (confirmed)

| Fact | Source |
|---|---|
| Galaxy Puzzle **Hexastar Prism**, inventor Wei-Chen Guo, 2025, 78 USD | [Twisty Puzzles museum 13400](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=13400) |
| "Corner turning hexagonal prism", mechanism "Jumbling only axis system (face turning hexagonal dipyramid)", 130 mm inner diameter, about 650 g. The listed "height 150" is most likely the corner to corner width 2s (s = 75 mm) | museum page, [CubeIn](https://cubein.cn/products/galaxy-puzzle-hexastar-prism-cube) |
| Hexagonal prism shape mod of the GuoCube Hexagram Dodecahedron; "vertex turning hexagonal prism geometry ... horribly jumbling only ... stored cuts"; piece families: short and long diamonds (scrambled by slice turns), two kinds of trapezoids, stored trapezoids; "when scrambled, it resembles a crystal" | Skallos in the [forum thread](https://twistypuzzles.com/forum/viewtopic.php?t=40686) |
| Rails mechanism, void core, noisy, can derail on a half turn | forum, reviews, [unboxing](https://www.youtube.com/watch?v=OemSUtNcOws) |
| Turns on several axes, turns chain, some axes get blocked after a turn, centres move, "up up down down" gives 3-cycles; plan: return to prism state first | [Anacky's review](https://www.youtube.com/watch?v=DM0VikXibp4) (transcript) |
| **Assembly guide**: the puzzle comes apart into a big half and a small half, each a hollow bowl with a spherical dish and studs; the halves are staggered by an angle and slid into a circular rail ("orbit") | the manufacturer's PDF "How to assemble the Hexastar cube" (3 pages), supplied by the user |

## 2. Geometry fitted from photos

Units: circumradius = side = 1 (75 mm). Method: the three side faces and the top face of
`cubein-3.jpg` are rectified from their corners (`tools/hexastar`), then plane orbits under the prism's
symmetry group are fitted by differential evolution against the dark seams (`fit_orbits.py`, `fit_top.py`,
`fit_joint.py`).

* All three side faces carry the same pattern (6-fold symmetry confirmed): a central hexagon, a hexagram,
  horizontal seams.
* A "vertex-direction" family also fitted the sides, but it is a near duplicate of the face-direction one
  (it produced doubled seam lines) and it **fails on the top face** (score 34 against 10.4; adding it to the
  face-direction planes makes the top worse). It is not in the model.
* Final model, joint score 10.8 on top and sides (the optimum is 10.77):

| Part | Value |
|---|---|
| Height | 1.50 (113 mm); the top face alone prefers 1.5 |
| 12 half planes | normals tilted 30° above or below the horizontal, azimuth 30°, 90°, ... (towards side-face centres); plane 0.07 from the centre |
| Layer planes | z = +-0.30 |
| Stored cuts | z = +-0.43, only in the central arm of each side face (|x| < 0.28), fitted to the photo's short strips |

Pieces are the cells of this arrangement that reach the outer surface (the core is hollow: 153 interior cells
are dropped), with cutting slivers trimmed (a surface cell whose largest sticker is under 0.0075 of a side
face, the smallest real sticker measured being about 0.010). Result: **206 pieces, 260 stickers: 29 per side
face, 43 per end face**.

### Layover against the photos (`tools/hexastar/layover.py`, `layover_top.py`)

Model sticker outlines, rounded as in the 3D render, rasterised over the rectified photo faces:

| Face | Dice |
|---|---|
| side, green / red / purple (3 independent faces of one photo) | 0.92 / 0.88 / 0.88 |
| top (white) | 0.91 |

The photo masks include any non-dark pixel, so 0.9 is close to the practical ceiling (the playbook targets 0.85).
The model rendered with one half turned 30° about its tilted axis looks like the guide's staggered-half
photos (a cap rotated on the lower part with a visible tilted split plane).

## 3. Moves (best judgment)

Every turn is "the part beyond a plane, rotated about that plane's normal".

* **Layers `U`, `E`, `D`** turn about the vertical axis. The cuts repeat every 60°, so 60°, 120° and 180° turns
  always line up and keep the prism shape.
* **Halves `B1`..`B12`**: the part beyond a half plane (the smaller side, 0.07 past the centre) turns about
  the tilted axis. No angle realigns every other cut (`tools/hexastar/stops.py` checks each degree), so this is
  the jumbling part. **Jumbling stops**: a turn about axis `a` carries cut normal `u` onto cut normal `v`
  exactly when `a.u = a.v`; the angle is the signed angle between their projections. For every half this gives
  **98.21°, 147.80° and 180°** (both directions), computed in `geometry.ts` (`HALF_STOPS`). At a stop the turned
  part's cut lies on another axis, so that axis unlocks. Example: `B1` +98.21° frees B3 and B12, +147.80° frees
  B2 and B11, -147.80° frees B6 and B9. Halves only turn to a stop, which is why they chain like the real puzzle.
* **Legality**: a turn is refused while any piece straddles its cut. A piece is a thin shell on rails, so only
  the part outside the hollow core (radius 0.75) counts (`classify` in `state.ts`).
* **Scramble**: a seeded walk of 26 turns over whatever axes are free at that moment (layers and halves),
  retried with the next seed until at least 45% of pieces sit in another layer and 65% are far from home
  (`HexState.mixing()`); every turn is animated and listed. Typical result: about 95 of 206 pieces change layer,
  135 displaced.
* **Search results** (`tests/hexastar/engine.test.ts`): from solved, the only prism-shaped states reachable within
  two turns are layer rotations; a tilted half turn cannot be undone except by turning back, so the prism shape is
  never regained after a jumble. This is the model's finding, not the real puzzle's: Anacky's video shows
  3-cycles that keep the prism shape, so the real puzzle has some cuts this model does not (see section 4).

## 4. What is still a guess

* The turning planes. The photos fix the seams but not which of them turn. The halves (assembly guide) and
  layers (forum: "slice turns", the top layer offset in `cubein-2.jpg`) are supported; Skallos's "vertex turning"
  is not reproduced (the vertex-direction axes do not fit the top face).
* The depth of chaining. After a stop only 2 to 4 axes are free, and a scramble tends to wander among two
  neighbouring axes. The real puzzle chains more and has prism-preserving 3-cycles. A different piece structure
  inside the shell (the "stored cuts" pieces, the plane offset 0.07) would change this; Skallos's pCubes file would settle it.
* The seam widths, the exact stored-cut region, the sticker colours not visible in the photos (pink, blue, orange
  on three side faces and yellow on the bottom), and the piece depths.

## 5. Tools and tests

`tools/hexastar/`: `fit_*.py` (photo fits), `stops.py` (turn angle check), `layover*.py`, `favicon.py`
(vector tab icon from the model). `tests/hexastar/engine.test.ts`: sticker counts, layer turns line up (six of
60° return to solved), stop angles, chaining, the shape-preservation search, random walk and its inverse, notation, scramble legality and mixing.
`tests/hexastar/dump.test.ts` is a developer tool (skipped unless `DUMP_FACE` is set).

Notation: `U E D`, `B1`..`B12`; an optional stop 1 to 3 after a dot (layers 60°, 120°, 180°; halves 98.21°, 147.80°, 180°; default 1); a prime turns the other way: `U.2'`, `B3.2`.
