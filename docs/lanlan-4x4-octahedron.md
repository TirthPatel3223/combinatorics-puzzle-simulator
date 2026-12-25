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
| cut distance, sharp model (`refit.py`, `lanlan4_fit.py`) | 0.2848, 0.2860 | 0.2845, 0.2843 | 0.285 |
| cut distance, rounded model (`lanlan4_round.py`) | 0.2856 | held out | |

`CUT` is below 1/3, so the three cuts of a face do not meet in one point: they leave a small triangle the same way up
as the face, and it carries a sticker of its own (seen on every face in the shop photos, the museum photos and the
video). The mirror case, an upside-down triangle (`CUT` = 0.382), scores 0.66 against 0.87 on the black puzzle
(sharp model).

## Rounding and borders

The plastic is strongly rounded along the octahedron's edges and at its six points. `OctaSpec.roundMm`
(`render/rounding.ts`, off unless a puzzle sets it) takes off what a ball of that radius rolled inside cannot reach:
each face keeps a flat triangle that stops radius/√2 from the edges, and every sticker is inset from the drawn flat,
so it is centred on what one sees of the face. One radius serves edges and points.

Radius, both borders, both corner radii, cut distance and camera were fitted together on the black puzzle only
(three starts, which agree):

| | fitted | app |
|---|---|---|
| rounding radius (mm) | 2.27 – 2.36 | 2.35 |
| border, large stickers (mm) | 1.63 – 1.67 | 1.65 |
| border, small triangles (mm) | 0.85 – 0.97 | 0.95 |
| sticker corner radius, large / small (mm) | 1.78 – 1.90 / 1.20 – 1.29 | 1.8 / 1.2 |

With sharp edges the same photo gave a border of 2.15 mm: the border had to stand in for the rounding, and the
stickers stuck out towards the edges and points and fell short towards the grooves.

The small stickers have a narrower border than the large ones. With the large stickers' border they all but vanish.
Each sticker has the same border on all its sides.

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

The app's meshes over photographs, only the camera fitted (`tools/octahedra/layover.py`). Dice of the sticker
pixels; "square" counts faces seen at under 60°. The control has every cut 10% further out. The white puzzle took no
part in fitting the rounding or the borders.

| photo | all | square | centres | wings | triangles | control all / square | sharp model before |
|---|---|---|---|---|---|---|---|
| black (fitted) | 0.900 | 0.914 | 0.931 | 0.906 | 0.684 | 0.802 / 0.806 | 0.872 |
| white (held out) | 0.921 | 0.938 | 0.933 | 0.944 | 0.857 | 0.817 / 0.821 | 0.871 |

The two are separate objects but stand in one photograph. A second photograph (`shop2`) shows the black puzzle
part way through a turn. The caps at the two ends of the axis are rigid and turned against each other; everything
between is on moving layers and is left out. `tools/octahedra/lanlan4_mid.py` compares those eight stickers, fitting
the camera and the one angle between the caps (32°):

| stickers | right model | control |
|---|---|---|
| 4 white + 4 yellow | 0.968 | 0.823 |

That number is not comparable with the two above: it has one more free parameter, only eight stickers, and no
silhouette.

As a further check, the model's cut lines were laid on the grooves of the stickerless puzzle in `shop2`
(`tools/octahedra/lanlan4_grooves.py`, camera fitted):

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
python tools/octahedra/lanlan4_round.py
npx vitest run -c tools/octahedra/vitest.config.ts export -t lanlan-4x4-octahedron
python tools/octahedra/layover.py lanlan4-black lanlan4-white
python tools/octahedra/lanlan4_mid.py
python tools/octahedra/lanlan4_grooves.py
```

## Guesses and limits

- UBL white / UBR blue (above).
- The rounding radius comes from one photograph of one puzzle. Edges and points share it; no close-up of a point
  was used to check them apart.
- Gap, the small bevels at cuts and the sticker colours are the shared octahedron values, not measured.
- The small triangles of the black puzzle still score low (0.68): they are a few pixels wide there.
- No straight face-on photo exists; all scores are through a fitted camera.
- The real mechanism is stiff and locks; the app models none of that, and draws a dark ball inside so that the middle
  cuts are not seen through.
