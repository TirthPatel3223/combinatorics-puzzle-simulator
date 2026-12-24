# 8×8 Kilominx

The 8-layer Kilominx: a dodecahedron with 12 faces, each turning its outer, second, third and fourth layer in fifths. The model is the first **ShengShou 8×8 Kilominx** (7118A-3), black body, stickered.

## The real puzzle

- **Name and history.** Sold as the 8×8 Kilominx, and as the "Royal Kilominx" ([ZiiCube](https://www.ziicube.com/SS-Royal-Kilominx-8x8-S)); H. J. Reggel's [Minx family page](http://hjreggel.net/fun/fc_minx.html) calls it the Super Elite Kilominx. [The Cubicle](https://www.thecubicle.com/products/shengshou-8x8-kilominx) has listed ShengShou's since September 2018. ShengShou's box says "Petaminx Cube", but the Petaminx has nine layers.
- **Which version this is.** Four are easy to mix up:

| version | look |
|---|---|
| **ShengShou 7118A, black or white with stickers ("V1")** | **a small star round a coloured pentagon cap: modelled here** |
| ShengShou, stickerless ("V2") | the same shapes, moulded in colour, white star; used for the cuts |
| ShengShou V3 (XiaoSheng, 7843A, 47 mm edge) | no star: the quarters meet in the middle of the face |
| YuXin HuangLong | a large black star and a black cap, sculpted outer pieces |

- **Size.** 60 mm along an edge and 1057.5 g, printed on ShengShou's own product picture ([Atout Cubes](https://www.atoutcubes.com/en/dodecahedron/67616-sengso-megaminx-8x8-kilominx-4000000001324.html)). That makes about 134 mm between opposite faces.
- **Pieces.** 740 with stickers that move: 20 corners (three stickers), 180 wings (two), 540 centres (one). 12 caps, one sticker each, which never leave their face. And the black star: 180 arms and 30 tips. 962 in all, as many as a Petaminx, and 972 stickers, 81 on a face.
- **Behaviour.** Doctrinaire: it never blocks and never changes shape.
- **Colours.** The site's standard 12-colour scheme. ShengShou's versions differ from one another here, so no photo was matched.

### Photos

Kept in the gitignored `dev-assets/kilominx-8x8/photos/`.

| file | from | shows |
|---|---|---|
| `ss_04.jpg` | ZiiCube, `SS-Royal-Kilominx-8x8-04.jpg` | stickerless, gray face |
| `ac_68.jpg`, `ac_67.jpg`, `ac_65.jpg` | Atout Cubes, pictures 77168, 77167, 77165 | stickerless: red face; pink face with its cap off; the size |
| `dailypuzzlescom_0.jpg` | [Daily Puzzles](https://dailypuzzles.com.au/products/sengso-8x8-kilominx) | black, light blue face, 160 px wide |
| `cubicle_00.jpg` | The Cubicle | black, white face, 170 px wide |

## Geometry

Frame and face names are the Megaminx's (U F R BR BL L D DR DBR B DBL DL). Every cut is a surface of revolution about a face axis. Each face has four, as the [Master Kilominx](master-kilominx.md) has two:

- **Three flat cuts**, `n·x = 0.853, 0.750, 0.648` (inradius 1): 9.8, 16.7 and 23.5 mm under the face.
- **A cone from the centre through the edge middles**, half-angle atan φ = 58.28°, the Kilominx's own cut. The fourth layer is what is inside it and short of the last flat cut.

`tools/kilominx8/fit.py` solves a face's homography, the four cuts and the groove width together by least squares. The stickerless puzzle is the better one to measure: its colours run to the edge of the face and its grooves are thin. Fitted to `ss_04` and `ac_68` together:

| flat or cone, outer three | inner cut | cost (lower is better) | Dice |
|---|---|---|---|
| **flat** | **cone through the edge middles** | **276.6** | **0.940 / 0.977** |
| flat | free cone | 276.4 (58.26°) | 0.940 / 0.977 |
| flat | flat | 371.5 | 0.928 / 0.973 |
| cone | cone through the edge middles | 455.6 | 0.916 / 0.976 |
| cone | free cone | 469.1 (58.14°) | 0.917 / 0.973 |

A free cone lands 0.02° from atan φ. The flat cuts:

| photos | outer | second | third |
|---|---|---|---|
| both | 0.8514 | 0.7490 | 0.6471 |
| `ss_04` alone | 0.8535 | 0.7509 | 0.6488 |
| `ac_68` alone (hardly visible grooves) | 0.8517 | 0.7452 | 0.6388 |
| **model** | **0.853** | **0.750** | **0.648** |

**The neck.** At exactly atan φ the cones at the two ends of an edge touch along a ray, and the black tip between them would fall into two halves. The model draws every cone in by 0.4° (half a millimetre at the face), which leaves the tip a neck under a millimetre wide.

**Stickers.** With the cuts held, the black photo gives 0.9 mm from a cut to a sticker, a corner radius of 1.3 mm and 1.7 mm on the cap; the model has these. Towards the dodecahedron's edges it gives 2.6 mm; the model has 1.8 mm there (1.2 mm rounded, then the same flat border as on every side). The innermost column narrows to nothing at an edge, so its wings take a tighter corner (0.35 mm).

**Not fitted** (set by eye, or chosen): how far the star sits below the faces (1 mm), bevels, gap, core radius.

## Solids and meshes

`src/kilominx8/render/csg.ts` builds one piece of each of the 18 kinds with `manifold-3d` (about half a second in all), rounds its creases and slices its stickers from the finished body. All 962 pieces are those shapes rotated into place, drawn as instances: 38 draw calls and under a million triangles.

`tests/kilominx8/` checks the piece and sticker counts, that every point of the surface lies in exactly one piece, that each shape is one watertight part, that no two pieces share more than 0.01 mm³ at rest or part way through a turn of each layer, the sticker borders and colours, move orders, notation, undo and redo, and the scramble.

## Moves

`R` turns the outer layer a fifth clockwise seen from outside; `2R`, `3R` and `4R` the second, third and fourth layer alone; `R'`, `R2`, up to `R4`; brackets `( )n`, `( )'`, `[X, Y]`. There are no wide turns or whole-puzzle turns. The band between the fourth layers of two opposite faces can be turned on the real puzzle; it is the same as turning all eight layers the other way, so it has no move of its own.

In the app: pick a layer (`Q`, `W`, `E`, `R`), then click a sticker (Shift-click or right-click turns back), or use the buttons or keys `1`–`9`, `0`, `-`, `=`.

## Scramble

24 lines of ten random face and slice turns, played and listed from solved. Turns about one axis commute, so a run of them uses each layer at most once. Over 40 seeds (`tools/kilominx8/mixing.gen.ts`); a random position has 90.5% of all stickers off their face, 91.7% without the caps:

| turns | all stickers | corners | wings | centres |
|---|---|---|---|---|
| 80 | 87.3% | 88% | 88–89% | 88–90% |
| 160 | 89.5% | 92% | 91–92% | 91–92% |
| **240** | **89.3%** | **92%** | **92%** | **91–92%** |
| 480 | 89.3% | 91% | 91–92% | 91–92% |
| 1000 | 89.5% | 91% | 91–92% | 91–93% |

## Photo layover

The app's final meshes are rendered face-on (`render.gen.ts`) and laid over each photo (`layover.py`). Only a homography is fitted here. On the black puzzle the stickers are compared, on the stickerless one the coloured plastic. The wrong models have the flat cuts 1.3 mm nearer the face, or the cone 1.5° narrower.

| photo | used for | Dice | IoU | corner / wing / x-centre / oblique / cap | flat cuts off | cone off |
|---|---|---|---|---|---|---|
| `ss_04`, stickerless | cuts | 0.922 | 0.855 | 0.975 / 0.933 / 0.932 / 0.918 / 0.881 | 0.894 | 0.857 |
| `ac_68`, stickerless | cuts | 0.944 | 0.894 | 0.970 / 0.955 / 0.945 / 0.947 / 0.821 | 0.944 | 0.876 |
| `dp_0`, black | sticker margins | 0.878 | 0.783 | 0.890 / 0.904 / 0.930 / 0.927 / 0.881 | 0.814 | 0.774 |
| `ac_67`, stickerless | nothing | 0.924 | 0.858 | 0.937 / 0.930 / 0.921 / 0.920 / – | 0.921 | 0.878 |
| `cb_00`, black | nothing | 0.883 | 0.791 | 0.882 / 0.908 / 0.933 / 0.930 / 0.895 | 0.816 | 0.780 |

`dp_0` is `dailypuzzlescom_0.jpg`, `cb_00` is `cubicle_00.jpg`. The two `ac` photos barely show grooves between the pieces, so they cannot test the flat cuts; the other three can. The model and the `dp_0` photo both have 81 separate stickers. Sheets are written to `fit-out/kilominx-8x8/`.

## Known limits

- The photos of the black version are small (a face about 165 px wide). Its cuts are taken to be the stickerless one's; the layover supports that.
- The real black puzzle has wider plastic along the dodecahedron's edges than the model.
- No owner has checked the model, and the insides seen during a turn are a plausible mechanism, not ShengShou's.
- Speed on phones was not measured.

## Commands

```bash
python -I tools/kilominx8/fit.py                                    # the cuts and margins, half a minute
npx vitest run -c tools/kilominx8/vitest.config.ts render           # then:
python -I tools/kilominx8/layover.py                                # a minute
npx vitest run -c tools/kilominx8/vitest.config.ts favicon
npx vitest run -c tools/kilominx8/vitest.config.ts mixing
npx vitest run -c tools/kilominx8/vitest.config.ts shapes           # build time, triangles and volume of every shape
```

The solver rungs of this puzzle come from the pipeline's minx series; see [solver-rungs.md](solver-rungs.md). `tools/rungs/kilominx8-frames.gen.ts` gives the exporter the app's sticker places and turns.
