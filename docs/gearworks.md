# Eleven gear puzzles

Nine gear puzzles sold by TheCubicle and the two Bandaged Gear Orbits from HKNowStore's list, on one engine, `src/gearworks/`. The tabs are `?puzzle=<id>` with the ids in `src/gearworks/ids.ts`.

| puzzle | tab | positions |
|---|---|---|
| [QiYi Speed Gear Cube](https://www.thecubicle.com/products/qiyi-speed-gear-cube-3x3-tiled) | `qiyi-speed-gear-cube` | 41,472 |
| [HelloCube Gear Cube Extreme](https://www.thecubicle.com/products/hellocube-3x3-gear-cube-extreme) | `hellocube-gear-cube-extreme` | not counted |
| [QiYi Crazy Gear Cube](https://www.thecubicle.com/products/qiyi-crazy-gear-cube) | `qiyi-crazy-gear-cube` | not counted |
| [LanLan Geary Cube](https://www.thecubicle.com/products/lanlan-3x3-geary-cube) | `lanlan-geary-cube` | 6,144 |
| [Timur Gear Cube Extreme](https://www.thecubicle.com/products/timur-gear-cube-extreme) | `timur-gear-cube-extreme` | 708,478,846,604,293,402,578,124,800 |
| [QiYi 2×2 Gear Cube](https://www.thecubicle.com/products/qiyi-2x2-gear-cube) | `qiyi-2x2-gear-cube` | 52,488 |
| [QiYi 2×2 Gear Ball](https://www.thecubicle.com/products/qiyi-gear-ball) | `qiyi-gear-ball` | 6,561 |
| [Sam Gear Orbit Cube](https://www.thecubicle.com/products/sam-gear-orbit-cube) | `sam-gear-orbit-cube` | not counted |
| [Sam Gear Orbit City Cube (½ Turn)](https://www.thecubicle.com/products/sam-gear-orbit-city-cube-1-2-turn) | `sam-gear-orbit-city-cube` | not counted |
| [Sam Gear Orbit Bandaged-2](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=7054) | `sam-gear-orbit-bandaged-2` | 19,647,216,558,549,292,708,265,396,797,440,000,000,000 with every piece told apart |
| [Sam Gear Orbit Bandaged-4](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=7054) | `sam-gear-orbit-bandaged-4` | 248,832 that look different; 3,981,312 with every piece told apart |

The tests count the first, fourth, sixth and seventh by visiting every position. Timur's is 12!/2 · 8¹² · 9⁸, checked with a group program (`tools/gearworks/count.py`).

## How they move

**Gear Cubes** (`gearcube.ts`). A half turn of a face takes the middle layer beside it along by a quarter turn. That layer's four edge gears roll on the corners of both sides: by five of their six teeth on the Speed Gear Cube and the Extreme, by four on the Crazy Gear Cube, whose corners have fewer teeth.
- *Gear Cube Extreme:* the four edges of the middle layer have no gears, so top and bottom turn alone by 90°.
- *Crazy Gear Cube:* the same works, turned by 60° about a body diagonal inside the cube.
- *Geary:* the gears are inside and the ring of teeth is printed on. The edges never spin.

**Timur Gear Cube Extreme** (`timur.ts`). A corner turns by 120° with its three small tiles per side and three edges. The edge gears (8 teeth) roll by seven teeth, and the corner gear (9 teeth) runs seven teeth further than the turn. One turn therefore leaves the edges one tooth askew and the corner gear 40° on.

**2×2 gears** (`shift.ts`). The corners never leave their places. Closed, all eight run together (`G`). Pulled apart along an axis, the four gears of one half run alone (`U`, `R3'` ...). One unit is one tooth: 40° for a large gear, 60° for a small one.

**Gear Orbits** (`orbit.ts`). A 3×3×3 with four discs on each face, each cut in quarters by the two cuts that cross in it. When a face turns by 90°, its discs turn another 90° the same way. On the City Cube the discs of the orange face are towers that are split once only: a half that stands across a cut blocks that turn. R and L never block.

**Bandaged Gear Orbits** (`halves.ts`). See the next section.

## The Bandaged Gear Orbits

Designed by Sam Jiang, made by Calvin's Puzzle, 2023. They are the Gear Orbit with the quarters of some discs joined in pairs, so that such a disc is two halves with one slit.

**What is joined** can be read from photos of all six faces of both cubes, and three sources agree (below).

| | faces with halves | the slits run | faces with quarters | pieces |
|---|---|---|---|---|
| Bandaged-2 | orange, red | from white to yellow | white, yellow, blue, green | 16 halves, 64 quarters |
| Bandaged-4 | white, green, yellow, blue | from orange to red | orange, red | 32 halves, 32 quarters |

**What still turns.** A half that lies across a cut blocks that turn, like the towers of the City Cube. `tools/gearworks/halves.gen.ts` visits every arrangement of the halves that can be reached. There are only 4 on the Bandaged-2 and 7 on the Bandaged-4:
- The faces at both ends of the slits **never turn**: white and yellow on the Bandaged-2, orange and red on the Bandaged-4. They have no buttons; a click on them says why.
- Orange and red of the Bandaged-2 turn by 90°.
- Blue and green of the Bandaged-2, and all four free faces of the Bandaged-4, can stop after 90°, but then only they and the opposite face go on. The rest is free again after 180°. So, apart from such a stop in between, they make half turns.
- The eight inner quarters on the two faces that never turn stay where they are.

A photo from Los Mundos de Rubik shows both cubes in a pattern. The Bandaged-2 has a checkerboard on white and yellow, but only stripes on the other four faces; the Bandaged-4 has it on orange and red. That is what `R2 L2 U2 D2` and `R2 L2 F2 B2` give, and what is left of the usual checkerboard when two faces do not turn. The model has the colour of every sticker that can be made out in that photo (129 of 132; three are lost in glare).

**Scrambles.** Since the free faces only make these turns, random turns reach everything: 30 on the Bandaged-2 (blue and green by 180°) and 20 half turns on the Bandaged-4. No further algorithms are needed: the search leaves no other turn to find. Every group of pieces that can change places is turned in every scramble. Over 400 scrambles, the share of pieces away from home stops rising after about 20 turns on the first (corners 0.88, edges 0.75, quarters 0.82, halves 0.88) and 12 on the second (0.75, 0.59, 0.59, 0.75). It cannot be higher: some groups are pairs of edges or quarters that a half turn swaps, and these are at home half the time.

The positions were counted a second time by a separate model in Python (`tools/gearworks/halves_count.py`). They leave out the stops after 90°.

**Sources:** the [Twisty Puzzles museum](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=7054) ("eight sets (on two sides) of pieces are bandaged into half circles", images 11 to 14), [StrefaKostek](https://strefa-kostek.pl/calvins-puzzle-sam-gear-orbit-bandaged-4-cube-7473.html) (with a photo half way through a turn: the slits stand at 45°, as in the model), [Los Mundos de Rubik](https://www.losmundosderubik.es/en/cubo-3x3-engranajes/1645-calvin-sam-gear-orbit-cube-bandaged-2-y-4.html). No video of either cube turned up.

**Compared with photos.** The stickers of the final meshes over photos that show three faces each (`tools/gearworks/halves_layover.py`, sheets in `fit-out/gearworks/halves-*.png`). Only the camera is fitted, by the middles of the stickers. Dice per kind of piece, and for two models that are wrong on purpose: half discs with their slits turned by 90°, and whole faces turned by 7.5°.

| photo | all | 3×3×3 pieces | quarters | halves | halves, wrong slits | all, faces turned |
|---|---|---|---|---|---|---|
| Bandaged-2, museum 11 | 0.93 | 0.94 | 0.86 | 0.87 | 0.74 | 0.73 |
| Bandaged-2, Los Mundos 4967 | 0.91 | 0.92 | 0.86 | 0.81 | 0.73 | 0.74 |
| Bandaged-2, Los Mundos 4968 | 0.92 | 0.93 | 0.87 | 0.80 | 0.72 | 0.74 |
| Bandaged-2, Kostek 32605 | 0.90 | 0.92 | 0.72 | 0.89 | 0.69 | 0.72 |
| Bandaged-2, Kostek 32606 | 0.90 | 0.92 | 0.74 | 0.89 | 0.72 | 0.72 |
| Bandaged-2 after R2 L2 U2 D2, Los Mundos 4969 | 0.92 | 0.93 | 0.84 | 0.84 | 0.74 | 0.73 |
| Bandaged-4, museum 13 | 0.93 | 0.93 | 0.86 | 0.90 | 0.70 | 0.73 |
| Bandaged-4, Los Mundos 4967 | 0.87 | 0.88 | 0.68 | 0.88 | 0.70 | 0.71 |
| Bandaged-4, Los Mundos 4968 | 0.91 | 0.92 | 0.72 | 0.89 | 0.73 | 0.74 |
| Bandaged-4, Kostek 33590 | 0.91 | 0.92 | 0.79 | 0.87 | 0.71 | 0.73 |
| Bandaged-4 after R2 L2 F2 B2, Los Mundos 4969 | 0.88 | 0.88 | 0.71 | 0.87 | 0.68 | 0.70 |

The quarters score lowest where the face with them is the flat, shiny top one: there they are a few pixels wide.

**Size of the pattern.** It is the same on all four Gear Orbits: see [below](#size-of-the-gear-orbits-pattern).

**Guesses.** The border at the edge of the cube is wider on the real one (0.07 to 0.08 of half an edge, with a rounded edge); here it is 0.05 all round, like the border at the cuts. Edge length 57 mm is taken over from the Gear Orbit. The insides are the Gear Orbit's. The printed logos are left out.

## Geometry

All gears turn about axes through the middle, so each is a cone from the middle over an outline. The outlines are traced from photos (`tools/gearworks/outlines.py`, `balltrace.py`) and stored in `src/gearworks/outlines.ts`. The Orbit and the Geary are cut by planes, with sizes measured in the photos.

The moving solids were checked against each other at 13 stages of each of two or three turns per puzzle (`tests/gearworks/overlap.test.ts`): no two overlap by more than 0.05 mm³. A Gear Cube with a wrong tooth count overlaps by more than 5 mm³ in the same test. A few traced outlines had to lose 0.1 to 0.2 mm for this (`SHAVE` in `render/solids.ts`).

## Compared with photos

Overlap (Dice, 1 is perfect) of the stickers of the final meshes with those in a photo. The control is the same model with its stickers turned by 7.5° (12° for the ball). Before scoring, each corner of the photographed face may move by up to 6% of half an edge, for the model and the control alike: that corrects the camera, not the shape. The scripts are `layover.py` and `balllayover.py` in `tools/gearworks`; their sheets go to `fit-out/gearworks/`.

| puzzle | model | control |
|---|---|---|
| Speed Gear Cube | 0.93 · 0.94 | 0.72 · 0.74 |
| Gear Cube Extreme | 0.90 · 0.93 · 0.91 (three faces of one photo) | 0.69 · 0.73 · 0.69 |
| Crazy Gear Cube | 0.92 · 0.93 · 0.91 | 0.76 · 0.75 · 0.72 |
| Geary | 0.97 · 0.96 | 0.79 · 0.78 |
| Timur Gear Cube Extreme | 0.90 · 0.93 | 0.74 · 0.73 |
| 2×2 Gear Cube | 0.96 · 0.97 (two faces of one photo) | 0.86 · 0.88 |
| 2×2 Gear Ball | 0.89 · 0.89 · 0.88 · 0.88 | 0.58 · 0.57 · 0.65 · 0.58 |
| Gear Orbit | 0.95 · 0.91 | 0.81 · 0.81 |
| Gear Orbit City | 0.94 · 0.93 · 0.84 | 0.80 · 0.80 · 0.77 |

The outlines were traced from the same photos, so these scores show that the final meshes match them, not that the shapes were predicted.

### Size of the Gear Orbits' pattern

The pattern on the faces was first measured on photos of single faces, with the cuts at 0.398 of half an edge. That fits a face, but makes the pattern too large for the cube: in photos that show three faces, the model's faces came out too close together. `tools/gearworks/orbit_layover.py lift` fits the camera, the distance of the faces from the middle and the border at the edge of the cube together (the border has to be fitted as well, or a wrong one passes for a wrong size):

| cube | photos | faces, in units of the old pattern | border at the edge |
|---|---|---|---|
| Gear Orbit | 3 (StrefaKostek, TheCubicle, museum 05) | 1.041 · 1.031 · 1.029 | 0.070 to 0.081 |
| City Cube | 8 (3 StrefaKostek, 5 TheCubicle) | 1.035 to 1.042, one 1.059 | 0.066 to 0.080 |
| Bandaged-2 and -4 | 7 | 1.039 to 1.050 | 0.067 to 0.078 |

So all four have the smaller pattern, which fits one mould for all. Drawn with the even border of 0.05 that the app uses, 1.03 fits better than 1.04 or as well on all 11 photos of the Gear Orbit and the City Cube, so the cuts are at 0.398 / 1.03 = 0.386 (`PATTERN` in `orbit.ts`). The size is good to about 0.01 of half an edge (0.3 mm).

Dice before and after, over photos of three faces (on the City Cube without the face with the towers, which hide most of it):

| photo | all, before → after | quarters, before → after | all, faces turned by 7.5° |
|---|---|---|---|
| Gear Orbit, StrefaKostek | 0.892 → 0.901 | 0.800 → 0.843 | 0.727 |
| Gear Orbit, TheCubicle | 0.913 → 0.906 | 0.841 → 0.846 | 0.731 |
| Gear Orbit, museum 05 | 0.897 → 0.905 | 0.784 → 0.830 | 0.733 |
| City Cube, StrefaKostek 36495 | 0.898 → 0.906 | 0.786 → 0.824 | 0.716 |
| City Cube, StrefaKostek 36494 | 0.923 → 0.929 | 0.844 → 0.891 | 0.716 |
| City Cube, StrefaKostek 36490 | 0.890 → 0.900 | 0.774 → 0.804 | 0.718 |
| City Cube, TheCubicle 4 | 0.888 → 0.898 | 0.738 → 0.826 | 0.717 |
| City Cube, TheCubicle 5 | 0.897 → 0.901 | 0.805 → 0.837 | 0.720 |
| City Cube, TheCubicle 6 | 0.879 → 0.886 | 0.802 → 0.820 | 0.699 |
| City Cube, TheCubicle 11 | 0.883 → 0.891 | 0.772 → 0.796 | 0.730 |
| City Cube, TheCubicle 12 | 0.911 → 0.910 | 0.840 → 0.874 | 0.716 |

On single faces (the table above) the scores went the other way: Gear Orbit 0.97 → 0.95 and 0.89 → 0.91, City Cube 0.96 → 0.94, 0.95 → 0.93 and 0.85 → 0.84. A single face cannot show the size, and the old measures had copied its wide border at the edge; the even border does not.

## Guesses

- **Colours no photo shows.** Where a photo shows only some faces, the others follow the usual scheme (white opposite yellow, blue opposite green, red opposite orange).
- **Insides.** Nothing under the surface was visible: gears are true cones down to a dark ball.
- **Timur's posts and the City towers.** Their heights come from one and two photos, to about 0.02 of half an edge.
- **Printed logos** are left out.

There is no solver for these yet.
