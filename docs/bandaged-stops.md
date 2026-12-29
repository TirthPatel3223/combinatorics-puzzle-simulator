# 3×3×3s with stops (HKNowStore chunk 14, 8 puzzles)

All 8 run on the bandaged engine ([bandaged.md](bandaged.md)); their definitions are in `src/bandaged/specs/stops.ts`.
None has the same pieces and turns as a puzzle that was in the app, so none was dropped.

| Puzzle | Tab id | What stops it |
| --- | --- | --- |
| TomZ Constrained Cube Mix I | `tomz-constrained-cube-mix-1` | white, orange and blue stop at 90°; yellow, red and green at 180° |
| TomZ Constrained Cube Mix II | `tomz-constrained-cube-mix-2` | white, orange and blue at 270°; yellow, red and green at 90° |
| TomZ Constrained Cube Mix III | `tomz-constrained-cube-mix-3` | white, orange and blue at 180°; yellow, red and green at 270° |
| TomZ Constrained Cube 180 & 333 Hybrid | `tomz-constrained-180-hybrid` | blue and green (opposite) stop at 180°; the other four are free |
| Evgeniy Edge-Road Bandage Cube | `evgeniy-edge-road-cube` | no-entry signs on the four edges of the blue face |
| Evgeniy Corner-Road Bandage Cube | `evgeniy-corner-road-cube` | no-entry signs on its four corners |
| Evgeniy Belt-Road Bandage Cube | `evgeniy-belt-road-cube` | no-entry signs on all eight |
| Okamoto Latch Cube III (4 Latch Faces) | `okamoto-latch-cube-3` | the Latch Cube's arrows without those on the blue and green faces; blue body |

## Sources

Read on 2026-12-29. hknowstore.com was not opened (its robots.txt shuts Claude out).

