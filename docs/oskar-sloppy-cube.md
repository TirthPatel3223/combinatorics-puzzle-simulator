# Oskar's Sloppy 3×3×3

Oskar van Deventer's Sloppy Cube (2020, from an idea of David Tzur; mass-produced by Calvin's Puzzle in 2022, 60 mm; HKNowStore CB5280). It looks like a 3×3×3 whose grooves lean, and no turn ever quite
lines up. It is the cube form of Bram Cohen's Melty D. `?puzzle=oskar-sloppy-3x3x3`, on [`src/assorted`](../src/assorted) (`families/sloppy.ts`), 26 pieces.

**Sources.** The Twisty Puzzles Museum ([7884](https://www.twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=7884)) and forum, Oskar's videos (scZT-Cncj6g, 1ETiwtRcq6c), photos from CubeIn and AtoutCubes. The store itself was
not opened: its robots.txt shuts out Claude.

## Geometry

- **Six half-axes, none in line with another.** Turns by 120° about one diagonal of the cube and half turns across it lay them on each other, six rotations in all. The cube is left- or right-handed; this is the one in the photos.
- **Nine of the twelve neighbouring pairs are 87° apart,** the angle the inventor gives. With that symmetry, this leaves the other three pairs at 99.8° and opposite axes at 170.7°. The axes are (1, 0.0854, 0.0300) and its images.
- **Flat cuts, 1/3 from the centre** (half an edge is 1).

`tools/sloppy/axes.py` fits this to 24 groove crossings on two photos (1600 px): exactly 87° leaves 6.6 px rms, 87.5° 6.1, 86° 16.7, 88° 9.6; six free axes 3.9. The photos alone would allow
87 to 87.5°.

## Moves

A layer has no plain turn, only stops where one neighbour's cut lines up. From solved these are 87.15°, 99.99° and 172.86° either way, and each frees one neighbour besides the opposite layer.
`U+` / `U-` turn clockwise / anticlockwise to the next stop, `U2+` to the second. The panel has no Full/Jumble switch here, as there is no full turn.

## Scramble

Random turns alone would only wander off from the cube, and hardly mix it. So a scramble has two stages, all of it real turns that are listed and played:

1. **Seven algorithms** that lead back to a perfect cube with other pieces in other places, put anywhere on the cube, forwards or backwards. They come from a search in both directions
   (`tools/assorted/search.gen.ts`: two ways to the same shape, one there and one back) that found 841; the shortest has 7 turns. `tools/sloppy/choose.gen.ts` shows that the ones used carry pieces everywhere
   that all 841 together do.
2. **A jumbling walk** of up to 24 turns that breaks the cube up. It ends with the shape gone and at least two layers free.

What the search shows: at a perfect cube every place takes its piece only one way round, so corners never twist and edges never flip there. The six middles and the three edges at the 99.8° angles stayed
together in every sequence found (up to 23 turns); in the second stage they part too.

Over 60 scrambles that makes 70 to 88 turns, 81 on average, of which 63 are the first stage. After it 46% of the pieces are at home; 35% are those nine that cannot leave. Of the neighbours that can part,
7 to 25% are still together, depending on the kind. At the end 18% of all neighbours still fit together as on a solved cube, and two layers are free to turn.

## Look

The store's CB5280 has frosted tiles that nearly touch and a wide black rim. Here all stickers have the same black border, as on the app's other puzzles; the same mould is sold with stickers.
White, green and red as on the photos: white opposite yellow, green opposite blue, red opposite orange.

## Layover

| Photo | Dice | Dice, wrong model |
|---|---|---|
| CubeIn 539 | 0.776 | 0.251 |
| CubeIn 540 | **0.853** | 0.364 |
| Twisty Puzzles Museum | **0.854** | 0.494 |

"Wrong" has its cuts shifted by 0.08. The first photo stays below the goal of 0.85: light glares on its red side, and the real cube's border is wider at the rim than at the grooves. Other borders, edge
radii and cut depths did not do better.

## Limits

- The nine pieces that never part at a perfect cube were not proven inseparable: the search sampled long sequences.
- No solver ladder.
