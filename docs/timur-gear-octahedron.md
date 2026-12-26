# Timur Corner-Turning Gear Octahedron

Tab `timur-gear-octahedron`, code in `src/gearocta`, tests in `tests/gearocta`, measuring tools in `tools/gearocta`.

## The puzzle

Designed by Timur Evbatyrov, sold from 2013 by Meffert's and Calvin's Puzzle as "Gear Octahedron" or "Timur Gear Corner
Turning Octahedron". Plastic, edges of 3 inches (76.2 mm), so a corner is 53.9 mm from the centre. It is not the LanLan
Gear Octahedron, not Oskar van Deventer's Gear Octahedron (a Gear Cube in another shape) and not Timur's Gear Skewb.

26 pieces and 56 stickers: 6 corner gears (4 stickers each), 12 edge gears (2 each), 8 face pieces (1 small triangle each).
All 18 gears have eight teeth. Seen from its corners it is a 3x3x3: corner = face centre, edge = edge, face piece = corner.

Sources: Jaap Scherphuis (jaapsch.net/puzzles/gearocta.htm: rules, count, solution), Jim Storer (his Gear Octahedron page,
its PDF and two large photos), JRCuber's review (YouTube 7dUPYzvcHQg), Tony Fisher's disassembly (WRZm5GMNDf4).

## How it turns

- A move turns one corner by 90 degrees with its four edge gears and four face pieces. The opposite corner does not turn along.
- The edge gears roll on the teeth that stand still below them and each spin 5/8 of a turn against the layer. They drive the
  corner gear between them, which ends 7/8 of a turn round (1/4 + 5/8).
- Every quarter turn is a legal stop, nothing ever blocks. Eight turns of a corner restore it; four flip its five gears.
- A corner gear lies flush at every second tooth, an edge gear at every fourth.

The 5/8 is Jaap's figure. It was checked twice: with the outlines fitted to the photos, every other spin we tried
(3/8, 4/8, 6/8, 7/8, and 5/8 the wrong way) makes teeth run through each other (`mesh_proto.py`), and Storer's photo of a
turn under way is met by the model at 28 degrees with all colours in place (table below).

Number of positions: 8^6 x 12! x 8^12 x 8! / 32 = 10,872,446,393,440,151,739,039,744,000, as Jaap gives. A Schreier-Sims
computation on our move tables gives the same number (`tests/gearocta/moves.test.ts`). His algorithms do what he says.

Notation: U D F B R L, clockwise; `'` anticlockwise; 2, 3, 4 = quarter turns. Jaap's `F'2` is read as `F2'`. Because the
order is eight, F2 and F2' are different moves.

## Shape

Unit: centre to corner. All numbers are in `src/gearocta/config.ts`.

- **Gears** are cones from the centre over an outline (a disc, eight elliptical teeth, a fillet), cut by the octahedron. All axes
  pass through the centre, so meshing is a question of outlines on the sphere of directions.
- **Outlines** were fitted to the sticker masks of six faces on four photos from three sources, together with one camera per photo.
  Corner gear: root 0.292, tip 0.497, tooth half width 0.065. Edge gear: root 0.280, tip 0.492, half width 0.065
  (tangent of the angle from the gear's axis). Border 0.0153 = 0.82 mm, the same everywhere except at the necks of the corner
  stickers' teeth, where the photos show notches.
- **Pointers**: 24 small spearheads, four on the carrier of each corner piece. They do not spin with the gear; they stand in the
  ring of teeth the edge gears roll on. Place and height were triangulated from three photos; the outline is the free room between the
  passing gears (`pointer_room.py`) less about 1 degree, and looks like the ones on Storer's photo.
- **Face pieces**: a raised triangle on a sloping foot over a curved plate.
- **Floor**: curved plates under the gears, split like the layers of a 3x3x3. They go round with a layer without spinning.

## Layover

Final meshes rendered through the fitted cameras, Dice of the sticker area. One camera per photo; no gear is moved by itself.

| photo | used for the outline fit | model | teeth 2.7 mm shorter, 20 % thinner | gears a quarter tooth out of phase |
| --- | --- | --- | --- | --- |
| Storer (red, yellow face) | yes | **0.881** | 0.846 | 0.712 |
| JRCuber 320 s | yes | **0.877** | 0.833 | 0.696 |
| JRCuber 272 s | yes | 0.838 | 0.818 | 0.675 |
| Jaap (256 px) | yes | 0.827 | 0.786 | 0.656 |
| JRCuber 194 s | no | 0.825 | 0.789 | 0.672 |

The target of 0.85 is met on two independent photos (Storer, JRCuber 320 s) and missed on the other three. The frame that took no
part in the fit is the weakest; only its camera was fitted.

Two corrections: one face alone looks nearly the same tilted the other way, and the camera of the 194 s frame had the wrong one of the two (it
scored 0.789); `poses_more.py` now tries both. A frame at 216 s was used at first (0.792) and is left out: the edges of two neighbouring
stickers are not parallel there, so a layer is part way through a turn.

The rest of the difference is mostly play: on the photos single gears stand 1 to 4 degrees off. When each gear may slip by itself,
the fitted outlines alone (not the meshes) reach 0.93 to 0.96 on the sharp photos.

Storer's photo of a turn: 0.874 at 0.31 of a quarter turn (28 degrees), 0.872 when the colours must agree as well. The camera was fitted to the
still part and the angle was the only thing tried for the rest. With the gears spinning 3, 4, 6 or 7 teeth per quarter turn instead of 5
it is 0.753, 0.778, 0.778 and 0.757.

## Scramble

30 random turns of -3 to 4 quarter turns, never the same corner twice in a row nor again right after its opposite. Over 4000 scrambles:

| turns | edges at home (chance 8.3 %) | faces at home (12.5 %) | corner gears unspun (12.5 %) | solved edge-face pairs | edge-edge | corner-edge |
| --- | --- | --- | --- | --- | --- | --- |
| 10 | 10.1 % | 12.8 % | 17.6 % | 3.8 % | 0.6 % | 2.3 % |
| 20 | 8.3 % | 12.4 % | 12.7 % | 3.3 % | 0.3 % | 0.9 % |
| 30 | 8.3 % | 12.4 % | 12.2 % | 3.1 % | 0.3 % | 0.6 % |
| 80 | 8.2 % | 12.8 % | 12.3 % | 3.0 % | 0.2 % | 0.4 % |

## Judged or left out

- Colours: the arrangement is that of Storer's and Jaap's black puzzles (red, green, white, yellow around one corner; opposite them blue,
  orange, grey, pink). Other copies differ: the ones JRCuber and Tony Fisher show have other arrangements, and some have a white body.
  Storer's green is a pale mint; ours is a plain green. The shades are ours.
- How deep the gears reach, the curved floor and the foot of the face pieces are judged by eye; no photo shows them clearly.
- The "Timur" signature on one yellow corner sticker is left out.

## Commands

    npx vitest run tests/gearocta
    npx vitest run -c tools/gearocta/vitest.config.ts mixing --silent=false
    npx vitest run -c tools/gearocta/vitest.config.ts favicon
    python tools/gearocta/poses_more.py && npx vitest run -c tools/gearocta/vitest.config.ts render && python tools/gearocta/layover.py

The photo tools read `dev-assets/octa6/timur/photos` and write to `fit-out/timur`; neither is in the repository.
