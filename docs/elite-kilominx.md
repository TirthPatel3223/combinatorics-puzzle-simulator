# Elite Kilominx

The 6×6 of the Kilominx: a dodecahedron with 12 faces, each turning its outer, second and third layer in fifths. The model is the **ShengShou Elite Kilominx**, black body, stickered.

## The real puzzle

- **Name and history.** Grégoire Pfennig ("RubixFreakGreg") introduced the Elite Kilominx on the [Twisty Puzzles forum](https://twistypuzzles.com/forum/viewtopic.php?p=267808) as his first printed puzzle, with the Kilominx's kind of deep cut. ShengShou's mass-produced one is [museum item 6170](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=6170): 2017, mechanism "Teraminx", the same pieces as the original and solved the same way, but shaped "as if they were taken from a regular Teraminx". YuXin and DianSheng make others, with sculpted pieces; they are not this model.
- **Pieces.** 380 with stickers: 20 corners (three), 60 wings and 60 midwings (two), and 60 each of four kinds of centre (one): xouter, xinner and two obliques that are mirror images. That is 540 stickers, 45 on a face, nine at each of its corners. The Teraminx's other 162 pieces make the black star: 12 caps, 120 arms, and 30 middle edges.
- **Behaviour.** Doctrinaire: it never blocks and never changes shape.
- **Colours.** The standard 12-colour scheme. Round the white face the order matches the photos, handedness included.
- **Size: a guess.** No shop page or museum entry gives a usable measurement (one weighs it at 505 g, the museum at 610 g). The model takes 100 mm between opposite faces. Every length in mm below depends on that; the shapes do not.

### Photos

Kept in the gitignored `dev-assets/elite-kilominx/photos/`.

| file | from | shows |
|---|---|---|
| `k00.jpg`, `k01.jpg` | [kewbz.co.uk](https://kewbz.co.uk/products/shengshou-elite-kilominx), `SengSoEliteKilominxBlack*.jpg` | white face |
| `k02.jpg` | same, `SengSoEliteKilominxBlackcopy.jpg` | white face, nearly straight on, part way through a turn |
| `p02.jpg`, `p03.jpg` | same page, older set (`...kewbzuk-2.jpg`, `-3.jpg`), watermarked | lime and white faces |
| `c00.jpg` | [thecubicle.com](https://www.thecubicle.com/products/shengshou-elite-kilominx) | light blue face, small |

## Geometry

Frame and face names are the Megaminx's (U F R BR BL L D DR DBR B DBL DL). Every cut is a surface of revolution about a face axis. Each face has three:

- **Two flat planes**, `n·x = 0.836` and `n·x = 0.687` (inradius 1), as on a Teraminx.
- **A cone from the centre through the edge middles**, half-angle atan φ = 58.28°, the Kilominx's own cut. Both planes' layers lie wholly inside it.

`tools/elitekilominx/fit.py` rectifies one face of each photo and solves it, the cuts and the sticker margins together. All twelve combinations, on k00 and k01:

| outer | second | inner | cost (lower is better) | Dice |
|---|---|---|---|---|
| **plane** | **plane** | **cone through the edge middles** | **489** | **0.926 / 0.872** |
| plane | plane | cone, free (58.56°) | 472 | 0.928 / 0.873 |
| plane | plane | plane | 660 | 0.890 / 0.847 |
| cone | plane | best of three | 990 | 0.836 / 0.793 |
| plane | cone | best of three | 1513 | 0.757 / 0.737 |
| cone | cone | best of three | 1801 | 0.716 / 0.697 |

One flattened face cannot tell a small margin at the edges from a slightly bigger face, so the sizes come from `tools/elitekilominx/persp.py`, which looks at the whole puzzle through a pinhole camera (the Master Kilominx's code):

| photos | planes | inner cone | margin at edges | margin at cuts | Dice, all faces in view |
|---|---|---|---|---|---|
| k00 | 0.837, 0.687 | 58.50° | 1.13 mm | 1.08 mm | 0.784 |
| k01 | 0.835, 0.685 | 58.64° | 1.32 mm | 1.06 mm | 0.826 |
| p03 | 0.839, 0.689 | 58.62° | 1.13 mm | 1.10 mm | 0.791 |
| p02 | 0.842, 0.691 | 58.34° | 0.97 mm | 0.97 mm | 0.771 |
| **k00 + k01** | **0.836, 0.687** | 58.60° | 1.24 mm | 1.08 mm | 0.785 / 0.825 |
| all four | 0.837, 0.689 | 58.53° | 1.17 mm | 1.06 mm | 0.784 / 0.822 / 0.791 / 0.764 |

These cameras fit less closely than the Master Kilominx's (0.86), mostly on the slanted side faces, but the four agree on the planes to 0.007, and `fit.py` with a free cone gives 0.835 and 0.686 on its own.

**The inner cone** comes out about 0.3° wider than atan φ, as on the Master Kilominx. The model keeps atan φ, the angle at which the two cones at an edge's ends just touch.

**The middle edges are not drawn.** Between those two cones they would be slivers, at the level of the star thinner than the 0.4 mm gap between pieces (a test measures it). On the photos too only a seam shows at the middle of an edge. That leaves 512 pieces in the model.

**Not fitted** (set by eye, or chosen): the knob, how far the black pieces sit below the faces (3 mm), bevels, edge rounding, gap, core radius. The border (0.6 mm of flat plastic, which makes 1.1 mm from a sticker to the middle of a cut and 1.2 mm to the dodecahedron's edge) follows the fitted margins. Stickers have a 1.5 mm corner radius, the narrow midwings 1 mm.

## Solids and meshes

`src/elitekilominx/render/csg.ts` builds one piece of each of the ten kinds with `manifold-3d`, rounds its creases (`src/render/fillet.ts`) and slices its stickers from the finished body, pulled in by the same border on every side. All 512 pieces are those ten shapes rotated into place.

`tests/elitekilominx/` checks the piece and sticker counts, that every region of the surface is exactly one piece, that each shape is one watertight part, that no two pieces share more than 0.01 mm³ at rest or part way through a turn of any layer, the sticker borders, move orders, notation, undo/redo and the scramble.

## Moves

`R` turns the face layer a fifth clockwise seen from outside, `2R` and `3R` the second and third layer alone; `R'`, `R2`, up to `R4`; brackets `( )n`, `( )'`, `[X, Y]`. There are no wide turns, whole-puzzle turns or `4R` (the fourth layer from a face is the third from the opposite one). "Solved" means every face one colour, however the puzzle is held.

In the app: pick a layer (`Q`, `W`, `E`), then click a sticker (Shift-click or right-click turns back), or use the buttons or keys `1`–`9`, `0`, `-`, `=`.

## Scramble

Ten lines of ten random face and slice turns, played and listed from solved. Turns about one axis commute, so a run of them uses each layer at most once. Over 200 seeds (`tools/elitekilominx/mixing.gen.ts`):

| turns | stickers off their face | pieces moved, lowest and highest kind |
|---|---|---|
| 20 | 65.6% | 79.7–81.3% |
| 40 | 83.1% | 93.7–94.6% |
| 60 | 87.5% | 97.2–97.9% |
| 80 | 88.2% | 97.7–97.9% |
| **100** | **88.5%** | **98.1–98.4%** |
| 140 | 88.6% | 98.1–98.4% |
| 300 | 88.6% | 98.1–98.4% |

## Photo layover

The app's final meshes are rendered face-on (`render.gen.ts`) and laid over each photo (`layover.py`). Only a homography is fitted here, so the sticker shapes are a check. The "wrong" model has its inner cone 3° narrower and both planes 1.3 mm nearer the face.

| photo | used to choose the cuts | Dice | IoU | wrong model Dice |
|---|---|---|---|---|
| k00 | yes | 0.921 | 0.853 | 0.670 |
| k01 | yes | 0.871 | 0.771 | 0.655 |
| k02 | no | 0.949 | 0.903 | 0.681 |
| p03 | no | 0.887 | 0.798 | 0.700 |
| p02 | no | 0.875 | 0.778 | 0.694 |
| c00 | no | 0.912 | 0.838 | 0.672 |

The render has 45 separate stickers, as have the three photos without a watermark across the face. On k01, p02 and p03, taken from close up, the leftover offsets grow towards the middle of the face; that looks like the camera, since the straighter k02 and c00 do not show it. Sheets are written to `fit-out/elite-kilominx/`.

## Known limits

- The size is a guess, and no owner has checked the model.
- The photos are from two shops; other makers' Elite Kilominxes were not fitted.
- The layover covers sticker shapes. The black star was compared by eye only: the real arms carry small raised blocks beside the knob, which are not modelled.
- The insides seen during a turn are a plausible mechanism, not ShengShou's.

## Commands

```bash
python -I tools/elitekilominx/fit.py                                    # the cut families, about 2 minutes
python -I tools/elitekilominx/persp.py                                  # the sizes, about 2 minutes
npx vitest run -c tools/elitekilominx/vitest.config.ts render           # then:
python -I tools/elitekilominx/layover.py
npx vitest run -c tools/elitekilominx/vitest.config.ts favicon
npx vitest run -c tools/elitekilominx/vitest.config.ts mixing
npx vitest run -c tools/elitekilominx/vitest.config.ts rungs            # then, for the solver rungs:
python -B tools/elitekilominx/rungs.py
```
