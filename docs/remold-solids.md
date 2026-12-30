# Skewb and Megaminx cores in other solids

Chunk 23 of the HKNowStore list. The puzzles run on the engine of the [Skewb, minx and Pyraminx mods](remold.md); `src/remold/solids.ts` holds them and, in `SEAT`,
every measured size. The question for each was how the known core sits inside its body, so that was measured before anything was cut.

| Puzzle | `?puzzle=` | Core and body | Turns | Pieces seen |
|---|---|---|---|---|
| Icosahedron Skewb (Manish Rathod, Manqube, 2022) | `manqube-icosahedron-skewb` | Skewb in an icosahedron | halves 120° | 14 |
| Curvy Octahedron Megaminx (Manqube, 2022) | `manqube-curvy-octahedron-megaminx` | Megaminx with round cuts in an octahedron | layers 72° | 62 |
| Rhombic Dodecahedron Kilominx (Manqube, 2023) | `manqube-rhombic-kilominx` | Kilominx in a rhombic dodecahedron | layers 72° | 20 |
| Pyramid Pentahedron Tower, Fisher (Lee Zhen Xing, 2022) | `lee-pyramid-pentahedron-tower-fisher` | Skewb in a square pyramid | halves 120° | 14 |

**None of them jumbles, is bandaged or has a pre-turn.** A layer always turns by whole thirds or fifths, and nothing blocks it: a test turns each at random and checks
that all layers stay free. So random turns mix them as they mix a Skewb, a Kilominx and a Megaminx, and no search for algorithms was needed.

Measured over 200 scrambles (`mixing.gen.ts`): the share of neighbouring pieces that still sit together, after the app's scramble and after one ten times as long. The two agree within the
error, so a longer scramble would mix no better.

| Puzzle | Turns | Scramble | Ten times as long |
|---|---|---|---|
| Icosahedron Skewb | 14 | 7.6 ± 0.4 % | 8.0 ± 0.4 % |
| Curvy Octahedron Megaminx | 70 | 2.0 ± 0.1 % | 1.8 ± 0.1 % |
| Rhombic Dodecahedron Kilominx | 40 | 2.0 ± 0.2 % | 1.9 ± 0.2 % |
| Pyramid tower | 14 | 7.7 ± 0.4 % | 7.9 ± 0.4 % |

**Faces without a sticker.** Four outsides of the icosahedron and twelve of the Kilominx are too thin for one (at most 0.03 wide). They stay bare, and the panel does not count them (`BARE` in `src/remold/ids.ts`).
The icosahedron has a narrow border, 0.028, so that the small yellow corners and the long thin tiles of the real puzzle keep theirs.

## How each core sits

The corners of each body were marked by eye in its photos, which gives the cameras. `tools/remold/solids.py` then looked for the core: many random starts for its turn (and
its shift, where that was in doubt), scored by how well the cuts fall on the dark grooves, and the best refined on all photos together.

- **Icosahedron Skewb.** The free fit (turn and shift, four photos) put one of the Skewb's three square axes 0.3° from a corner of the icosahedron and another 0.1° from the middle of an
  edge, with a shift of 0.006 of the inradius. So the body simply stands on a corner over an upright Skewb, and the app uses exactly that. It is its own mirror image.
- **Curvy Octahedron Megaminx.** Eight of the twenty corners of the Megaminx point at the middles of the faces. The cuts are surfaces of revolution about the twelve axes. Plain
  cones already fit at 46.4°; a free curve bends them a little. The photos show the curve from 0.84 to 1.16 of the inradius away from its axis. What it does further in is a guess that stays inside the puzzle.
