# Ghosts and mirrors on other cores

Seven puzzles from [HKNowStore](https://www.hknowstore.com) whose mechanism the app already had, in a body that does not fit it. All seven run on [`src/remold`](../src/remold),
described in [remold.md](remold.md); the descriptions are in [`ghosts.ts`](../src/remold/ghosts.ts), every measured size in its `GHOSTS_FIT`.

- A **mirror** has its middle off the middle of the body. Every layer can turn at once.
- A **ghost** was tilted in the body, or had layers turned by odd angles, before it was cut to shape. In the solved shape some layers are blocked until these odd turns are undone.

All seven wear one colour and are solved by shape.

| Puzzle | `?puzzle=` | Mechanism | What was done to it | Turns | Pieces seen |
|---|---|---|---|---|---|
| Manish Megaminx Mirror | `manish-megaminx-mirror` | Curvy Megaminx in a dodecahedron | middle moved by 0.163 towards an edge | layers 72° | 62 |
| Manish Kilohexaminx Mirror | `manish-kilohexaminx-mirror` | Kilominx in a cube | tilted, middle moved by 0.158 | layers 72° | 20 |
| Manish Hexaminx Ghost | `manish-hexaminx-ghost` | Curvy Megaminx in a cube | tilted; two layers askew, 12° and 45° | layers 72°, line-up `d l` | 62 |
| Manish Curvy Copter Mirror | `manish-curvy-copter-mirror` | Curvy Copter in a cube | middle moved by 0.187 | edges 180° and the stops between; **jumbles** | 44 |
| Manish Curvy Copter Ghost | `manish-curvy-copter-ghost` | Curvy Copter in a cube | not tilted; two edges across from each other askew by 29° | the same, line-up `dl ur` | 44 |
| Manish Rhomdo Ghost Skewb | `manish-rhomdo-ghost-skewb` | Skewb in a trapezo-rhombic dodecahedron | turned by 60° about one of its lines; one half askew by 60° | halves 120°, line-up `dbl` | 14 |
| Ji Ghost FTO Dodecahedron | `ji-ghost-fto` | Master Skewb in a dodecahedron | tilted; two corners across from each other askew by 27° and 60° | corners and slices 120°, line-up `ufr dbl` | 50 |

Lengths are in units of the body's inradius (half the side of a cube).

## Sources

The store's own pages were not opened, because its robots.txt shuts Claude out. What is known of them comes from search results.

| Puzzle | Store code | Photos and video |
|---|---|---|
| Megaminx Mirror | CB5551 | [Manqube](https://manqube.com/puzzles/megaminx-mirror-curvy/), [video](https://www.youtube.com/watch?v=AUhKkZkh1EE) |
| Kilohexaminx Mirror | CB5578 | [Manqube](https://manqube.com/puzzles/kilohexaminx-mirror/) |
| Hexaminx Ghost | CB5577 | only this [video](https://www.youtube.com/watch?v=M8175VLAAEI) |
| Curvy Copter Mirror | CB5581 | [Manqube](https://manqube.com/puzzles/curvy-copter-mirror-cube/), [video](https://www.youtube.com/watch?v=uOum6MEISnw) |
| Curvy Copter Ghost | CB5616 | [Manqube](https://manqube.com/puzzles/curvy-copter-ghost-cube/), [video](https://www.youtube.com/watch?v=24N1oAIezVE) |
| Rhomdo Ghost Skewb | CB5963 | [Manqube](https://manqube.com/puzzles/rhomdo-ghost-skewb/) |
| Ghost FTO Dodecahedron | CB5708 | [CubeIn, "Xi Ghost Master Skewb Megaminx"](https://cubein.cn/products/xi-ghost-master-skewb-megaminx-3d-printed) |

Manqube is the brand of Manish Rathod. None of the seven has the same pieces and turns as another puzzle in the app: the nearest are the
[Ghost Megaminx](remold.md) (flat cuts, a dodecahedron), the Lee Mirror Kilominx (a dodecahedron) and the Curvy Copter (a cube that fits).

**The name of the FTO.** The store says of its Ghost FTO Dodecahedron that the core is a Master Skewb. A Face Turning Octahedron and a Master Skewb turn about the same four lines, with two cuts on each, so in a
dodecahedron they are one puzzle. CubeIn's puzzle has that body, that mechanism, silver stickers and nearly the same maker's name. That Ji and Xi are the same maker is inferred, not confirmed.

## How they were measured

[`tools/ghosts`](../tools/ghosts) works in four steps.

1. **Cameras** (`photos.py`): the corners of the body are marked in every photo, by eye; the camera that puts them there follows. They came out 0.1 to 1.35 % of the picture off.
2. **The mechanism** (`hunt.py`, on the graphics card): up to 6,000 random tilts and middles at once, each moved uphill until its grooves and holes match the dark lines of a photo. Then layers turned by odd
   angles are added one at a time, at every place in the order, as long as the match gets better, and the other photos join in.
3. **The shape of the cuts** (`fits.py`): all photos of a puzzle together, with a free profile for the cut (four points and a smooth curve), the cameras and the borders.
4. **Into the app** (`toapp.py`): the twelve or eight names are given out so that the mechanism is tilted as little as possible from the upright one.

What came out, and how sure it is:

- **Rhomdo.** Fitted freely, one line of the Skewb lay 0.13° from a threefold line of the body and the odd turn was 59.2°. So the exact values are used: that line, a sixth of a turn round it, and 60°.
- **Copter Ghost.** The fit gave a tilt of 0.7° and edges askew by 28.5° and 29.5°. The app has no tilt and 29° for both.
- **Copter cuts.** Both copters were fitted on their own, and their curves differ by at most 0.02 on the visible part.
- **Hexaminx.** Seven frames of the video (at 10, 14, 16, 20, 53, 102 and 140 s) show all six sides. Each frame fits in one of the 24 ways to hold a cube and is clearly worse in all others, and together they give 12.0° and 44.9°. No third layer makes it better. An eighth frame, at 98 s, was left out of the fit; it only got a camera of its own afterwards, with the model held fixed (`fits.py cams_hexa`), and scores 0.920. The camera at 10 s was found the same way, from the corners of both sides it shows. In the video one layer stands out a little, so the cube bulges on one side; the app's is flush.
- **Megaminx Mirror.** The middle moved straight towards an edge of the dodecahedron (to 0.5°).
- **Curves near the axis.** No photo shows a cut nearer to its axis than about 0.7. There the curves are drawn so that only the layers cross that should, which leaves no scraps inside. That part is a guess.

## Holes

On a Kilominx only the pieces that three layers share are there, so the star between five of them is open. On these Curvy Copters the arcs of opposite edges cross in the middle of a face, and where two such layers reach
over each other there is nothing. `hollow` in the spec says which parts are missing, and a dark ball (`core`) stands for what one sees inside. Its size is a guess.

## Scrambles

- **Five of them** start with the line-up turns, if there are any, and go on with random turns. Neighbours that are still together afterwards: 5.9 % on the Rhomdo, 6.0 % on the FTO, 2.1 % on the Kilohexaminx; ten
  times as many turns give 6.5, 6.2 and 1.9 %, so nothing more is to be gained.
- **The two Curvy Copters jumble.** Half turns alone keep the 24 petals in four groups of six. The user's combination for the Curvy Copter, `UL- FR- UF FR+ UL+`, keeps the cube whole and takes two petals to another group. A scramble plays
  it or its mirror image sixteen times, each time where least has moved, then 14 half turns, then the [jumbling walk](jumbling-scrambles.md).

  | | Turns | Stops between half turns | Petals in another group (18 by chance) | Largest chunk |
  |---|---|---|---|---|
  | Mirror | 103–110 | 65–69 | 11–16 of 24 | 14 % |
  | Ghost | 105–107 | 65–68 | 12–17 of 24 | 12 % |

- **The twin.** A cut that opens round the axis of its layer does not care what body it cuts. So the scramble is worked out on a regular Curvy Copter with the same cuts (`twin` in the spec), and played on the mirror as it is and on the
  ghost after its line-up turns. A test plays every turn on the real model and undoes it.

## Laid over the photos

[`laid.py`](../tools/ghosts/laid.py) renders the app's own meshes with each photo's camera and compares them with the photo. *Wrong* is the same model with its cuts moved by 0.08. The sheets go to `fit-out/<id>/sheet.jpg` (not in git).

| Puzzle | Photos | Dice | Wrong |
|---|---|---|---|
| Megaminx Mirror | 3 | 0.917, 0.916, 0.911 | 0.797–0.813 |
| Kilohexaminx Mirror | 4 | 0.950, 0.941, 0.942, 0.948 | 0.783–0.825 |
| Hexaminx Ghost | 8 | 0.936, 0.940, 0.962, 0.933, 0.913, 0.938, 0.946, 0.920 | 0.755–0.789 |
| Curvy Copter Mirror | 3 | 0.909, 0.910, 0.893 | 0.762–0.771 |
| Curvy Copter Ghost | 3 | 0.903, 0.899, 0.892 | 0.789–0.808 |
| Rhomdo Ghost Skewb | 3 | 0.937, 0.940, 0.932 | 0.875–0.883 |
| Ghost FTO | 6 | 0.959, 0.950, 0.943, 0.931, 0.945, 0.923 | 0.839–0.882 |

These are the photos the shapes were fitted on, except for the last frame of the Hexaminx (98 s), which only its camera was fitted to. The makers' sticker logos count against the score.

## Guesses

- The curves of the cuts near their axes, and so everything inside; the size of the dark ball in the Kilohexaminx and the Copters.
- No photo shows the sides L and B of the Copter Ghost. That no third edge (BL) is askew there is an inference: the two known ones lie across from each other. The maker's M lands on the same spot in both photos that show it, so the photos are put together right.
- Colours, rounding of edges and corners, and the silver of the FTO, by eye.
- That Ji is Xi, and that the FTO sold by the store is CubeIn's puzzle down to the odd turns.
- The Hexaminx Ghost is measured on frames of one compressed video, with hands in front of it.
- On some tiny tips of pieces the real puzzle has a sticker of a millimetre or two and the app has bare plastic: 14 pieces of the Copter Mirror, 14 of the FTO and one of the Rhomdo.
