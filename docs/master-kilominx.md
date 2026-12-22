# Master Kilominx

The 4×4 of the Kilominx: a dodecahedron with 12 faces, each turning its outer layer and its second layer in fifths. The model is the **ShengShou Master Kilominx**, black body, stickered.

## The real puzzle

- **Name and history.** Designed by David Gugl and made by MF8 in 2010, as a Gigaminx with its faces, edges and T-faces cut down until they disappear under the pieces that are left ([Twisty Puzzles museum, item 2325](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=2325)). Meffert's sold the MF8 puzzle from 2012; J. A. Storer's [collection page](https://www.cs.brandeis.edu/~storer/JimPuzzles/ZPAGES/zzzKilominxMaster.html) gives 3.4 inches (86 mm) between opposite faces and says that turns through the centre work as on a Kilominx, with one more layer on every face.
- **Which version this is.** The ShengShou one ([shop page](https://kewbz.co.uk/products/shengshou-master-kilominx-1)). Each face shows 20 stickers and, between them, a black five-armed star with a knob in the middle.
- **Pieces.** 242: 20 corners (three stickers), 60 wings (two), 60 centres (one), which makes 240 stickers, 20 on a face; and the black ones the Gigaminx mechanism keeps, 30 tips (middle edges), 60 arms and 12 caps.
- **Behaviour.** Doctrinaire: it never blocks and never changes shape.
- **Colours.** The standard 12-colour scheme. Round the white face the order matches the photos, handedness included.

### Photos

Kept in the gitignored `dev-assets/master-kilominx/photos/`.

| file | from | shows |
|---|---|---|
| `k00.jpg` | kewbz.co.uk, `SengSoMasterKilominxBlack.jpg` | white face |
| `k01.jpg` | kewbz.co.uk, `SengSoMasterKilominx4x4Black2.jpg` | white face, seen at a tilt |
| `k03.jpg` | kewbz.co.uk, `shengshou-master-kilominx-uk-speed-cube-shop-toy-kewbzuk-2.jpg` | white face |
| `k04.jpg` | [thecubicle.com](https://www.thecubicle.com/products/shengshou-master-kilominx) | lime face, small |

`k02.jpg` (a smaller Kewbz picture) was saved and not used.

## Geometry

Frame and face names are the Megaminx's (U F R BR BL L D DR DBR B DBL DL). Every cut is a surface of revolution about a face axis. Each face has two:

- **Outer cut: a flat plane**, `n·x = 0.775` (inradius 1), 9.7 mm under the face, as on a Gigaminx. It is the face layer.
- **Inner cut: a cone from the centre through the edge middles**, half-angle atan φ = 58.28°. It is the Kilominx's own cut. The face layer lies wholly inside it, and the second layer is what is inside the cone and not beyond the plane.

`tools/masterkilominx/fit.py` rectifies one face of each photo and solves it, the two cuts and the sticker margins together by least squares on the sticker mask. It chooses between the families:

| outer cut | inner cut | free numbers | cost, k00 and k01 (lower is better) | Dice |
|---|---|---|---|---|
| cone | cone through the edge middles | 1 | 1481 | 0.806 / 0.792 |
| cone | cone | 2 | 1330 | 0.825 / 0.811 |
| cone | plane | 2 | 1666 | 0.773 / 0.759 |
| **plane** | **cone through the edge middles** | **1** | **433** | **0.941 / 0.905** |
| plane | cone | 2 | 414 (angle 58.66°) | 0.947 / 0.905 |
| plane | plane | 2 | 598 | 0.915 / 0.882 |

A flat outer cut is far ahead: a cone there bends the grooves towards the corners, which the photos do not. For the inner cut a free angle gains little (414 against 433) and lands 0.4° from atan φ in this fit, so the fixed angle is used.

`tools/masterkilominx/persp.py` then fits the sizes through a pinhole camera that looks at the whole dodecahedron, so the stickers of the neighbouring faces fix the scale (one flat face cannot tell a small margin from a slightly bigger face). Each photo is first cut to the puzzle's outline, so that white backgrounds and the box behind cannot pass for stickers; the camera starts from that outline and is refined on the stickers from a coarse blur to a fine one. The hand-picked face corners only say which way round the puzzle is.

| photos | plane | inner cone | margin at edges | margin at cuts | corner radius | Dice, all faces in view |
|---|---|---|---|---|---|---|
| k00 | 0.7737 | 58.88° | 1.30 mm | 1.18 mm | 1.82 mm | 0.863 |
| k01 | 0.7779 | 58.86° | 1.19 mm | 1.20 mm | 2.20 mm | 0.862 |
| k03 | 0.7707 | 58.62° | 1.76 mm | 1.41 mm | 1.56 mm | 0.744 |
| k04 | 0.7723 | 58.80° | 1.41 mm | 1.16 mm | 1.85 mm | 0.880 |
| **k00 + k01** | **0.7754** | 58.87° | 1.26 mm | 1.19 mm | 1.94 mm | 0.862 / 0.863 |
| all four | 0.7734 | 58.86° | 1.43 mm | 1.25 mm | 1.75 mm | 0.859 / 0.858 / 0.752 / 0.878 |

The model takes the plane from k00 + k01 (0.775), which leaves k03 and k04 held out. k03 matches least: the shop's cut-out has faded its underside to white.

**The inner cone.** The free angle comes out 0.3° to 0.6° wider than atan φ, about half a millimetre at the face. The model keeps atan φ, the angle at which the two cones at an edge's ends just touch.

**Not fitted** (set by eye from the photos, or chosen): the knob's size, how far the black pieces sit below the faces (2.2 mm), bevels, the rounding of the dodecahedron's edges, gap, core radius. The sticker border (0.75 mm of flat plastic, which makes 1.25 mm from a sticker to the middle of a cut and 1.4 mm to the dodecahedron's edge) and corner radius (1.7 mm) follow the fitted margins.

**The web.** Because the two inner cones at an edge's ends touch along a whole ray, a tip would fall into two halves. In a thin band (0.914 to 0.942 from the centre) every cone is drawn in by 2.2°, which leaves a bridge. The step is the same all round each axis, so it cannot collide. The real piece's insides are not known.

## Solids and meshes

`src/masterkilominx/render/csg.ts` builds one piece of each of the six kinds with `manifold-3d`, rounds its creases with the rolling-ball fillet (`src/render/fillet.ts`) and slices its stickers from the finished body, pulled in by the same border on every side. All 242 pieces are those six shapes rotated into place.

`tests/masterkilominx/` checks the piece and sticker counts, that every region of the surface is exactly one piece, that each shape is one watertight part, that no two pieces share more than 0.01 mm³ at rest or part way through a face or slice turn, the sticker borders, move orders, notation, undo/redo and the scramble.

## Moves

`R` turns the face layer a fifth clockwise seen from outside, `2R` the second layer alone; `R'`, `R2`, up to `R4`; brackets `( )n`, `( )'`, `[X, Y]`. There are no wide turns, whole-puzzle turns or `3R` (the third layer from a face is the second from the opposite face). "Solved" means every face one colour, however the puzzle is held.

In the app: pick Face or Slice (`Q`, `W`), then click a sticker (Shift-click or right-click turns back), or use the buttons or keys `1`–`9`, `0`, `-`, `=`.

## Scramble

Seven lines of ten random face and slice turns, played and listed from solved. Turns about one axis commute, so a run of them uses each layer at most once. Over 500 seeds (`tools/masterkilominx/mixing.gen.ts`):

| turns | stickers off their face | corners moved |
|---|---|---|
| 10 | 57.4% | 73.6% |
| 20 | 77.8% | 91.5% |
| 30 | 83.8% | 96.0% |
| 50 | 86.5% | 97.7% |
| **70** | **86.8%** | **98.3%** |
| 100 | 86.9% | 98.4% |
| 200 | 86.9% | 97.9% |

Wings and centres move at the same rates as corners.

## Photo layover

The app's final meshes are rendered face-on (`render.gen.ts`) and laid over each photo (`layover.py`). Only a homography is fitted here, so the sticker shapes are a check. The "wrong" model has its inner cone 3° narrower and its plane 1.3 mm nearer the face.

| photo | used to choose the cuts | Dice | IoU | lowest sticker: corner / wing / centre | wrong model Dice |
|---|---|---|---|---|---|
| k00 | yes | 0.934 | 0.876 | 0.939 / 0.924 / 0.898 | 0.725 |
| k01 | yes | 0.904 | 0.825 | 0.899 / 0.891 / 0.901 | 0.706 |
| k03 | no | 0.944 | 0.894 | 0.945 / 0.918 / 0.783 | 0.758 |
| k04 | no | 0.928 | 0.866 | 0.849 / 0.889 / 0.860 | 0.714 |

The model has 20 separate stickers on every render; the k04 photo mask has one extra blob. With the plane at 0.772 the scores were up to 0.008 higher, which is within what the photos can tell apart. Sheets are written to `fit-out/master-kilominx/`.

## Known limits

- The photos are of one maker's puzzle, from two shops. MF8's and other makers' Master Kilominxes were not fitted, and no owner has checked the model.
- The size is the MF8 puzzle's; ShengShou's was not measured.
- The layover covers sticker shapes. The black hardware in the star (knob, arms, depths) was compared by eye only.
- The insides seen during a turn are a plausible mechanism, not ShengShou's.

## Commands

```bash
python -I tools/masterkilominx/fit.py                                   # the cut families (slow)
python -I tools/masterkilominx/persp.py                                 # the sizes (slow)
npx vitest run -c tools/masterkilominx/vitest.config.ts render          # then:
python -I tools/masterkilominx/layover.py
npx vitest run -c tools/masterkilominx/vitest.config.ts favicon
npx vitest run -c tools/masterkilominx/vitest.config.ts mixing
```
