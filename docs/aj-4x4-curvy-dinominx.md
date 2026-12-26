# AJ 4x4 Curvy Dinominx

`?puzzle=aj-4x4-curvy-dinominx`. Code in `src/curvydino4/`: the cutting code of AJ's Bauhinia Dodecahedron II
with the app structure of the Master Kilominx. Tests in `tests/curvydino4/`, tools in `tools/curvydino4/`.

## Sources

- TwistyPuzzles museum, "Curvy Dino Megaminx": inventor A J Lu, producer given as MF8, 2020, 42 mm edge, 340 g,
  "corner turning dodecahedron with five layers per axis", "sold under the name 'Curvy Dinominx'", signature
  `DC4[O C0.1 C1.0 E0.3 W3.3][C0.1 C1.0 E0.3]`:
  <https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=8102>
- TheCubicle, listed December 2020 with DIY stickers: "not a 4x4 at all. It is a curvy, higher order version of
  the classic Dinominx": <https://www.thecubicle.com/products/aj-4x4-curvy-dinominx>
- TheCubicle, listed June 2026, whose photos the model is fitted to. They print 9 cm across and a 4 cm edge:
  <https://www.thecubicle.com/products/aj-4x4-curvy-dinominx-1>

The photos are not in the repository (`dev-assets/` is ignored). The model uses the 40 mm edge of the shop's photo,
not the museum's 42 mm; only the millimetre sizes below depend on it.

## Geometry

A dodecahedron with its faces at distance 1 from the centre. Each of the 20 corner axes carries two cuts, spheres
round one point on the axis:

| | Value | From |
| --- | --- | --- |
| centre of the spheres, on the axis | 1.277 (the corner is at 1.258) | fit |
| outer radius | 0.4557 | the outer spheres of joined corners just touch; the fits agree to 0.003 |
| inner radius | 0.677 | fit |
| black beside a cut | 1.25 mm | fit |

Each photo was fitted by itself with its own camera (`fit.py`):

| Photo | Centre | Outer | Inner | Black, mm | Cost: one centre | two centres | cones |
| --- | --- | --- | --- | --- | --- | --- | --- |
| white face | 1.280 | 0.459 | 0.678 | 1.29 | 421.7 | 422.8 | 424.2 |
| grey face | 1.276 | 0.457 | 0.676 | 1.18 | 442.6 | 450.9 | 450.3 |
| orange face | 1.279 | 0.458 | 0.678 | 1.19 | 341.4 | 344.6 | 348.9 |
| blue face | 1.272 | 0.455 | 0.674 | 1.27 | 321.1 | 314.5 | 322.7 |

Cones fit worse on all four photos, but only by 0.5 to 2 %.

| Piece | Count | Stickers | |
| --- | --- | --- | --- |
| corner | 20 | 3 | turns in place only |
| wing | 60 | 2 | two on every edge |
| edge | 30 | 2 | two quadrilaterals, joined under the edge |
| star | 20 | 3 | three small rectangles, joined under the corner; turns in place only |
| core | 1 | 12 | the pentagon in the middle of each face; never moves |

130 moving pieces and the core, 312 stickers, 26 on a face. The museum's signature has the same kinds: two of
corners, one of edges, one of wings, and the core.

## Turns

| Written | Carries |
| --- | --- |
| `A` | the outer layer of corner A: the corner and 3 wings |
| `2A` | the inner layer alone: 3 wings, 3 edges and the star |
| `Aw` | both together |

The corners are lettered A to T. A turn is a third of a circle clockwise seen from outside; `'` turns it back.
`(…)2` repeats and `[X, Y]` means X Y X' Y'.

- The inner layer turns alone on the real puzzle: shop photo 5 shows the two layers of a corner turned by different
  amounts.
- **There are no other stops: it does not jumble.** With a layer at any other angle, the cuts of the corners beside
  it are broken, so those cannot turn. The tests check this from 5° to 115°. Shop photos 3 and 8 show layers
  parked part way: on photo 8 four corners stand near 60°, both layers together.
- No turn is ever blocked, and a finished turn always restores the shape.

## Scramble

120 random turns of single layers (`A` or `2A`), played from solved and all listed. The 40 layers are dealt like a
shuffled pack three times over, and no layer comes up again before a turn that shares pieces with it. With free
choices one face now and then kept two thirds of its colour.

Over 400 scrambles (`mixing.gen.ts`):

| | |
| --- | --- |
| stickers off their face | 81 % |
| calmest face, stickers off | mean 73 %, worst 56 % |
| largest connected solved chunk | mean 10 %, worst 18 % of the pieces |
| wings / edges in place | 2.5 % / 2.7 % |
| corners / stars in place | 24 % / 25 % (they only twist, so chance alone gives a third) |
| neighbours still together: corner-wing, wing-edge, edge-star | 2.9 %, 2.5 %, 3.0 % |
| corner-star, star-core (twist only, chance is a third) | 35 %, 25 % |

## Layover

The app's own meshes, drawn with the fitted camera over the shop's photos (`layover.py`, `midturn.py`):

| Photo | Dice | corner | wing | edge | star | core |
| --- | --- | --- | --- | --- | --- | --- |
| white face | 0.885 | 0.907 | 0.851 | 0.906 | 0.856 | 0.903 |
| grey face | 0.902 | 0.938 | 0.871 | 0.897 | 0.854 | 0.923 |
| orange face | 0.910 | 0.936 | 0.886 | 0.906 | 0.885 | 0.918 |
| blue face | 0.913 | 0.933 | 0.893 | 0.916 | 0.892 | 0.927 |
| photo 8, four corners parked at 60° | 0.892 | 0.908 | 0.876 | 0.900 | 0.857 | 0.875 |

Controls: with the outer radius 4 % off, Dice falls by 0.02 to 0.05, and with the inner radius 4 % off by 0.10 to
0.13. The model's radii are averages over the four face photos, so those are not independent checks. Photo 8 is: only
its camera and the four turning angles were fitted.

## Guesses

- **The hidden walls.** Spheres fit the lines on the faces a little better than cones, no more than that. The moves
  and the face pattern are the same either way.
- The undersides and the core: the pieces simply run in to where the cuts meet. The real mechanism is not modelled.
- The gap between pieces (0.3 mm) and the rounding of the cuts (0.5 mm) and ridges (1.2 mm) are by eye.
- The colours are matched by eye to the photos. Which colour is where is read from the photos.
- The AJ logos on two of the white stickers are left out.