- **Rhombic Dodecahedron Kilominx.** Two free searches on two photos ended 1° and 3° from the one position in which core and body share a three-fold axis *and* its three mirror planes: turned by atan √0.6 = 37.76°
  about (1, 1, 1) from the usual cube-in-a-dodecahedron position. With the angle held at 34, 36, 37.76, 39, 40.3, 42, 44.5 and 47°, the error of the fit is smallest at 37.76°. The five-fold axes then
  stand 17.4° off the corners where four rhombs meet, which is where the photos show the star-shaped holes. The cones are those of any [Kilominx](kilominx.md): half-angle atan φ. Photos of the maker's
  2025 "Rhomdo Kilominx" show another position and were left out.
- **Pyramid tower.** The four cuts run through one point above the middle of the base, half of half an edge up (a quarter of the edge); the pyramid is 2.273 high in the same unit. The marked corners alone gave 0.541 for that point, with room for error;
  the layovers of both photos are best at 0.50 (tried from 0.45 to 0.57). The Skewb is turned by 45° against the one in the
  app's [3×3 based tower](cubicle-3x3-oddities.md), whose cuts are the same four planes seen across the edges. The shop's size, 135 × 135 × 155 mm, gives a height of 2.30.
  Benjy Oliver's first one (2012) has the same cuts at a slightly different height, so its photos were not used for the sizes.

## Left out: Tony Fisher's Golden Cube

It is the app's [FangCun Ghost Skewb](remold.md) (`fangcun-ghost-skewb`). The Twisty Puzzles museum says of the Golden Cube that it would be called a Ghost Skewb today and that only one turn is possible from the start.
The factory version (Meffert's, 2008) was measured from points on its grooves in two museum photos (`tools/remold/golden_lines.py`), and on its own from a photo of a black and gold one: both give a Skewb in the middle of the cube with one
half turned by 29.5° to 31°, and their grooves agree everywhere. Held the same way, the FangCun has its grooves at a median distance of 0.03 of half an edge from the Golden Cube's, with the same handedness and a half turned by 27.7°.
Built both ways in the engine, they have the same 14 pieces and the same three turns free at the start; 13 pieces show the same faces, and the last differs by a sliver too thin for a sticker.

## Guesses

- **Colours.** Icosahedron: ten colours, opposite faces alike; seven of the ten pairs were seen on both sides. Octahedron: two photos show the four faces round one corner, two others the opposite four; how the two halves
  are turned against each other is a guess (one of two ways). Kilominx: seven rhombs come from two photos, the other five are placed as near to two more photos as they go together. Tower: all five from photos.
- **Inside.** The flat part of the octahedron's cut over the core, and the size of the Kilominx's black ball (taken from the Lee Mirror Kilominx).
- **Tower.** The photos are of Lee's 95 mm version; the large one is taken to have the same proportions.

## Layover

`tools/remold/layover.py` draws the final model over each photo and gives the Dice score of the stickers. The wrong model is the same one with every cut 0.08 further out.

| Puzzle | Photo | Right | Wrong |
|---|---|---|---|
| Icosahedron Skewb | icd1 | 0.905 | 0.816 |
| Icosahedron Skewb | icd2 | 0.920 | 0.828 |
| Icosahedron Skewb | icd3 | 0.915 | 0.816 |
| Icosahedron Skewb | icd4 | 0.916 | 0.830 |
| Curvy Octahedron Megaminx | ocd3 | 0.947 | 0.772 |
| Curvy Octahedron Megaminx | ocd4 | 0.928 | 0.789 |
| Curvy Octahedron Megaminx | ocm1 | 0.927 | 0.795 |
| Curvy Octahedron Megaminx | ocm2 | 0.945 | 0.821 |
| Rhombic Dodecahedron Kilominx | rhd1 | 0.908 | 0.722 |
| Rhombic Dodecahedron Kilominx | rhd3 | 0.911 | 0.762 |
| Pyramid tower | pyr1 | 0.939 | 0.848 |
| Pyramid tower | pyr4 | 0.933 | 0.853 |

The black star of the Kilominx is masked in its photos, because the open core would count as a sticker. The tower's wrong model comes close because its tiles are large: 0.08 moves little of them.
