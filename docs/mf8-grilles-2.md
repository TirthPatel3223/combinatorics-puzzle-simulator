# MF8 Grilles II (Grilles Cube II)

Simulator for **MF8's Grilles Cube II**, also sold as **Window Grilles II** (`?puzzle=mf8-grilles-2`).
Code in `src/grilles2/`, fitting and layover tools in `tools/grilles2/`. Reference stills are in
`dev-assets/grilles-2/ref/` (not committed: they are other people's photos).

## 1. Identity and sources

66 mm, MF8, designer Mr. Fok, 2018. A 3×3 face-turning cube whose eight corners also turn, at two depths.

- [Twisty Puzzles museum, pkey 6789](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=6789): identity, size, classification.
- Product photos: ZiiCube's "MF8 Window Grilles II" set (900 px): solved from two corners, after a corner turn,
  scrambled, mid face turn, and a corner assembly taken apart.
- [twistypuzzling, "Grilles II Cube Tutorial"](https://www.youtube.com/watch?v=-hnKfIOHnpo): near face-on frames,
  turns in motion, the solving method and algorithms.
- [Danavi Puzzles' stickerless review](https://www.youtube.com/watch?v=rHJ7DoZmaeg) and
  [PeteTheGeek196's unboxing](https://www.youtube.com/watch?v=ra2hMXW3r7I): corner turns half way, solved views.

Not the same puzzle: Grilles I (one corner depth), Crazy Grilles.

## 2. Geometry

Model units: the cube is `[-1, 1]³`.

| Cut | Value |
| --- | --- |
| Face slabs | planes `\|x\|, \|y\|, \|z\| = 1/2` |
| Corner spheres | two per corner, shared centre `1.12 × vertex` (on the body diagonal, just outside the cube) |
| Shallow ("tip") circle on a face | radius `(c − a)·√2 = 0.877`: passes through the slab-line crossing `(a, a)` |
| Deep circle on a face | radius `hypot(c, c − a) = 1.280`: passes through the middle of a slab line `(0, a)` |

with `a = 1/2`, `c = 1.12`. So the whole pattern has one free number besides `a`.

That gives **98 visible pieces and 174 stickers, 29 per face**: 8 corners; 5 pieces along every edge (2 small
"slivers" that go with the tip, 2 "tall" pieces between the two circles, 1 middle wedge between the two corners'
deep cuts); and 5 in the middle of every face (the diamond centre and 4 diagonals). The remaining 29 cells are
inside and show only bare plastic. Every turn is legal from every position: no bandaging, no jumbling.

### How it was fitted

`fit.py` fits one pinhole camera per photo (all three visible faces at once) plus the cut numbers, by matching
predicted black gaps to dark pixels. `gapfit.py` then finds the middle of each gap along every curve and
least-squares fits the offsets.

- All five numbers free (`a`, two radii, two centres): `a = 0.4994`, centres 1.124 and 1.121, radii 0.877 and
  1.282. The radii predicted from the centres by the two coincidences are 0.883 and 1.282.
- With the coincidences built in: `a = 0.5016`, `c = 1.107`.
- `constrain.py` compares alternatives (correlation, 1 is perfect; this design 0.72 to 0.74): face cuts at 1/3
  about 0.43, the first attempt's numbers about 0.02.
- **The sphere centre is the least certain number.** Spheres centred exactly on the corners still score 0.70 to
  0.72, because their circles can pass through the same grid points; the two curves differ by about 1 mm where
  they reach a cube edge. The gap-centre fit prefers 1.11 to 1.12 (rms 0.0079 against 0.0087), and the free fit
  puts both families there on its own.

## 3. Verification (render over photo)

`render.gen.ts` rasterises the app's own meshes; `layover.py` lays them over the photos
(`fit-out/grilles-2/layover-faces.png` and `layover-views.png`).

- **Face-on**, 7 real faces: sticker mask Dice 0.885 to 0.935. Six are the two solved product photos, which the
  geometry was also fitted to. The seventh is a tutorial video frame of another copy that the fit never saw
  (only its 8-number flattening was tuned, against the model's black lines).
- **Whole cube** through the fitted cameras: Dice 0.895 to 0.917, silhouette IoU about 0.91.
- **After a turn**: the photo after one deep and one tip turn of a corner agrees with the model's state `UFR ufr`
  on 97% of sticker pixels, which checks which pieces each depth carries. Other turns score lower: 86% for
  `UFR` alone or `UFR ufr′`, 73% for `UFR′ ufr′`.
- **What Dice can and cannot tell.** It catches wrong layouts, but not fine curvature: the model with spheres on
  the corners scores only about 0.01 lower. Section 2's line fits settle that.

## 4. Scrambling and algorithms

No maker or community source found publishes a scramble. The app makes its own (`scramble.ts`): 12 rounds of
8 random turns (30% face, 45% deep corner, 25% tip) followed by one published algorithm aimed at a random place,
then 12 more random turns; 176 turns, all listed and played. `mixing.gen.ts` compares it with a 3000-turn random
walk: the share of each kind of piece still in place is within sampling noise of the walk, and neighbouring
stickers that still match are 0.172 against the walk's 0.165.

Notation: `R` face turn; `UFR` deep corner turn; `ufr` tip turn; clockwise seen from that face or corner.

| Algorithm | Turns | From solved it |
| --- | --- | --- |
| Inner edge 3-cycle ("down down up up") | `[UFR′, UFL′]` | moves 3 middle wedges, nothing else |
| Corner series | `U R U′ L′ U R′ U′ L` | cycles 3 corners, nothing else |
| Corner series mirrored | `U′ L′ U R U′ L U R′` | cycles 3 corners the other way |
| Edge series | `F R′ F′ R` | 3×3 commutator |
| Sune | `R U R′ U R U2 R′` | 3×3 last layer |
| Slice turn | `UFR ufr′` | turns only the ring between the two cuts (edge pairing) |
| Twist one corner | `ufr` | start of the single-twisted-corner fix |

Sources: the tutorial above and the algorithm videos it links.

## 5. Reproducing

```
python -I tools/grilles2/fit.py          # about 7 minutes
python -I tools/grilles2/constrain.py
python -I tools/grilles2/gapfit.py
npx vitest run -c tools/grilles2/vitest.config.ts render
python -I tools/grilles2/layover.py
```

`favicon` and `mixing` run through the same Vitest config.

## 6. Not modelled

- The printed 福 / mf8 logo on the white centre.
- The real puzzle catches when corners are slightly misaligned (the tutorial says so); the app's turns never do.

## 7. Lesson from the first attempt

The first version guessed the cuts (face planes at 1/3, spheres on the corners) without fitting them. It passed
its engine tests and looked nothing like the puzzle: 96 of its 199 pieces had no room for a sticker. The same
numbers score 0.02 against the photos.
