# Kilominx

The corners-only Megaminx: a dodecahedron with 12 faces that turn in fifths and 20 corner pieces to solve. The model is the **ShengShou Kilominx** ("2×2 Megaminx"), black body, stickered.

## The real puzzle

- **Name and history.** David Litwin's Kilominx (2008) followed Thomas de Bruin's "Impossible Dodecahedron"; Meffert's mass produced it from late 2009 as the Flowerminx. [Twisty Puzzles museum, item 1600](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=1600).
- **Which version this is.** Litwin's / Meffert's puzzle has arrow-shaped cut-outs that let it turn. The speed versions (ShengShou, QiYi, MoYu MeiLong, DianSheng, CubeStyle) instead show a black five-armed star on each face with a cap in the middle. The star's width differs between makers. This model is the ShengShou one.
- **Mechanism.** It is a Megaminx whose edges and centres carry no stickers: 20 corners, 30 edges (the arms of the star) and 12 centres (the caps). Seen in the photos of the ShengShou (stickers with curved inner edges, a cap, dark pieces in the arms) and in a shop's photos of an opened DianSheng.
- **Behaviour.** Doctrinaire: it never blocks and never changes shape.
- **Why the cuts are curved.** A corner has to reach the middle of each edge of its face and still turn. A flat cut, as on the Megaminx, cannot do both; a cone about the turning axis can.
- **Size.** About 32 mm per edge, from a retailer listing found by web search; not measured.
- **Colours.** The standard 12-colour scheme. Its order round the white face and round the orange face matches the photos, handedness included.

### Photos

ShengShou product photos from [kewbz.co.uk](https://kewbz.co.uk/) (product `shengshou-2x2-megaminx`), kept in the gitignored `dev-assets/kilominx/photos/`:

| file | shop file | face used |
|---|---|---|
| `k02.jpg` | `SengSoKilominxBlackcopy.jpg` | white, with the layer part way through a turn |
| `k01.jpg` | `SengSoKibiminxBlackcopy.jpg` | white, seen at a tilt |
| `k10.jpg` | `shengshou-kilominx-uk-speed-cube-shop-toy-kewbzuk-8.jpg` | orange |
| `k09.jpg` | `…-kewbzuk-7.jpg` | a scrambled face |

`k00`, `k04` and `k08` were also saved and not used.

## Geometry

Frame and face names are the Megaminx's (U F R BR BL L D DR DBR B DBL DL). Every cut is a surface of revolution about a face axis; a face's **layer** is what lies inside its surface.

`tools/kilominx/fit.py` rectifies each photo's face with a homography and solves it, the cut and the sticker margins together by least squares on the sticker mask. Cost on the two fit photos (lower is better):

| cut | free numbers | cost |
|---|---|---|
| flat plane (as a Megaminx) | 1 | 426 |
| cone from the centre | 1 | 189 |
| cone with a slid apex | 2 | 188 |
| sphere on the axis | 2 | 187 |
| **cone through the edge middles** | **0** | **189** |
| sphere through the edge middles | 1 | 187 |

The cone through the edge middles is used: it fits as well as anything with free numbers, and it is where the two cuts at the ends of an edge just touch. Its half-angle is atan φ = 58.28° (`CUT_ANGLE`). On the face it is a hyperbola that runs from one edge middle, passes 0.09 of the inradius from the face's middle, and ends at the next edge middle.

The fitted margins agree between photos: 0.029–0.038 of the inradius along the cuts (1.2 mm), and 0.06–0.10 along the dodecahedron's edges (2.8 mm). The edge margin varies most because it depends on how the face's corners were picked.

**Not fitted** (set by eye from the rectified photos, or chosen): the cap's size (inradius 0.083, inside the 0.09 the cuts leave), the nubs on the arms, how far the edge and centre pieces sit below the faces (2.2 mm), bevels, the rounding of the dodecahedron's edges, gap, core radius.

**The web.** Because the two cones at an edge's ends touch along a whole ray, an edge piece would fall into two halves. Between radius 0.76 and 0.88 every cone is drawn in by 2.2°, which leaves a bridge. The step is the same all round each axis, so it cannot collide. The real piece's insides are not known.

## Solids and meshes

`src/kilominx/render/csg.ts` builds one corner, one edge and one centre with `manifold-3d`: each layer is revolved from its profile, creases are rounded by the rolling-ball fillet (`src/render/fillet.ts`), and a corner's stickers are sliced from the finished body and pulled in by the same 0.7 mm flat border on every side. All 62 pieces are those three shapes rotated into place. Building takes about 1.2 s in Node.

`tests/kilominx/mesh.test.ts` checks that each shape is one watertight part, that no two pieces share more than 0.01 mm³ at rest or part way through a turn, and the sticker borders.

## Moves

Twelve face turns, as on the app's Megaminx: `R`, `R'`, `R2`, up to `R4`; brackets `( )n`, `( )'`, `[X, Y]`. No slices, wide turns or whole-puzzle turns. "Solved" means every face one colour, however the puzzle is held.

## Scramble

Five lines of ten random face turns, played and listed from solved. A face never follows itself, and `A B A` is skipped when A and B do not touch, since they commute. Over 500 seeds (`tools/kilominx/mixing.gen.ts`):

| turns | stickers off their face | corners off their slot |
|---|---|---|
| 10 | 75.9% | 90.1% |
| 20 | 80.0% | 94.2% |
| 40 | 80.4% | 95.0% |
| **50** | **80.5%** | **94.9%** |
| 100 | 80.5% | 95.3% |
| 200 | 80.3% | 94.5% |

## Photo layover

The app's final meshes are rendered face-on (`render.gen.ts`) and laid over each photo (`layover.py`). Only a homography is fitted here, so the sticker shapes are a check. The "wrong" model has its cuts 3° narrower.

| photo | used to fit | Dice | IoU | lowest sticker | wrong model Dice |
|---|---|---|---|---|---|
| k02 | yes | 0.969 | 0.940 | 0.973 | 0.824 |
| k01 | yes | 0.969 | 0.940 | 0.963 | 0.824 |
| k10 | no | 0.982 | 0.964 | 0.973 | 0.878 |
| k09 | no | 0.958 | 0.920 | 0.967 | 0.870 |

The model has 5 separate stickers on every render. The photo masks have a few extra specks (watermark, glare). Sheets are written to `fit-out/kilominx/`.

## Known limits

- All four photos come from one shop's set of one puzzle. No other maker's Kilominx was fitted, and no owner has checked the model.
- The layover covers sticker shapes. The dark hardware in the star (cap, nubs, depths) was compared by eye only.
- The insides seen during a turn are a plausible mechanism, not ShengShou's.

## Commands

```bash
python -I tools/kilominx/fit.py                                   # the cut families (slow)
npx vitest run -c tools/kilominx/vitest.config.ts render          # then:
python -I tools/kilominx/layover.py
npx vitest run -c tools/kilominx/vitest.config.ts favicon
npx vitest run -c tools/kilominx/vitest.config.ts mixing
```
