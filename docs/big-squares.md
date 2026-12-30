# Seven larger and odder Squares from HKNowStore

Relatives of the Square-1 with finer wedges, several slices, five layers, loose discs, or a mechanism turned inside another body. They run on the shape mod engine
([shapemods.md](shapemods.md)); [`src/shapemods/bigSquares.ts`](../src/shapemods/bigSquares.ts) holds the seven, with all their measurements.
The plain Squares are in [squares.md](squares.md).

| Puzzle | `?puzzle=` | Wedges in a layer | Step | Slices | Pieces |
|---|---|---|---|---|---|
| [Ge Square-8, 3 layers](https://www.hknowstore.com/locale/en-US/product/3-Layers-Square-8-Cube-Black-Body-Ge-mod-NS-CB5853) | `ge-square-8-3-layers` | 16 × 6°, 16 × 12°, 4 × 18° | 6° | 2 | 76 |
| [Ge Square-5, 5 layers](https://www.hknowstore.com/locale/en-US/product/5-Layers-Square-5-Cube-Black-Body-Ge-mod-NS-CB5779) | `ge-square-5-5-layers` | 12 × 9°, 8 × 18°, 4 × 27° | 9° | 1 | 98 |
| Ge Square-5 Plus | `ge-square-5-plus` | 8 × 30°, 8 × 15° | 15° | 3 | 38 |
| Ge Ghost Square-5 Plus | `ge-ghost-square-5-plus` | as the Square-5 Plus | 15° | 3 | 38 |
| [Ji SQ1 Time Machine](https://www.hknowstore.com/locale/en-US/product/SQ1-Time-Machine-Cube-Black-Body-Ji-mod-NS-CB5905) | `ji-sq1-time-machine` | 4 × 60°, 4 × 30°, and the same again in a disc | 30° | 1 | 34 |
| AJ Dino Square-1 | `aj-dino-square-1` | 4 × 90° | 90° | 1 | 10 |
| [Ji Ghost Square Golden Egg](https://www.hknowstore.com/locale/en-US/product/Ghost-Square-Golden-Egg-Ji-mod-NS-CB5750) | `ji-ghost-square-golden-egg` | 4 × 60°, 4 × 30° | 30° | 1 | 18 |

## How they turn

- **Several slices.** A middle layer in four or six parts has two or three upright planes to turn about. They are named after how they lie seen from above: `/`, `|`, `\`. Each is free
  where a cut lies along it in both outer layers, whatever the others do. Keys: `S`, `W`, `A`.
- **Five layers.** The two inner layers are `u` and `d` (keys `C`, `V`). The slice needs a cut along it in all four turning layers, and a piece never changes its depth.
- **The Time Machine's discs** are `u` and `d` as well. `U` turns ring and disc together, `u` the disc alone.
- **The two ghosts** start with their halves out of line: `s'` turns one half round the slice's axis, by 79.3° in the cube and by 90° in the egg. Only after that do the layers turn.
- **The Dino Square-1** never blocks and never changes shape. Its mechanism is that of a Square-0, with the cuts on the diagonals.
- **Scrambles** are random slices with free layer turns between them, played from solved. They use every slice, inner layer and disc.

## What the engine gained

`Face.parts` paints one sticker in several colours (Dino, and the Time Machine's bands), `loose` and `sunk` describe a disc that turns by itself and lies lower, `bores` a hole that bends where
the halves do, and `bare` counts faces too small for a sticker. `bare` also corrected two older puzzles, whose pages counted stickers that are not drawn: Lee's Mirror Square-2 has 58, not
62, and the Golden Dodecahedron 43, not 51.

## Measurements

Lengths are in units of half the cube's width; h is half the height of the middle layer. Angles are from the middle of a side. HKNowStore's own pages were not opened, because its robots.txt shuts out
Claude. The pictures come from Gecube's shop ([SQ-8](https://cubein.cn/products/gecube-sq-8-2-0-1-0-petg-3d-printed), [SQ-5](https://cubein.cn/products/gecube-sq-5-v1-v2-v3-mirror-petg-3d-printed),
[5 layers](https://cubein.cn/products/gecube-5-layer-sq-5), [ghost](https://cubein.cn/products/ghost-sq-5-v2-cube)), from SpeedCubeShop (the egg), and from two videos:
[SQ1 Time Machine](https://www.youtube.com/watch?v=bBlhwct8cc0) and AJ's [Dino SQ 1](https://www.youtube.com/watch?v=rK1lb4A9MQg).

| Puzzle | In the model | From |
|---|---|---|
| Square-8 | cuts 0, 12, 18, 30, 36°; slices at 12° and square to it; h 0.334 | one photo |
| Square-5, 5 layers | cuts 4.5, 13.5, 31.5°; h 0.203, inner layers up to 0.6 | two photos |
| Square-5 Plus | cuts 15, 30°; slices 60° apart; h 0.331 | two photos |
| Ghost | the same pattern, turned in the cube by the vector (0.209, 1.885, 0.916), twist 79.3°, h 0.34 | three photos |
| Time Machine | h 0.17, circle 0.805, coloured band from 0.625 | two video stills |
| Dino | cuts on the diagonals, h 0.262 | video stills |
| Golden Egg | radius 1, half lengths 1.078 and 1.484, middle at (0.355, 0.056, 0.270), h 0.132, twist 90° | points marked on one photo |

## Layover

The **final meshes** of the app over the pictures (`bigsq_layover.py`), as Dice. "Wrong" is the same model with its upright cuts turned by 4° and its level cuts and circles 0.05 off; it is given
its own best camera, so a gap between the two columns means that the picture can tell them apart.

| Puzzle | Picture | Stickers | Wrong | Lines between | Wrong |
|---|---|---|---|---|---|
| Square-8 | white and red | 0.884 | 0.779 | 0.708 | 0.444 |
| Square-8 | yellow, not used in the fit | 0.857 | 0.815 | 0.785 | 0.720 |
| Square-5, 5 layers | white up | 0.882 | 0.821 | 0.715 | 0.579 |
| Square-5, 5 layers | yellow up | 0.874 | 0.812 | 0.712 | 0.572 |
| Square-5 Plus | red | 0.934 | 0.865 | 0.789 | 0.583 |
| Square-5 Plus | green | 0.920 | 0.875 | 0.749 | 0.600 |
| Ghost | first | 0.947 | 0.882 | 0.827 | 0.605 |
| Ghost | second | 0.938 | 0.857 | 0.817 | 0.580 |
| Ghost | third | 0.952 | 0.878 | 0.844 | 0.605 |
| Time Machine | still at 1682 s | 0.891 | 0.833 | 0.733 | 0.606 |
| Time Machine | still at 82 s | 0.880 | 0.831 | 0.779 | 0.708 |
| Dino | from the front | 0.924 | 0.914 | | |
| Dino | from above | 0.932 | 0.930 | | |
| Golden Egg | shop | 0.990 (outline) | 0.963 | 0.961 (grooves) | 0.786 |

- **The Dino's numbers do not prove its cuts.** The wrong model scores almost the same, because the stills are small and blurred. That the cuts lie on the diagonals was read off the pictures by eye.
  The mean Dice of its colours is 0.797 from the front, under the goal of 0.85, and 0.926 from above.
- **The egg's cut at 120°** was kept out of the fit on one half. The four points marked on it lie within 0.021 of the model's cut.
- **The lines score lower than the stickers** because they are thin: a border one or two pixels off already costs a lot. Compare them with the wrong model.

## What is a guess

- **Square-5 Plus:** no picture carries this name. It is taken to be Gecube's SQ-5 V3, the only one whose middle layer has six parts. Its ghost is sold there as "Ghost SQ-5 V2".
- **Square-8:** Gecube sells two versions. This is the second, with a middle layer in four parts; HKNowStore's text does not say which one it has.
- **Golden Egg:** one photo shows it solved, so its back is not checked. The wedges there are those of a Square-1.
- **Time Machine:** how deep the discs lie (0.05).
- **Dino:** the height of its middle layer is read off blurred stills.
- **All:** everything inside.

## Not done

There is no solver ladder for these puzzles, so the "Solver rungs" link is hidden on their pages.

## Tools

```
python tools/shapemods/bigsq.py                                                          # fits; numbers in fit-out/bigsq
python tools/shapemods/ghost5.py
python tools/shapemods/machine.py
python tools/shapemods/egg.py                                                            # a few minutes
npx vitest run --config tools/shapemods/vitest.config.ts tools/shapemods/bigsq.gen.ts   # final meshes
python tools/shapemods/bigsq_layover.py [shot...]                                        # Dice and pictures
```

The photos are not in the repository (`dev-assets/` is ignored).
