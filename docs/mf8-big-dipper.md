# MF8 Big Dipper

The Heaven's Eyes mechanism on a trapezo-rhombic dodecahedron. The engine is shared with its two
relatives (`src/sunfamily/`); this page covers what is particular to the Big Dipper. Its spec is
`src/sunfamily/specs/big-dipper.ts`.

## Identity and sources

MF8, 2018, designed by Mr. Fok; 145 mm; twelve faces; 36° turns; jumbling.

- TwistyPuzzles museum, pkey 7189: five pictures, the fifth a colour net of all twelve faces and six
  four-face corners (`https://twistypuzzles.com/museum/large/07189-0k.jpg`, k = 1..5).
- Popa's article on the sun puzzles (`dev-assets/dodeca9/SunTwistyPuzzles.pdf`), figures 2, 8 and 13,
  tables 2 and 3. Figure 2 has the sharpest studio photo of this puzzle.
- Shops: <https://www.thecubicle.com/products/mf8-big-dipper> and
  <https://cubein.cn/products/mf8-big-dipper-puzzle> (two 800 px photos).
- No video review was watched.

## The solid

A rhombic dodecahedron with one half turned 60° about a three-fold axis. It stands on that axis:
three rhombi on top, three on the bottom (the mirror image of the top ones) and a band of six
upright trapezoids. Neighbouring faces always have normals 60° apart.

The six places where four faces would meet in a point are cut off into shallow inverted pyramids:
each holds four three-colour corner pieces whose third faces lie on the planes of the three-valent
corners next to them. With a face's inradius as 1, the bottom of a pyramid is 1.061 from the centre
(a sharp corner would be at 1.414). A camera fit of this solid to the two cubein photos
(`tools/sunfamily/big-dipper/fit_camera.py`) gives silhouette Dice 0.985 and 0.945, and face colours
agree on 93 % and 85 % of the pixels.

## Colours

| face | colour | face | colour | face | colour |
| --- | --- | --- | --- | --- | --- |
| UL | blue | FL | red | DL | dark green |
| UR | cream | F | white | DR | grey |
| UB | orange | FR | light green | DB | purple |
| | | BL | light blue | | |
| | | B | yellow | | |
| | | BR | pink | | |

Each pyramid has the colour of a face it does not touch. Top: yellow, red, light green. Bottom:
white, pink, light blue. The arrangement and its handedness follow the museum net and agree with the
shop and article photos. Grey is seen only on the net. The hex values are chosen by eye.

## Pieces and moves

308 pieces with 396 stickers: 12 centres, 32 three-colour corners, 24 edges, 120 petals, 60 left and
60 right rays; and the hidden pieces under them.

Faces are `UL UR UB FL F FR BL B BR DL DR DB`, turned clockwise seen from outside: `R+` 36°, `R`
72°, `R3+` 108°, `R2` 144°, `R5+` 180°; `'` or `-` turns back. A turn is refused when a piece across
its cut is in the way.

Views: Corner (the three-fold corner of blue, white and red), Face-on (white), Edge (blue and white).

## Cuts

The cuts, pieces and stickers are the Sunminx's (`docs/mf8-sunminx.md`): no parameter was refitted for
this puzzle. The solid's faces meet at other angles than a dodecahedron's (109.5° between two faces
instead of 116.6°, rings of 70.5° where the mechanism has 72°); the turning is computed on the
dodecahedron's slots and only the drawing absorbs the difference.

## Scramble

The family's scramble (`src/sunfamily/scramble.ts`): short algorithms that part solved neighbours,
found by a search (`parting.ts`), then the jumbling walk. 212 to 221 turns, all listed and played, 0.7 s to build. Ten
seeds (`MODEL=big-dipper npx vitest run -c tools/sunfamily/vitest.config.ts tools/sunfamily/mixing --disableConsoleIntercept`):

| measure | value |
| --- | --- |
| largest block still whole | median 2 %, worst 3 % |
| stickers gone from the calmest face | 22.6 on average, at least 21 |
| faces free to turn afterwards | 5.0 on average, at least 4 |
| centre–petal pairs still together | 26 % (worst 31 %) |
| petal–ray pairs | 24 % (worst 28 %) |
| edge–ray pairs | 33 % (worst 38 %); no edge keeps all four rays |
| corner–ray pairs | 1 % (worst 5 %) |
| corner–edge, corner–corner pairs | 0 % (worst 2 % and 4 %) |

Edge and ray pairs are the hardest to part; `docs/mf8-heavens-eyes.md` explains why and how low they get.

## Layover

The app's sticker meshes over photos through a fitted camera (only the camera is fitted):

```
python tools/sunfamily/big-dipper/clean.py
MODEL=big-dipper npx vitest run -c tools/sunfamily/vitest.config.ts tools/sunfamily/export
python tools/sunfamily/layover.py big-dipper
```

Sheets (photo, outlines, difference, render): `fit-out/sunfamily/big-dipper/layover-<photo>.png`.

| photo | Dice, stickers seen | all | wrong depth (0.45) |
| --- | --- | --- | --- |
| cubein-0 | 0.922 | 0.909 | 0.729 |
| fig2 (article) | 0.907 | 0.828 | 0.680 |
| cubein-1 | 0.899 | 0.895 | 0.723 |
| cubicle (puzzle about 300 px) | 0.862 | 0.811 | 0.714 |
| museum1 (350 px picture) | 0.695 | 0.649 | 0.713 |

The museum picture is too small to measure: 13 stickers matched, and the wrong model scores as well.

On cubein-0 the families score: centre 0.96, petal 0.69, ray 0.91, edge 0.89, corner 0.93. Petals
are the smallest stickers and lose most to a few pixels of error.

## Overlaps

`tools/sunfamily/overlap` measures how far the rigid pieces run into each other on this solid. Part
way through a 36° turn they stay under 1 mm³ (0.06 mm thick). At rest after one or two turns some
positions keep up to 36 mm³ (0.35 mm), and half way through a 144° turn they reach about 190 mm³,
up to 0.46 mm thick.

## Guesses and limits

- Which hand of ray sits where at the four-face corners is a guess: they alternate round each corner.
  Some real copies are said to have been assembled differently.
- Grey's place rests on one source, the museum net.
- The inside of the pieces is the Sunminx model's, not MF8's mould.
- No solver ladder.
