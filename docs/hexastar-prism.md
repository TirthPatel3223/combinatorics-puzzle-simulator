# Galaxy Puzzle Hexastar Prism (research notes, no simulator yet)

Status (2026-12-14): research and geometry fitting only. There is **no app code** for this puzzle yet,
because the move structure is not pinned down by anything public (see "Open questions"). Nothing here
is a guess presented as fact; every number is tagged with where it came from.

## 1. What the puzzle is (confirmed)

| Fact | Source |
|---|---|
| Galaxy Puzzle **Hexastar Prism**, inventor Wei-Chen Guo ("Mr. Guo"), 2025, 78 USD original price | [TwistyPuzzles museum pkey=13400](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=13400) |
| Corner turning hexagonal prism; mechanism "Jumbling only axis system (face turning hexagonal dipyramid)"; "In any way it is a jumbling only puzzle" | same page |
| 130 mm inner diameter, "150 mm" height, about 650 g. The CubeIn listing says 12.8 cm face to face, 669.4 g | museum page, [CubeIn](https://cubein.cn/products/galaxy-puzzle-hexastar-prism-cube) |
| It is a hexagonal prism shape mod of the GuoCube **Hexagram Dodecahedron** (3D print only) | museum page, forum |
| "Vertex turning hexagonal prism geometry ... horribly jumbling only. It also has stored cuts." Piece families named: short and long diamonds (scrambled easily by slice turns), two kinds of trapezoids, stored trapezoids (hard to reach) | Skallos in the [forum thread](https://twistypuzzles.com/forum/viewtopic.php?t=40686) |
| Rails mechanism, void core, noisy, can derail or come apart on a half turn like the MF8 Master Pentultimate | forum posts, CubeIn reviews, [unboxing video](https://www.youtube.com/watch?v=OemSUtNcOws) at 17:00 |
| Turns well on several axes; chains of turns work; some axes get blocked after a turn (jumbling); centres move; "up, up, down, down" style sequences 3-cycle three pieces; solver's plan is to return to prism state first, then fix corners and centres | [Anacky's review](https://www.youtube.com/watch?v=DM0VikXibp4) (Spanish, transcript read) |
| T4r4sB's reading: a deep cut of Madness (like a Minimal Hex) with some unbandaging cuts that allow core shifting | forum thread |

The identification agent run on this task never found the museum entry; the entry and the forum thread were
found by hand. The agents' general web search finds nothing under "GalaxyPuzzle".

## 2. Photos (kept locally in `dev-assets/hexastar-prism/photos`, gitignored)

* `museum-01..08.jpg`: 350 x 350 museum photos (black, white, orange-transparent and stickerless versions).
  `museum-08` is not a clean solved state: the top layer is a little turned.
* `cubein.jpg`, `cubein-1..3.jpg`: 800 x 800 CubeIn product photos. `cubein-3.jpg` shows three side faces
  nearly square on (green, purple, red) plus the top, solved. `cubein-2.jpg` is a mid-state.

## 3. Geometry from the photos

Method: rectified the three side faces of `cubein-3.jpg` from their four corners to 628 x 912 canvases
(`tools/hexastar`). All three faces carry the **same** pattern, which confirms the 6-fold symmetry of the shell.
The pattern on one side face: a central hexagon with flat top and bottom, a hexagram of diagonal seams, and
horizontal seams above and below.

Measured on the green face (face width = prism side `s`, height `h`):

* Seam directions: horizontal and two diagonals at about +-55 deg in the rectified canvas. The diagonals
  are the only slope on the face, which rules out "one plane per prism corner" (that family also leaves a
  second, half-steep slope that is absent in the photo).
* Horizontal seams at 192 / 268 / 636 / 718 px of 912 (symmetric about the middle).
* Diagonal seams: two parallel lines on each side, ratio inner : outer = 0.70, the same ratio as the horizontals.

Plane-orbit fit (`fit_orbits.py`, `fit_nice.py`: differential evolution over planes `n.x = d` and their images under the
prism's symmetry group, scored by chamfer distance to the dark seams of all three faces):

| family | azimuth | tilt above horizontal | offset d (unit normal, circumradius 1) |
|---|---|---|---|
| A, corner direction | 0 deg | about 30 deg (28 to 32 over fits) | 0.338 |
| B, face-centre direction | 30 deg | about 30 deg (29 to 30) | 0.07 (a thin central slab) |
| H, horizontal | n/a | 90 deg | z = +-0.30 |

and a prism height `h` of about 1.50 side lengths (fits ranged 1.3 to 1.6). With `s` = 75 mm (across flats 130 mm) that is
about 113 mm high, not 150 mm. The museum's "height 150" is probably the corner to corner width 2s.

Limits of this fit:

* Score about 9.8 (px). A second horizontal pair at about +-0.43 is present in the photo but only over part of the
  face, and the diagonal seams are double lines (gaps between pieces). Real seams are partial: the real face has about 25 stickers
  where the full set of fitted planes would cut 39 regions. That matches the "stored cuts" in the forum.
* The tilt of family A (30 deg) is not the tilt of a line from the centre to a prism corner (about 37 deg at `h` = 1.5), so
  the "vertex turning" axes are either tilted differently or the fit is biased.
* Rotating a cap about any of these axes never lands the other fitted planes back on themselves (checked
  at every degree, `stops.py`). So stable turn angles cannot be derived from the plane set alone.

## 4. Open questions that block the build

1. Which cuts are real pieces boundaries and which are stored (partial)? Needs a piece list: Anacky's
   assembly guide linked on the CubeIn page, or Skallos's pCubes file (promised in the thread, not found yet).
2. Turn axes, depth and the angles the rails stop at. The only video of turns is hand held (`DM0VikXibp4`, 3:30 to 4:10 and 7:00 to 12:00).
3. Whether the faces fit a simple 12-axis plane model at all, or the real pieces are rail-guided shapes.

## 5. Next steps if this is continued

* Get the pieces from the assembly guide / pCubes file; fit the sticker partition (about 25 per face) from the rectified faces.
* Ask the owner of a copy (the user, Anacky, Skallos, Zzupler, serverorsevered all have one) for: one turn of each axis held
  half way and finished, and the move that returns to prism state.
* Then reuse the `src/quantum4` jumbling engine (full transforms, interned orientations, straddler check, protrusion
  handling) and write the scramble as a random walk over legal stops, every move listed.
