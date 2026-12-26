# LanLan Andromeda Cube: geometry, mechanics and verification

Tab: `?puzzle=lanlan-andromeda-cube`. Code: `src/andromeda/`. Tests: `tests/andromeda/`. Fit and
verification scripts: `tools/andromeda/`.

## The puzzle

Designed by David Pitcher and mass-produced by LanLan (the TwistyPuzzles museum dates the design to
2017). A 57 mm cube (one shop lists 58 mm) with 24 turning axes arranged with pentagonal
icositetrahedral symmetry. It is a jumbling puzzle: no turn returns it to cube shape by itself.
Colours are the standard scheme (white opposite yellow, green opposite blue, red opposite orange).

## Geometry

Half-edge of the cube = 1 unit = 28.5 mm. World axes: x = R, y = U, z = F.

| Quantity | Value |
|---|---|
| Axes | all 24 cube rotations of `normalize(1, 1/t, t)`, `t` = tribonacci constant 1.83929 (the snub cube; chiral, and not the mirror image) |
| Neighbouring axes | 5 per axis, 43.691° apart |
| Cut surfaces | spheres, centre `1.6834 × axis`, radius `0.9774` |
| Fixed core | modelled as a sphere of radius 0.69 (the pieces reach down to 0.706) |

A turn moves everything inside that axis's sphere. A ball is unchanged by rotation about its own
axis, so a turn can never collide part way: the only question is whether a piece lies across the
sphere when it starts.

### How the cuts were found

Six faces from two studio photos of a solved puzzle were warped face-on and averaged (with their four
quarter turns) into one groove map. Candidate surfaces were fitted to the groove centre lines by least
squares. Spheres left a median error of 2.06 px on an 800 px face (14 px = 1 mm); cones, cylinders and
the mirror-image axis set were much worse. A face-on video frame kept out of that fit gives a median
of 2.65 px.

## Pieces

116 moving pieces and the core; 192 stickers, 32 per face. The names are this project's own.

| Shape | Count | Stickers each | Per cap |
|---|---|---|---|
| corner | 8 | 3 | 1 |
| wing | 24 | 2 | 2 |
| midge | 12 | 2 | 1 |
| wedge | 24 | 2 | 3 |
| petal | 24 | 1 | 1 |
| leaf | 24 | 1 | 2 |

Each cap holds 10 pieces. The smallest sticker is a wedge's second face.

## Turns and stops

- An axis can turn when no piece straddles its sphere (tolerance 0.012 units: straddle depths are
  either about 0 or at least 0.03, apart from one 0.0076 near-miss).
- Stops are the angles where walls of the moving pieces line up with the neighbouring axes' spheres.
  From solved there are eight: 65.19, 99.25, 130.38, 164.44, 195.56, 229.62, 260.75 and 294.81°.

### Notation

PeteTheGeek196's, from their videos. An axis is a face and a quadrant of that face, written face first
and then up/down before front/back before left/right: `Ufr`, `Ful`, `Ruf`, `Bdr`, and so on.

| Move | Meaning |
|---|---|
| `Ufr` | clockwise (seen from outside) to stop 1 |
| `Ufr'` | anticlockwise to stop 1 |
| `Ufr2`, `Ufr3` | to stop 2 (130.38°), stop 3 (164.44°) |
| `Ufr*` | to the in-between stop (99.25°) |

Stop numbers count only the places where two or more neighbouring axes line up. That convention is
inferred from filmed sequences (it is the only one under which they all play); the in-between stop
has no number there, and `*` is this app's own mark for it.

### Sequences played as a test

| Source | Sequence | Result |
|---|---|---|
| Companion video | `(Ufl' Ful Ufl Ful') Ufr (Ful Ufl' Ful' Ufl) Ufr'` and three related forms | legal: cycles one corner and two wedges |
| Companion video | `[Ufl' Ful Ufl Ful'] X 2 Ufr [Ful Ufl' Ful' Ufl] X 2 Ufr'` and one related form | legal: twists two wedges |
| Solve video, 1st, 4th and 5th | `Ubl Fdl' Lub2 Luf3 Lub2' Ubl' Luf3' Fdl`; `Ubl2' Fdl3' (Ufl3 Ful2 Ufl3' Ful2') Fdl3 Ubl2`; `Bul' Ful' (Lub2 Ufl2 Lub2' Ufl2') Ful Bul` | legal, ends in cube shape |
| Solve video, 2nd | captioned `Bdr' Fur2 Rub3 Ruf3 Rub3' Bdr Ruf3 Fur2'` | plays only with the 4th move as `Ruf3'` |
| Solve video, 3rd | captioned `Bul2 Fdl' Luf3' Lub3' Luf3 Fdl Lub3 Bul2'` | plays only with the primes of moves 3 and 5 swapped |

