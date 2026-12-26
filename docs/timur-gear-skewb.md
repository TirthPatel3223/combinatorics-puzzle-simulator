# Timur Gear Skewb (Skewb des Soleils)

Route: `?puzzle=timur-gear-skewb`. Code: `src/timurgearskewb/`. Tools: `tools/timur-gear-skewb/`.
Rebuilt from nothing on 2026-12-26; the first version had the wrong mechanism and flat, invented solids.

## Identity and sources

Designed by Timur Evbatyrov, made by Calvin's Puzzle: a 2013 prototype, mass-produced in 2015 with black, white or blue
bodies. 51 mm, 42 g. It is a shape mod of his Gear Halpern-Meier Tetrahedron. Museum entry 3918 (twistypuzzles.com).
Museum entry 5496, "Timur Gear Skewb Extreme", is another puzzle.

| Source | Used for |
|---|---|
| Tony Fisher's teardown, YouTube `TJgbCCTPpTI`, 1:15 to 3:15 | the loose parts: what is one piece, how deep it goes |
| martywolfman's tutorial, `_ZJnndwwO9Y` | which stickers move together (2:23 to 3:33), the flipped corner (5:15 to 5:42), solved faces |
| RedKB, `o1zZDdXlCss` | a slow turn (17 to 22 s), running the gears by hand (45 to 58 s), solved faces (217 to 221 s) |
| The designer's video, `OheRIOx8Yhk`, 0:13 to 1:20 | three turns flip the corner, six restore the puzzle |
| Museum 3918 and TheCubicle product photos | colours, and a test of the finished model |

Photos and frames are in the git-ignored `dev-assets/timur-gear-skewb/`.

## How it works

It is a Skewb: a turn takes half of the cube round a corner by 120°. What is on the pieces:

- **4 pronged corners** (UFR, UBL, DFL, DBR). A gear with 6 teeth, three of them the corner's prongs. It spins on a carrier
  that also holds three two-colour edge tabs.
- **4 tall corners** (UFL, UBR, DFR, DBL). One rigid post each.
- **6 centres.** A sun with 8 rays, spinning on a carrier with two small blocks.

Each of the two halves of a turn has one corner on the axis. The half with the pronged corner has a gear on the axis and three
suns round it, all in mesh. The other half shows them a ring of 15 teeth: in every third of the circle a tab, two prongs, a tab
and a block. So a turn of 120° rolls the gear on the axis and the three suns by **5 teeth**, whichever end of the
axis is turned. The other three pronged gears and the other three suns do not spin. Five of six teeth is
one tooth short of a full circle, which gives the behaviour in the videos:

- after 1 turn the pronged corner is 60° off and an edge of it stands out towards the suns;
- after 3 turns it is flipped by 180°, everything else is home;
- after 6 turns the puzzle is home.

All gears are in one train, so with the halves at rest they can only run together. That is the move `G`: every pronged gear one
tooth, every sun one tooth the other way.

Positions, counted by the group of the moves in `tests/timurgearskewb/engine.test.ts`: Skewb alone 3,149,280; with the gears,
turns only, 50,388,480; with `G` too, 151,165,440.

## Geometry

All parts are cones from the centre of the cube over an outline, so that they mesh along their whole depth. The outlines of the
gears are a disc with fitted teeth; `config.ts` holds every number. The shells under the gears part on four cones of 86.5° about
the pronged corners. `overlap.test.ts` checks every pair at rest, after turns, and through a whole turn of both kinds of corner
and of `G`: no two parts share as much as 0.01 mm³.

## Photo check

The app's own sticker meshes against rectified face-on frames of two different copies of the puzzle (`layover.py`). Per photo only the corners of
the face and the play of the gears are fitted. Dice of the sticker areas:

| Frame | Role | All | Sun | Pronged | Tall corner | Tab | Block |
|---|---|---|---|---|---|---|---|
| martywolfman 1499 s | fit | 0.963 | 0.982 | 0.970 | 0.908 | 0.836 | 0.879 |
| martywolfman 1397 s | fit | 0.941 | 0.963 | 0.942 | 0.804 | 0.750 | 0.769 |
| RedKB 219 s | fit | 0.893 | 0.920 | 0.908 | 0.744 | 0.540 | 0.247 |
| RedKB 217 s | fit | 0.898 | 0.953 | 0.935 | 0.711 | 0.546 | 0.446 |
| **martywolfman 1398 s** | **held out** | **0.961** | 0.982 | 0.951 | 0.823 | 0.764 | 0.844 |
| **RedKB 221 s** | **held out** | **0.911** | 0.945 | 0.916 | 0.835 | 0.630 | 0.308 |

Wrong models on the two held-out frames, registered the same way:

| Model | martywolfman 1398 s | RedKB 221 s |
|---|---|---|
| as built | 0.961 | 0.911 |
| suns 10 % smaller | 0.902 | 0.885 |
| pronged gears half a tooth off | 0.842 | 0.811 |
| suns half a tooth off | 0.741 | 0.728 |

The two museum photos show three faces in perspective and were in no fit: 0.855 and 0.879 (`pose.py`; side by side with
renders: `like_photo.py`). Their tall corners, tabs and blocks score 0.62 to 0.76, on photos of 350 pixels. The blocks fit the
white copy much worse than the black one (0.25 to 0.45 against 0.77 to 0.88): there they are smaller. The model follows the black one.

Sheets: `fit-out/timur-gear-skewb/layover.png` and `like_photo.png` (git-ignored).

## Moves and scramble

The eight corner names, `'` for anticlockwise, `G` for the gears, `(...)n`, `[X, Y]` and `[X: Y]`. The scramble plays 24 random turns,
never the same axis twice in a row, with up to three `G` among them.

## Guesses

- How deep the gears and shells go, and the arms that carry the blocks: judged by eye from the teardown, not measured.
- Radii of the edges, from close-ups.
- Which way the colours go round on the black copy is read from two photos; other copies may differ.
