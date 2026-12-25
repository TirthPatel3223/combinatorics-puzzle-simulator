# MF8 Void Master Pentultimate

Model in `src/voidmasterpent/`, tests in `tests/voidmasterpent/`, tools in `tools/voidmasterpent/`.

## What it is

A face-turning dodecahedron with **two cuts on each of its six axes, neither through the centre**: three
layers per axis (two face layers that reach past the usual Megaminx depth and a thin middle layer),
72° turns, no jumbling. Designed by Mr. Fok and made by mf8 in 2014. It is a void puzzle: each face has a
pentagonal hole through to a hollow inside, and 12 caps turn it into an ordinary Master Pentultimate.

Sources:

- Store listing: <https://www.thecubicle.com/products/mf8-void-master-pentultimate> (holes, caps, black
  body, 12 vinyl stickers in the mf8 colours; photos `cubicle-1..3`).
- Museum entry 4908 and its photos: <https://twistypuzzles.com/museum/large/04908-01.jpg> and following
  (`museum-1..8`, 350 px).

The colour scheme and its handedness are those of the factory-stickered copies (`museum-4`, `museum-6`),
which agree with the mf8 set already used for the Sunminx. `museum-1` is a solid copy with a different
sticker set and scheme.

## Geometry

Model units: the dodecahedron's inscribed sphere has radius 1 (45 mm; the box says 9 cm).

| What | Value | Where from |
| --- | --- | --- |
| Cut depth: planes `n·x = ±c` | `c = 1 − 2/√5 = 0.1056` | fitted, below |
| Hole through each centre | pentagonal funnel, inradius `0.25·t` at height `t` | read off `cubicle-3` |
| Counterbore for a cap | inradius 0.3, 2.4 mm deep | guess |
| Hollow | sphere of radius 0.62 | guess |
| Grooves in the hollow | two shallow rings about each axis | guess (they stand for the real tracks) |
| Black border | 0.75 mm sticker margin, 0.3 mm gap, 0.3 mm bevel | layover on `museum-4` |

Cut depth fits (`tools/voidmasterpent/rectify.py`: one face's homography plus `c`, against its grooves;
`fit.py`: a perspective camera over several faces):

| Photo | Method | c | Mean distance |
| --- | --- | --- | --- |
| `cubicle-2` (solid, caps in) | one face | 0.1056 | 1.0 px (99% within 3 px) |
| `cubicle-3` (void) | one face | 0.1058 | 3.0 px |
| `museum-1` (350 px) | one face | 0.1185 | 3.7 px |
| `cubicle-3` | camera | 0.108 | |
| `museum-4` | camera | 0.106 | |

At `1 − 2/√5` a cut line stands exactly one face inradius from a face's centre.

## Pieces

| Kind | Count | Stickers each |
| --- | --- | --- |
| Centre (a frame round the hole, or with its cap) | 12 | 1 with the cap, none without |
| X-centre (the large trapezoid) | 60 | 1 |
| Edge | 30 | 2 |
| Corner | 20 | 3 |

122 pieces on the surface; 180 stickers, 192 with the caps in. Each face shows 1 centre, 5 x-centres,
5 edge triangles and 5 corner tips. The planes also bound 63 cells that never reach the surface; all lie
within 0.58 of the centre, inside the hollow, so the model leaves them out. Every piece is one solid that
ends at the hollow's wall, so turns show no overlap and the inside can be seen through the holes.

The caps are a switch in the panel. A cap is part of its centre piece and only changes what you see.

## Moves

- `R` — the face layer, a fifth clockwise (`R'`, `R2`, `R2'`). It carries the face's centre and the five
  round it.
- `2R` — the middle layer of that axis, turned like `R`. It carries no centre. The real puzzle makes it by
  turning both face layers the other way.
- Brackets, `[X, Y]` commutators and `(…)n` repeats.

Face names are those of the Megaminx engines (U, F, R, BR, BL, L, D, DR, DBR, B, DBL, DL). Solved means any
of the 60 ways of holding the puzzle; without caps the centres show no colour and do not count.

## Scramble

60 random turns out of the 18 layers, never the same layer twice in a run about one axis. Every turn is
listed and played, and Undo walks back to solved.

Measured over 200 seeds (`tools/voidmasterpent/mixing.gen.ts`), percent:

| Turns | Pieces off home (centre / x-centre / edge / corner) | Stickers off | Neighbours still together | Largest intact chunk (worst) | Calmest side (worst) |
| --- | --- | --- | --- | --- | --- |
| 20 | 91 / 98 / 97 / 95 | 85 | 11 | 3.5 (7.4) | 34 (47) |
| 40 | 91 / 98 / 97 / 95 | 86 | 2.6 | 2.0 (4.1) | 30 (53) |
| 60 | 91 / 99 / 97 / 95 | 86 | 1.8 | 1.8 (4.1) | 30 (47) |
| 100 | 92 / 98 / 96 / 96 | 86 | 1.7 | 1.8 (3.3) | 30 (47) |

Everything is level from 60 turns on.

## Photo layover

`tools/voidmasterpent/outlines.gen.ts` writes the sticker outlines the meshes are built from;
`layover.py` projects them through a camera fitted to each photo and compares them with the photo's sticker
pixels on the faces in view. The camera is then nudged to the best Dice for each model, the wrong-depth
controls included, so they get the same chance. Sheets (`photo | render | blend | outlines`) and
difference maps are in `fit-out/voidmasterpent/`.

| Photo | Faces compared | Model `c = 0.106` | `c = 0.08` | `c = 0.135` | x-centre / edge / corner |
| --- | --- | --- | --- | --- | --- |
| `museum-4` (void, factory stickers) | 4 | **0.886** | 0.753 | 0.774 | 0.93 / 0.80 / 0.82 |
| `museum-6` (void, factory stickers) | front only | **0.882** | 0.772 | 0.757 | 0.92 / 0.84 / 0.79 |
| `museum-1` (solid, other sticker set) | 4 | 0.810 | 0.742 | 0.802 | 0.80 / 0.79 / 0.45 (centres 0.87) |

`museum-4` and `museum-6` were not used to choose `c`. `museum-6` is a dim photo with layers standing a
little out of line; no one camera lays the whole solid on it, so only its front face, which the camera does
fit, is compared (brightened `v → 2.2v + 10`). `museum-1` stays below 0.85 because its stickers are
visibly smaller than the factory ones (in particular the corner tips); the model follows the factory set.
There is no high-resolution photo of a stickered copy, so no layover was made on one.

## What is a guess, and known limits

- The hollow's size, the grooves, the counterbore and the cap seat are guesses. The real inside shows
  screws, plates and track parts that are not modelled.
- The pieces' hidden feet and the core are not modelled.
- With the caps in, a very faint line can show through a cap's sticker at the counterbore.
- No solver ladder.