Both captions have a stop-3 turn with the wrong prime; see "Algorithms that do not play as printed" below.

With the direction reversed (unprimed = anticlockwise) every one of them fails.

## Scrambling

Random turns do not scramble this puzzle. Each jumbling turn blocks neighbouring axes, so a random
walk stays where it started: 40 random turns used only 10 to 13 of the 24 axes.

`src/andromeda/scramble.ts` follows PeteTheGeek196, who scrambles it by hand in two parts (solve
video, 4:18 to 44:09, and the notes PDF linked in its description):

1. **Mixing** (496 turns). 62 three-piece cycles that end in cube shape: 24 petal cycles, 14 middle
   edge chunks, 24 corner chunks. Each is used forwards or backwards in one of the 24 cube
   rotations. A cube-shaped state has the same stops as the solved one, so these always play.
2. **Jumbling** (about 120 to 150 turns). Four swaps of three-colour with two-colour corners, twelve
   "down, down, up, up" commutators, each behind a setup turn that is then undone, and 40 loose turns
   that favour little-used axes and moving petals off their faces. At least 10 axes stay free.

The app lists and plays every turn: the mixing part quickly, then the jumbling.

Measured with `tools/andromeda/scramble_stats.gen.ts` over 8 seeds: all 24 axes used, 93 to 103 of
116 pieces displaced, 6 to 12 of the 24 one-sticker petals off their face, 10 axes free at the end.

### Algorithms that do not play as printed

Five of the six petal cycles in the notes stop at a blocked turn: after a stop-3 turn the neighbouring
axis is held by pieces reaching 4 to 5 mm across its cut, so this is no tolerance question. In each
one a stop-3 turn has its prime the wrong way round. The two stop-3 positions are only 31° apart
(164.44° and 195.56°), which makes the direction easy to mislabel.

| Cycle | As printed | Plays and gives the drawn cycle |
|---|---|---|
| U-L-F | `Ubl Fdl' Lub2 Luf3 Lub2' Ubl' Luf3' Fdl` | as printed |
| F-L-U | `Ubl Fdl' Luf3' Lub2 Luf3 Fdl Lub2' Ubl'` | `Ubl Fdl' Luf3 Lub2 Luf3' Fdl Lub2' Ubl'` |
| F-L-B | `Bul2 Fdl' Luf3' Lub3' Luf3 Fdl Lub3 Bul2'` | `Bul2 Fdl' Luf3 Lub3' Luf3' Fdl Lub3 Bul2'` |
| B-L-F | `Bul2 Fdl' Lub3 Luf3 Lub3' Bul2' Luf3' Fdl` | `Bul2 Fdl' Lub3' Luf3 Lub3 Bul2' Luf3' Fdl` |
| B-R-F | `Bdr' Fur2 Rub3 Ruf3 Rub3' Bdr Ruf3 Fur2'` | `Bdr' Fur2 Rub3 Ruf3' Rub3' Bdr Ruf3 Fur2'` |
| F-R-B | `Bdr' Fur2 Ruf3 Rub3 Ruf3' Fur2' Rub3' Bdr` | `Bdr' Fur2 Ruf3' Rub3 Ruf3 Fur2' Rub3' Bdr` |

Evidence: a search over all eight stop angles for every axis finds exactly one choice that plays for
each cycle (`tools/andromeda/diagnose.gen.ts`), and the corrected cycle moves the petals round the
three faces the notes draw, in their direction, all six times.

### Corner and parity sequences (pages 5 and 6 of the notes)

The four corner 3-cycles and both two-corner twists play as printed. The two parity fixes do not
(`tools/andromeda/rest.gen.ts`):

| Fix | First blocked move | Depth |
|---|---|---|
| 1 | move 6, `Ufl` (after `Ful2 Ufr3' Ful2' Ufr3 Ful'`) | a wedge, 4.1 mm |
| 2 | move 5, `Ufl2.5'` (after `Ufl Ful2' Ufl' Ful`) | a leaf, 5.8 mm |

No choice of primes (up to four flipped) or of the "2.5" angle plays either one. For fix 1, no legal
angle for any move ends in cube shape with petals moved. Forcing the blocked turns does not give the
swap either. The notes say fix 1 relies on "pushing past" bandaging, which the pCubes simulator does
not allow. In the solve video (from 2:06:30) the solver does not perform either written fix: the
parity is solved by hand, which is described as a little destructive. So these two are not explained:
they may need force on the real puzzle, or their notation may mean something this model does not.

### Check against the real puzzle

