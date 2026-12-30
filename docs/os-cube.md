# OS Cube: research notes

Ilya Osipov's 2×2×2 with magnets (HKNowStore CB5338, "black body, 6-color stickers"). `?puzzle=os-cube`, code in `src/oscube`.
Nothing in the app has its pieces: a 2×2×2 whose 24 tiles also stand in one of two places.

## Which puzzle

- Prototypes 2018 to 2020, one of the ten vote winners of the 2021 Nob Yoshigahara Puzzle Design Competition, mass-produced by QiYi in
  2022 ([the inventor's page](https://ilyaos.com/oscube.html)). Calvin's Puzzle makes the one with stickers.
- Two editions with the same mechanism: QiYi's (coloured tiles, no stickers) and Calvin's (black, a sticker on each tile). The app has
  Calvin's with six colours, as in photos 7 to 11 of the [Twisty Puzzles museum](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=7945).
- Size 65 mm ([Puzzle Master](https://www.puzzlemaster.ca/browse/cubepuzzle/17614-os-cube-by-ilya-osipov-black-body-white-stickers/quicklook)); the museum says 66 mm.
- hknowstore.com was not opened. Its text comes from the list in `hknowstore-missing-puzzles.md`.

## The rule

- 8 corners, 24 tiles. Behind each tile a rod runs through its corner to the cut, with a magnet at the end. Across the cut it meets the rod
  of the tile on the **opposite face**: 12 pairs. Unlike poles pull both tiles in; like poles push both out.
  Sources: patent [US 12,109,502 B2](https://patents.google.com/patent/US12109502B2/en) (figures 3 to 5, 7, 8 and 23: the magnets
  "interact with each other by pairs in any static position"), and two video tutorials that say it in words and show it,
  [twistypuzzling](https://www.youtube.com/watch?v=NOpUNsUIdNQ) (1:12 to 3:08) and
  [Jabberwock](https://www.youtube.com/watch?v=fACxO89OuT0) (0:15 to 1:28).
- Four corners show two norths and a south, four the opposite (7:08 and 1:45 in the videos).
- So a turn only changes tiles on the turning face and on the face opposite, and opposite tiles always move together.
- Solved: every tile in. The museum and the inventor also give every tile out, "two solutions".

## Both solutions can be reached

`tools/oscube/states.py` goes through every arrangement of the magnets:

| | |
|---|---|
| arrangements | 153,090 (6,379 if the cube may be held any way; Jabberwock says "around 6,000") |
| every tile in | 246 |
| every tile out | 108 |
| most turns to the nearest solution, all in | 6 |
| most turns to the nearest solution, all out | 6 |
| from the start to every tile out | 3 turns, for example `R U2 F2` |

The colours are a second thing to solve: the tiles can lie flat with the colours mixed. The status line says both.

## Scramble

20 random turns, never two in a row about the same axis, all listed and played from solved. A turn is never blocked, so nothing has to be searched
for. `tests/oscube/scramble.test.ts` measures it over 1500 scrambles of that length against 60 turns: as many tiles are out on average (within
0.4 of a tile), each of the 24 tiles is out in 42% to 58% of them, and more than 6.55 of 7 corners are out of place against the eighth. A scramble with fewer than
6 tiles out or fewer than 6 in is drawn again, so neither solution shows. Undoing all moves gives the solved cube.

## Which corner has which poles

The corner twists of the magnets have a sum that turns never change, so there are three kinds of OS Cube
(`tools/oscube/classes.py`); each has both solutions.

- **QiYi** (labelled with blue tack at 22:44 to 23:35 of the twistypuzzling video): one kind. A test checks that layout against the rule.
- **Calvin's six colours**: museum photo 10 shows a scrambled cube, two turns from solved by its colours (`R' F'`). Of all layouts that lie flat when the
  colours are solved, two put the 12 tiles of the photo in or out as they are there (four, if each with north and south swapped counts,
  which nobody can see). Both are of another kind than QiYi's (`tools/oscube/museum10.py`). **Guess: the app uses the first of the two.**

## Shape

Measured in half edges (1 = 32.5 mm). `tools/oscube/fit.py` finds the camera from the outline of the cube and the symmetry of the four
tiles, then the tiles.

| | value | from |
|---|---|---|
| tile to the edge of the cube | 0.142 | three QiYi photos: 0.143, 0.142, 0.143 |
| tile to the cut | 0.074 | 0.075, 0.074, 0.074 |
| tile corner radius, outer three | 0.035 | 0.018 to 0.026, a little larger so that it reads at this size |
| tile corner radius, inner one | 0.133 | 0.131 to 0.134 |
| rounding of the cube's edges | 0.085 | 0.055 to 0.09 |
| how far a tile stands out | 0.11 (3.6 mm) | `pop.py`: 0.094 QiYi, 0.124 Calvin's |
| sticker inside its tile | 0.012 all round | set, so the black border is even |

The four corners of a face leave a star-shaped opening in the middle, as in the photos.

## Photo layover

`tools/oscube/layover.py` lays the app's own meshes over the photos (sheets in `fit-out/oscube/`). The camera comes from the outline of
the cube and the symmetry of each face, so the size and place of the tiles are tested. On QiYi's cube the whole tile is coloured, on Calvin's
the sticker. The last three columns are the Dice of models made wrong on purpose.

| photo | edition | used for the shape | front | right | up | Dice | IoU | tiles 5% too small | tiles moved by 0.04 | square corners |
|---|---|---|---|---|---|---|---|---|---|---|
| Cuboss 1 | QiYi | yes | 0.978 | 0.981 | 0.976 | **0.978** | 0.957 | 0.937 | 0.902 | 0.976 |
| Cuboss orange | QiYi | no | 0.975 | 0.977 | 0.973 | **0.975** | 0.951 | 0.936 | 0.904 | 0.973 |
| Cuboss blue | QiYi | no | 0.978 | 0.978 | 0.975 | **0.977** | 0.955 | 0.937 | 0.904 | 0.975 |
| museum 9 | Calvin's | yes | 0.963 | 0.971 | 0.968 | **0.968** | 0.937 | 0.932 | 0.915 | 0.967 |
| museum 7 | Calvin's, white stickers | no | 0.975 | 0.965 | 0.981 | **0.974** | 0.949 | 0.937 | 0.910 | 0.973 |

Dice hardly sees the corner radii; those come from the fit of the outlines. The render has four tiles on every face, like the photos.

Museum photo 10, scrambled, is drawn through its own camera after `R' F'`: Dice 0.964, IoU 0.931, with every one of the 12 tiles in or out as
in the photo. Its camera and the 0.124 for the height come from this photo, so it tests the rule and not the height.

## Guesses and limits

- Which of the two magnet layouts Calvin's cube has (above).
- The colours of the three hidden faces: down red, back green, left white (up orange, front blue, right yellow are in museum photo 9).
- The dark ball seen through the openings, and everything else inside.
- The tiles move once the layer is nearly home. On the real cube they rattle on the way as magnets pass each other.
- Tile depth is set by the space: deeper pockets of neighbouring faces would run into each other.
