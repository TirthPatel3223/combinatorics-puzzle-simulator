# MF8 Heaven's Eyes

The pieces of the Sunminx on another core: a rhombic dodecahedron whose twelve faces turn in steps of
36°. The engine is shared with its two relatives, the Big Dipper and the Cullinan Cube
(`src/sunfamily/`); this page describes both the engine and this puzzle. The spec of the puzzle is
`src/sunfamily/specs/heavens-eyes.ts`.

## Identity and sources

mf8, 2018, designed by Mr. Fok. 145 mm across the corners, 120 mm across the faces. Also sold as
"Skyeyeminx"; the article below calls it Sky Eyes.

| What | Source |
| --- | --- |
| Identity, size, eight photos, colour net (picture 8) | TwistyPuzzles museum, pkey 6706, `twistypuzzles.com/museum/large/06706-0k.jpg` |
| Geometry, piece counts (table 2), layout of the rims (figure 13), studio photo (figure 2) | Popa, "Discover and Design Sun Twisty Puzzles" (`dev-assets/dodeca9/SunTwistyPuzzles.pdf`) |
| Two studio photos, black and white body | <https://www.thecubicle.com>, product page |
| Colours confirmed | "MF8 HEAVEN'S EYES (SKYEYEMINX) \| UNBOXING ZCUBE", youtube ozsD6j43q00; disassembly TXOsMq88XiY (preview frames) |
| Kites put in at random by the factory | PeteTheGeek196, "Heaven's Eyes Update", youtube FBPiSh9WpOY |

## The solid

Twelve rhombi. Eight corners where three faces meet are ordinary three-colour corners. At the six
corners where four faces meet there are four such corner pieces each; their third stickers slope inwards
and make a small hollow pyramid in one colour. A corner piece there is the ordinary corner piece, so
the depth of the pyramid follows from the Sunminx and was not fitted.

| Pieces | Number | Stickers |
| --- | --- | --- |
| Centres | 12 | 12 |
| Petals (small kites beside the centre) | 120 | 120 |
| Rays (`kite` in the code), 60 left and 60 right | 120 | 120 |
| Edges | 24 | 48 |
| Three-colour corners, 24 of them in the pyramids | 32 | 96 |
| **Total** | **308** | **396** |

The counts are those of the article. The model also has 168 small hidden pieces.

## Colours

UF white, UR red, UB yellow, UL purple, FR light green, FL light blue, BR blue, BL dark green, DF cream,
DR pink, DB grey, DL orange. Pyramids: top light blue, front orange, right white, back pink, left
yellow, bottom light green. From the museum's net; the shop photo, the museum's photos and the unboxing
agree. (In the shop photo the yellow face looks cream, probably from the light.) The hex values were
chosen by eye. The mf8 logo on the white centre is left out.

## Moves

Faces are named like the edges of a cube. `UR+` is 36° clockwise seen from outside, `UR` 72°, `UR3+`
108°, `UR2` 144°, `UR5+` 180°; `-` or `'` turns back; `(...)3` repeats and `[X, Y]` is X Y X' Y'. The panel's
buttons turn by 36°, 72° or 180°.

Only 180° keeps the outline here, because the rim has edges at slots 0, 3, 5 and 8. A face is blocked
while a piece lies across its cut: after `UR+ UF+`, UR and FR cannot turn.

## The misfit, and how the model treats it

The mechanism wants ten equal slots of 36° around every face. Two neighbours of a Sunminx face are 72°
apart; on a rhombic dodecahedron they are 70.53° or 109.47° apart instead of 72° or 108°, and the
face axes are 60° apart, not 63.43°. The real puzzle takes this up in its joints. In the model:

- **Every rule is exact.** Each face has a chart in which it is the top face of a Sunminx, with its
  neighbours at whole slots (`geometry.ts`; the real neighbours are 0.74° off). A piece's place is a
  face that holds it and an exact rotation in that face's chart (`state.ts`). A turn is a whole number
  of slots, so ten 36° turns are the identity and nothing adds up over a long scramble.
- **What blocks is what would block on the Sunminx**: the same balls and the same tolerance
  (`STRADDLE_TOL` in `src/sunminx/config.ts`).
- **Only the drawing meets the misfit.** A piece is drawn at the average of the places that the faces
  holding it give it, or, if a sticker lies flush with some of them, of those alone. After a scramble
  half the pieces are within 1.8° of what any one of their faces wants, and none is more than 3.7° off. A turn
  goes through its places at every 36° stop, the difference spread evenly between them.
- **Overlap is invisible.** Solved 0 mm³; after `UR+ UF` 23 mm³ in all, 0.07 mm thick at most; two whole
  scrambles at most 0.29 mm (`tools/sunfamily/overlap.gen.ts`, `tests/sunfamily/mesh.test.ts`).

## Cuts

Pieces, cuts and stickers are the Sunminx's, unchanged (`docs/mf8-sunminx.md`): balls 2.65 inradii out,
cut depth 0.51. Nothing was refitted. The faces are 58.9 mm from the middle (the real puzzle: 60) and the
model is about 144 mm across the corners (145).

