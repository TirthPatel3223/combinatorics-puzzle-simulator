# LanLan 4×4 Octahedron

A 4×4×4 in the shape of an octahedron, sold by TheCubicle. Tab `lanlan-4x4-octahedron`; engine `src/octahedra`,
proportions in `src/octahedra/puzzles/lanlan4.ts`.

## The real puzzle

| | |
|---|---|
| Maker | LanLan, mass produced from 2010 |
| Design | Trajber's 4×4×4: a 4×4×4 truncated and built out to an octahedron. The museum names Jürgen Brandt, 2001 |
| Size | 74 mm edges, 123 g |
| Turns | the six corners of the octahedron are the 4×4×4's six faces; every layer turns 90° |

Sources: Twisty Puzzles museum [1629, Trajber's 4x4x4](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=1629)
(looked at, nothing downloaded); TheCubicle's two product photos (`dev-assets/octa6/lanlan4/photos/`); HISPANIC CUBES'
tutorial on YouTube (`GaJ-lgSupvY`, frames at 14–50 s).

Not to be confused with Adam Zamora's Octahedron 4x4x4 (museum 2848) or Andreas Nortmann's faceless octahedral 4x4x4
(museum 1630).

## Pieces

56 pieces with one sticker each, seven to a face:

- 8 small triangles: the 4×4×4's corners. They only move among the 8 triangle places. Their twist does not show.
- 24 wings (trapezoids), 3 of each colour.
- 24 centres (rhombi), 3 of each colour. The four centres round one corner have four different colours, so unlike on
  a cube each has to go back to a place of its own colour exactly.

Positions, counting turns of the whole puzzle as one: 8! · (24!/6⁸)² / 24 ≈ 2.3 × 10³⁸.

## The cuts

Planes at ±`CUT` and 0 on each of the three axes, with a corner of the octahedron at 1. The middle cuts run along the
octahedron's edges. Fitted to the black and the white puzzle of the shop photo separately:

| | black | white | app |
|---|---|---|---|
| cut distance (`refit.py`, `lanlan4_fit.py`) | 0.2848, 0.2860 | 0.2845, 0.2843 | 0.285 |
| border, large stickers (mm) | 2.13 | 2.15 | 2.15 |
| border, small triangles (mm) | 0.72 | 0.97 | 0.85 |

`CUT` is below 1/3, so the three cuts of a face do not meet in one point: they leave a small triangle the same way up
as the face, and it carries a sticker of its own (seen on every face in the shop photos, the museum photos and the
video). The mirror case, an upside-down triangle (`CUT` = 0.382), scores 0.66 against 0.87 on the black puzzle.

The small stickers have a narrower border than the large ones. With one border for all, they all but vanish (Dice
0.28 on the triangles alone); the photos show them clearly. Each sticker still has the same border on all its sides.

## Colours

By corner direction (x = R, y = U, z = F):

| UFR | DFR | DFL | UFL | DBR | DBL | UBL | UBR |
|---|---|---|---|---|---|---|---|
| grey | yellow | red | green | orange | purple | white | blue |

- UFR, DFR, DFL, UFL from the black puzzle; DFR, DFL, DBR, DBL from the white one. The two agree.
- UBL white and UBR blue are read from the other shop photo (purple next to white on the black puzzle mid-turn; blue
  next to orange on the stickerless one). Less certain than the other six.
- The 2021 video shows the same eight colours in another arrangement (green, orange, purple, red round one corner),
  so stickering differs between batches. The app follows the shop photos.

## Moves and notation

`U D F B R L` turn that corner's layer 90° clockwise; `2U` … `2L` the layer behind it; `'` anticlockwise, `U2` 180°.
A wide turn `Uw` is `U 2U`. In the app a click turns the corner or the inner layer (switch with J).

The usual 4×4×4 edge swap `2R2 U2 2R2 U2 2U2 2R2 2U2` moves 4 wings to other colours, and also shows 8 centres that
a cube would hide.

## Scramble

45 random turns from the 12 layers, never the same axis twice running. Measured over 300 scrambles per length
(`tools/octahedra/lanlan4.mix.gen.ts`), by kind of piece and of neighbouring pair:

| turns | sticker on its own colour's face: centres, wings, triangles | neighbours still together: CC, CW, WW, WT | same colour side by side: CC, CW, WW, WT |
|---|---|---|---|
| 10 | .166 .165 .160 | .174 .173 .191 .189 | .073 .243 .049 .219 |
| 20 | .123 .128 .130 | .061 .061 .078 .074 | .080 .144 .075 .144 |
| 30 | .119 .127 .117 | .042 .044 .050 .045 | .090 .129 .076 .124 |
| 40 | .134 .125 .119 | .043 .043 .048 .040 | .092 .129 .077 .125 |
| 60 | .125 .126 .125 | .048 .044 .049 .045 | .087 .123 .078 .128 |
| 300 | .133 .123 .122 | .044 .041 .042 .042 | .089 .125 .081 .126 |

C centre, W wing, T triangle. By chance a sticker is on its own face 1 time in 8 (.125), and two places show one
colour .087 (same kind) or .125 (different kinds). The numbers stop changing by 30 turns.

## Layover

The app's meshes over the two puzzles of the shop photo, only the camera fitted (`tools/octahedra/layover.py`).
Dice of the sticker pixels; "square" counts faces seen at under 60°. The control has every cut 10% further out.

| photo | all | square | centres | wings | triangles | control all / square |
|---|---|---|---|---|---|---|
| black | 0.872 | 0.881 | 0.869 | 0.899 | 0.684 | 0.791 / 0.793 |
| white | 0.871 | 0.880 | 0.866 | 0.894 | 0.871 | 0.790 / 0.792 |

The two puzzles are separate objects but stand in one photograph. As a check on another photograph, the model's cut
lines were laid on the grooves of the stickerless puzzle (`tools/octahedra/lanlan4_grooves.py`, camera fitted):

| cut distance | median distance to a groove (photo px, enlarged 2×) | share of line within 3 px |
|---|---|---|
| 0.285 (app) | 0.1 | 0.62 |
| 0.314 | 6.5 | 0.44 |
| 0.257 | 9.2 | 0.43 |
| 0.382 (triangle upside down) | 8.5 | 0.38 |

The share stays well under 1 because the grooves on the yellow face are too faint to detect.

Overlays: `fit-out/lanlan4/layover/`, `fit-out/lanlan4/grooves/`.

## Rebuilding the numbers

```
export OCTA_OUT=fit-out/lanlan4 OCTA_JOBS=3 PYTHONUTF8=1
python tools/octahedra/fitall.py e lanlan4-black:a
python tools/octahedra/refit.py lanlan4-black lanlan4-white
python tools/octahedra/lanlan4_fit.py
npx vitest run -c tools/octahedra/vitest.config.ts export -t lanlan-4x4-octahedron
python tools/octahedra/layover.py lanlan4-black lanlan4-white
python tools/octahedra/lanlan4_grooves.py
```

## Guesses and limits

- UBL white / UBR blue (above).
- Plastic rounding, gap and sticker colours are the shared octahedron values, not measured.
- No straight face-on photo exists; all scores are through a fitted camera.
- The real mechanism is stiff and locks; the app models none of that, and draws a dark ball inside so that the middle
  cuts are not seen through.
