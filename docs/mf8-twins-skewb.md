# MF8 Twins Skewb (Twins Cube, Skewb version): research notes

## Identity

| | |
|---|---|
| Maker / designer | mf8, Mr. Fok, 2019 |
| Size | 62 mm |
| Family | MF8 Skewby Copter Plus (Diogo Sousa, 2017: Curvy Copter Plus edges + skewb halves) with one more cut |

## Sources

- Goetz Schwandtner, [Exploring the Exploding Twins Cube](https://schwandtner.info/publications/Exploding%20Twins%20Cube.pdf): photos solved, scrambled and in pieces; "six pieces per edge"; three solving phases.
- [mf8 store page](http://shop.mf8-china.com/index.php?route=product/product&product_id=105) (size) and the [CubeNation listing](https://www.cubenationshop.com/product/MF8-Twins-Cube-(Skewb-version)) (the face-on-ish studio photo).
- [Jabberwock Technologies review](https://www.youtube.com/watch?v=MJpOjj2DXPw): mechanism (skewb ball core, edge groups hooked into it), which turns exist, the extra cut is used for shape shifting.
- Michele Regano's tutorial, [part 1](https://www.youtube.com/watch?v=_OHP1lGRh8E): the extra cut works "when this line is in this skew line"; "middle" skewb turns.
- Kevin Sadler, [Skewby Copter Plus scramble](https://www.youtube.com/watch?v=V0WGQp6U_pk): partial skewb turns, after which edges still turn.
- [TwistyPuzzles forum thread](https://twistypuzzles.com/forum/viewtopic.php?t=34974).

## Geometry

The cube is `[-1, 1]^3`. **Every cut passes through the centre**, so a piece is a region of the sphere, extruded from the core to the cube surface.

| Cut | Surface |
|---|---|
| 12 edge cuts | cones of half-angle 45° about the edge axes, apex at the centre |
| 4 skewb cuts | planes square to the body diagonals |
| 24 "X" cones | 45° cones, axis `(4n − c⊥)/√18` (an edge cone carried by one 70.53° turn) |
| Twins cut | per edge, the plane square to that edge, only splitting its two middle pieces |

A joint homography and tilt fit to the studio photo gave **44.97°** with the apex at 0.0008. The Curvy Copter's 32° does not fit (median error 4× larger).

### Pieces (152)

| Piece | Count | Stickers |
|---|---|---|
| corner | 8 | 3 |
| outer petal, inner petal (a Curvy Copter Plus petal split by a skewb cut) | 24 + 24 | 1 |
| triangle | 24 | 1 |
| edge tip | 24 | 2 |
| twin (middle edge piece halved; two mirror shapes) | 24 + 24 | 1 |

That is 32 stickers per face, as counted on the photos, and 6 pieces per edge, as Schwandtner counts them.

## Turns

Because every cut goes through the centre, nothing overhangs: **a turn is possible exactly when no piece lies across its cut**, and a turning part can stop anywhere.

| Stop of an edge | What it unlocks |
|---|---|
| 54.74° = arccos(1/√3), 125.26° | one pair of skewb halves (only because of the twins cut) |
| 70.53° = arccos(1/3), 109.47° | two neighbouring edges and a pair of halves |
| 180° | everything |

| Stop of a corner (skewb half) | What it unlocks |
|---|---|
| 60° ("middle turn") | the six edges on the cut (and the three of the other half) |
| 120° | everything |

Stops are computed from the state, not hard coded, so later states offer other angles.

Notation: `UF` (180°), `UFR` / `UFR'` (120°), `UF+` / `UF-` (next stop clockwise / anticlockwise), `UF+71`, `UFR+60` (that stop).

## Scramble

Every turn is played and listed (about 450 turns), and the list can be pasted back into the algorithm box.

**Triangle split (2026-12-14).** The four jumble algorithms never part a small triangle from its inner petal, so triangles all stayed beside a same-colour petal. The user's Curvy Copter Plus triangle-splitting algorithm is added: 14 rounds, shuffled in with the other algorithms, each in the best of 24 orientations (the one that parts the most triangles, `unsplitTriangles`). On this puzzle the bare `UR+ DL+ BR- ...` text does not work, because the twins cut adds an edge stop at 55 degrees, so the first stop is not 71; the algorithm is written with explicit angles: `UR+71 DL+71 BR-71 BR-39 BR-71 DF-71 DF-39 DF-71 UR-71 DL-71 DR+71 DR+39 DR+71 DL+71 UR+71 DF+71 DF+39 DF+71 DL-71 BR+71 BR+39 BR+71 UR-71`. It keeps the cube in all 48 orientations and parts two triangles per run. The Curvy Copter Plus shape-shift algorithm is also in the shape-shifting stage. Scramble playback is 70 ms a turn.

1. 24 random flush turns.
2. 8 cube-keeping algorithms, each in a random one of 48 orientations, with flush turns between them:
   - `UF+71 UBR UL UBR' UF-71`
   - `UF+71 UBR' FR UBR UF-71`
   - `UF+71 UL+109 UF UL-109 UF-71`
   - `UF+71 BL+71 UL BL-71 UF-71`
3. Shape shifting: `UF+55 UBL`, `UF+125 UBR`, `UFR+60 UL UFR-60`, `UFR+60 UB` (each in a legal orientation), then a [jumbling walk](jumbling-scrambles.md) of up to 40 stops that always leaves at least 3 turns free.

A search of conjugates up to five turns found no cube-keeping sequence that needs the twins cut.

## Verification

- `tools/twins-skewb/render.gen.ts` renders the app's own meshes face-on and `layover.py` lays them over three real photos. Each photo is aligned using the straight cuts only. Sticker-mask Dice: **0.89, 0.91, 0.90**.
- `tests/twinsskewb/`: piece counts, the sphere tiled exactly once, volumes, stops and unlocks, algorithms in all orientations, scrambles replayed from their text, sticker margins.

## Guesses and limits

- Core radius (0.55) and the trimmed sliver of the middle pieces at the face centre are estimates.
- Stops and mechanics come from videos and geometry, not from a puzzle in hand.
- After a middle turn the edges of the turned half could physically turn about their carried axes. That is the same as turning them before the middle turn, so the app doesn't offer it.
- Pieces popping out and forced misaligned turns are not simulated.

Things to check on a real puzzle:

1. Turn UF clockwise until the line through the middle pieces meets a skewb cut (about 55°). The UBL half should turn.
2. Turn the UFR half 60°. UL should still turn 180°.