- [Twisty Puzzles museum, Constrained Cube](https://www.twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=1691): Tom van der Zanden, Calvin's Puzzle, the seven variants.
- Museum pages of the road cubes: [Belt](https://www.twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=6319), [Corner](https://www.twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=6321), [Edge](https://www.twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=6324).
- [Strefa Kostek, TomZ Constrained Cube 180 & 333 Hybrid](https://strefa-kostek.pl/calvins-puzzle-tomz-constrained-cube-180-333-hybrid-7467.html): text and photos.
- [Kubekings, Okamoto Latch Cube III](https://kubekings.fr/modifications-3x3/okamoto-latch-cube-iii.html): photos (black body).
- A thumbnail of the shop's blue-bodied Latch Cube III and of its diagram of the three Mix cubes, as an image search shows them.

## What the photos settle, and what is a guess

| Puzzle | Settled | Guess or assumption |
| --- | --- | --- |
| Mix I, II, III | two kinds of stops, each on the three faces round one of two opposite corners | which corner has which angle was read from a small picture of the shop's diagram; Mix III is the least sure |
| 180 & 333 Hybrid | grooves on blue and green only | - |
| Road cubes | signs, places and bar directions on the blue face; the other faces plain | the print on the blue centre is left out |
| Latch Cube III | green and blue plain; arrows on white, red, yellow and black | the arrows on the faces the photos do not show fully are those of the Latch Cube |

## Scrambles

A scramble is a list of real moves from the solved puzzle; the panel lists and plays every one, and undo goes back to solved. As on the other
puzzles of the engine it plays algorithms first, each putting every stop, sign and arrow back where one stood, and then free turns. The
algorithms were found by `tools/bandaged/algs.gen.ts` on this engine; none is published. The Hybrid's four free faces need none.

Measured over 60 scrambles per puzzle (`tools/bandaged/mix.gen.ts`), beside walks of 3000 free turns in brackets. *Away* is the share of
pieces not in their own place (the six centres only spin), *together* the share of touching neighbours still sitting together. No scramble
came out solved.

| Puzzle | Algorithms | Moves (least/mean/most) | Away | Together |
| --- | --- | --- | --- | --- |
| Mix I | 7 | 99/101/104 | 0.83 (0.83) | 0.00 (0.04) |
| Mix II | 7 | 98/100/102 | 0.84 (0.83) | 0.00 (0.03) |
| Mix III | 6 | 98/100/102 | 0.86 (0.85) | 0.00 (0.04) |
| 180 & 333 Hybrid | random turns only | 40/40/40 | 0.74 (0.75) | 0.00 (0.03) |
| Edge-Road | 4 | 81/90/96 | 0.67 (0.66) | 0.09 (0.13) |
| Corner-Road | 6 | 84/91/100 | 0.72 (0.70) | 0.09 (0.13) |
| Belt-Road | 4 | 86/92/98 | 0.68 (0.67) | 0.17 (0.22) |
| Latch Cube III | 6 | 95/97/98 | 0.71 (0.72) | 0.00 (0.04) |

**The road cubes are partly bandaged by their own signs.** A sign locks exactly the face it lies on, so a signed piece is never carried by
a turn of that face. A signed edge therefore stays beside its centre for good, and a signed corner beside one of its edges: 4 such pairs of
neighbours on Edge-Road, 4 on Corner-Road, 8 on Belt-Road. A walk of 300,000 turns parts every other pair and none of these.

## Photo layovers

`ONLY=<ids> npx vitest run --config tools/bandaged/vitest.config.ts tools/bandaged/layover.gen.ts`, then `python tools/bandaged/stops_layover.py`.
Sheets (`real | model | blend | outlines`) go to `fit-out/hk-chunk14/`. The score is as in [bandaged.md](bandaged.md).

Camera fit, then the share of sticker area in the same colour (Dice), against the same model with its cuts pushed out by 5% ("wrong").

| Puzzle | Photo | Dice | Wrong model | Outline |
| --- | --- | --- | --- | --- |
| Belt-Road | 06319-01.jpg | 0.893 | 0.831 | 0.987 |
| Belt-Road | 06319-02.jpg | 0.891 | 0.849 | 0.983 |
| Corner-Road | 06321-01.jpg | 0.907 | 0.856 | 0.989 |
| Corner-Road | 06321-02.jpg | 0.895 | 0.851 | 0.986 |
| Edge-Road | 06324-02.jpg | 0.906 | 0.848 | 0.990 |
| Edge-Road | 06324-03.jpg | 0.904 | 0.848 | 0.989 |
| 180 & 333 Hybrid | 33595.jpg | 0.966 | 0.966 | 0.979 |
| 180 & 333 Hybrid | 33596.jpg | 0.956 | 0.954 | 0.983 |
| Latch Cube III | kk-26176.jpg | 0.877 | 0.820 | 0.986 |
| Latch Cube III | kk-26177.jpg | 0.886 | 0.825 | 0.994 |

- The Hybrid is stickerless with solid faces, so its score cannot tell where the inner cuts are: the wrong model scores the same. They were checked
  on their own, by laying a flat grid on two faces of photo 33595: the cuts lie at 0.29 and 0.70 of the edge, the model's (the other TomZ cubes') at
  0.295 and 0.705.
- The photos of the Latch Cube III show the black-bodied one; the model has the shop's blue body.

## Limits

- There is no solver ladder for these puzzles.
- Logos and the maker's print on the stickers are left out.
- The three Mix cubes have no usable photo of the real puzzle, so they have no layover. Their cuts and look are those of the other TomZ cubes, which were fitted to photos.

## Changed in an older puzzle: TomZ Constrained Cube Ultimate

It locked both white and yellow: the three faces across from the ones on the shop's photo were taken to have the same stops. Photos 05 and 06 of the
[museum page](https://www.twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=1691) show one unboxed Ultimate from both sides, so all six centres: the
yellow one is plain, without a groove, and the face turns all the way round. The other five were right. Web search extracts agree: one free face, one
locked, two at 90° and two at 180°, and the same colour for each in the extract of a [Japanese wiki](https://wikiwiki.jp/rubik/Constrained%20Cube)
(page not opened). Its example algorithm used the locked face and could not be played; it is now `R B R' B'`.

Its scramble keeps the old algorithms, which are still legal; the free turns after them now use yellow too (measured over 60 scrambles in
[bandaged.md](bandaged.md)). Over photos 05 and 06 the model scores 0.919 and 0.977 (Dice; the wrong model 0.915 and 0.977, as for the other solid
cubes), and the yellow side lies on the photo, plain centre included.

Not changed: on every TomZ cube in the app each groove starts from the top of its face. On these photos some of the teeth sit elsewhere round
their centre. The lengths of the grooves, and so the stops, agree.