## Bandaging by the kites

At a pyramid a ray can be put in with either hand. A ray of the wrong hand looks right but lies across
the neighbour's cut after some of its turns, and so blocks. The factory puts them in at random, says
PeteTheGeek196. The model alternates the hands (a **guess** at the intended assembly) so that none blocks;
`clusterKites` in the spec can choose otherwise.

## Scramble

`src/sunfamily/scramble.ts`, built in a Web Worker with the next one made ahead. All turns are real, from
solved, listed and played, and undo goes back through them to solved.

1. `parting.ts` looks for short algorithms (X Y, X Y X', X Y X' Y') that part solved neighbours, 200 turns.
   Three searches; the best is kept.
2. The jumbling walk shared by all jumbling puzzles (`docs/jumbling-scrambles.md`), 12 to 20 turns.

`MODEL=heavens-eyes npx vitest run -c tools/sunfamily/vitest.config.ts tools/sunfamily/mixing --disableConsoleIntercept`,
ten seeds, 212-221 turns, 0.7 s to build (the slowest of 20 seeds 0.8 s, in node):

| Measure | Result |
| --- | --- |
| Largest block still whole | median 2%, worst 3% |
| Stickers gone from the calmest face | 22.9 on average, at least 20 |
| Pieces out of place | edges 100%; corners 99%; rays 92%; shallow petals 92%; deep petals 47% |
| Faces free at the end | 4.2 on average, at least 4 |

| Solved neighbours still together | Heaven's Eyes | worst seed | earlier scramble¹ | Sunminx² |
| --- | --- | --- | --- | --- |
| centre-petal | 28% | 33% | 25% | 25% |
| petal-ray | 24% | 29% | 27% | 29% |
| edge-ray | **32%** | 35% | 47% | 50% |
| corner-ray | 1% | 3% | 4% | 5% |
| corner-edge | 0% | 2% | 1% | |
| corner-corner | 1% | 4% | 2% | |

¹ Algorithms that part most neighbours of any kind, then random phrases, 138-159 turns. ² The shipped
Sunminx scramble, 150 turns, measured by `tools/sunfamily/sunminx.gen.ts`.

**Why edges and rays hold together.** An edge has two rays on each of its two faces. The cut of a
neighbour runs between an edge and a ray only while the ray's sticker lies flush with a face that can
turn. Once the edge has left for a place where one of its faces is folded in, the two rays there stay
with it until it comes back. Random turns do this to nearly every edge: after 1000 of them 42% of the pairs
were still together. It is not a hard limit: any pair can be parted from solved in two turns, and the search, which
charges extra for a stuck pair, gets lower. It levels off, though:

| Turns of the search (10 seeds) | edge-ray | centre-petal | petal-ray | deep petals out of place |
| --- | --- | --- | --- | --- |
| 60 | 58% | 44% | 43% | 25% |
| 120 | 37% | 35% | 31% | 36% |
| **200** | **32%** | **28%** | **24%** | **47%** |
| 300 | 32% | 22% | 21% | 55% |
| 600 | 32% | 15% | 18% | 64% |

The price is that the deep petals are mixed a little less than by the earlier scramble (47% out of place
against 59%).

So about a third is what this search reaches; a cleverer one might go lower. No edge keeps all four of its
rays, so an edge travels with at most a few of them.

## Photo layover

`tools/sunfamily/layover.py` lays the app's own sticker meshes over a photo. Only the camera is fitted
(position, direction, focal length, lens centre), to the middles of the stickers. Dice of the sticker
masks:

| Photo | Seen³ | All | Centres | Petals | Rays | Edges | Corners | Pyramids | Wrong cut depth (0.45) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Shop photo (TheCubicle) | **0.926** | 0.878 | 0.977 | 0.742 | 0.927 | 0.909 | 0.913 | 0.851 | 0.739 |
| Article, figure 2 | **0.915** | 0.890 | 0.967 | 0.728 | 0.904 | 0.905 | 0.904 | 0.867 | 0.730 |
| Museum, picture 1 | **0.891** | 0.885 | 0.978 | 0.760 | 0.915 | 0.808 | 0.868 | 0.642 | 0.731 |
| Museum, picture 2, after `UL- DL+` | **0.906** | 0.854 | 0.975 | 0.731 | 0.911 | 0.876 | 0.891 | 0.840 | 0.753 |

³ Without faces seen almost edge-on. The fourth photo shows two layers turned by 36°: the model turned
the same way has the same outline and the same colours on the layer. The museum's photos are only about 350
pixels wide.

Sheets: `fit-out/sunfamily/heavens-eyes/layover-<photo>.png` (photo, outlines, difference, render).

```
MODEL=heavens-eyes npx vitest run -c tools/sunfamily/vitest.config.ts tools/sunfamily/export
python tools/sunfamily/layover.py heavens-eyes
```

## Guesses and limits

- The hands of the rays at the pyramids, and the hex values of the colours.
- The inside is not modelled on the real mechanism: hidden pieces follow from the cuts, and never block.
- The real puzzle's looseness may let through, or stop, a turn that the exact rule decides otherwise.
- No solver ladder.