Footage of the F-L-B cycle in the solve video (13:20-13:50), where the printed 3rd move `Luf3'` is
the one the model contradicts. The camera was fitted to the grooves on the unmoved part of the cube
(`tools/andromeda/real.gen.ts`), then every legal turn was compared with the frame:

| Frame | Shows | Result |
|---|---|---|
| 13:42 | after `Bul2 Fdl'` | the model's drawing matches; sweeping the `Fdl` cap gives 292-294° (true value 294.8°) |
| 13:51 | after the 3rd move | `Luf3` 15.8% of samples wrong, `Luf3'` 23.6%; the cap sits at about 158° clockwise |

So the real puzzle was left at the stop the corrected form uses (the cap reads about 6° short of
164.44°), not at the printed one (195.56°), and the solver carried on with the sequence. The frames
show where the cap ended, not which way the hand turned it. The other four slips were not checked
against footage.

### Check against another simulator

zergosaur, whom the notes credit for several algorithms, filmed them in a different simulator with a
move counter. `tools/andromeda/match.gen.ts` fits the camera to the solved cube and finds, for every
frame, the legal turn of this model that best reproduces it. Over eight videos (64 turns) each frame
is reproduced with 0.7-12% of samples wrong. The last turn of the two scramble moves is not filmed; it
is the one that restores the cube shape. The videos only show turns that are allowed, so they cannot
show whether that simulator blocks everything this model blocks.

## Verification

### Face-on layover

`tools/andromeda/layover.py` lays the app's own sticker meshes over face-on views of the real puzzle,
allowing a small scale and shift. Output: `fit-out/andromeda/layover*.png` (photo, render, blend,
photo with outlines).

| View | Sticker Dice | Groove Dice | Median per-sticker IoU |
|---|---|---|---|
| studio 1, face z | 0.900 | 0.884 | 0.804 |
| studio 1, face x | 0.923 | 0.913 | 0.830 |
| studio 1, face y | 0.879 | 0.855 | 0.812 |
| studio 2, face z | 0.938 | 0.928 | 0.880 |
| studio 2, face x | 0.924 | 0.912 | 0.839 |
| studio 2, face y | 0.862 | 0.845 | 0.809 |
| video frame | 0.933 | 0.923 | 0.862 |
| **mean** | **0.908** | **0.894** | **0.834** |

The same grooves mirrored score about 0.49, so the alignment and handedness are not accidental.

Sticker margins (1.5 mm from the cuts, 1.0 mm from the cube's edge, 0.8 mm corners) were fitted to
all seven views (`fit_margins.py`). Refitted without the video frame, they come out the same except
the edge margin (1.15 mm), and that unseen frame scores 0.928. The smallest sticker gets a
proportionally smaller margin, as its measured area requires (`sticker_areas.py`).

### A turned puzzle

`tools/andromeda/oneturn.py` renders the model from the camera of a photo of the real puzzle with one
cap turned. The best match is the `Dfl` cap at 54° clockwise, where the cap's sticker outlines sit on
the real ones. The model's first stop is 65.19°, so the cap was most likely photographed mid-turn.
This checks which cap turned and which pieces move with it. It does not check the stop angles: those
rest on the axis geometry and on the filmed sequences playing legally.

### Automated tests

- Each shape is one connected solid without holes; the 116 pieces do not overlap.
- No overlap above 0.01 mm³ at rest or part way through turns in scrambled states, with a control
  showing that a forced blocked turn does get caught.
- Piece and sticker counts, turn legality, long random walks that undo to solved, notation, the
  sequences above, and the animator landing exactly on the engine's state.

## Limits

- The internal mechanism is not modelled; the core is a plain sphere.
- Dimensions come from photos. Treat the cut radius and sticker margins as good to a few tenths of a
  millimetre.
- The app has no solver.
- A scramble is not a uniformly random position, and nobody has published one for this puzzle.

## Sources

- TwistyPuzzles museum: https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=6104
- Shop listing and photos: https://www.ziicube.com/LL-Andromeda
- PeteTheGeek196, algorithms: https://www.youtube.com/watch?v=1NrKB7J1nro
- PeteTheGeek196, solve: https://www.youtube.com/watch?v=czzSlFUYP-M
- zergosaur, tutorial with scramble steps: https://www.youtube.com/watch?v=CsNMtwP0YDo
- PeteTheGeek196, notes (PDF): https://drive.google.com/file/d/1c93r6qJ3MWBqRtQdbAyxjWk7I67-W7F3/view
- Further viewing: https://www.youtube.com/watch?v=Dllo8LA5CzM,
  https://www.youtube.com/watch?v=R4sXXCMdpZk, https://www.youtube.com/watch?v=0e6Fa7yiBII

Reference photos are kept out of the repository (`dev-assets/andromeda/`).
