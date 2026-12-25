# MF8 Cullinan Cube

mf8's jumbling face-turning puzzle with twelve faces, designed by Mr. Fok, first shown as the "Sun Jumblix".
It is a relative of the [MF8 Sunminx](mf8-sunminx.md), the Heaven's Eyes and the Big Dipper: the same pieces on
another core. The solid is a five-sided double pyramid with its tips cut off. This model is the black,
stickered version. It shares its engine, `src/sunfamily/`, with the Heaven's Eyes and the Big Dipper;
[mf8-heavens-eyes.md](mf8-heavens-eyes.md) describes that engine. Only `src/sunfamily/specs/cullinan.ts` is its own.

## Sources

| What | Where |
| --- | --- |
| Identity, designer, first name, size 145 mm, weight 700 g with the box, colour net (image 4) | TwistyPuzzles museum, https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=8411 |
| Piece counts, the theory of the family | Alexandru Popa, "Discover and Design Sun Twisty Puzzles" (table 2, figures 2, 9, 12, 13) |
| Solved puzzle from five sides, black; two more in white plastic; "2 pentagon faces and 10 trapezoid faces" | CubeIn, https://cubein.cn/products/mf8-the-cullinan-cube-puzzle |
| Solved puzzle, another copy | TheCubicle, https://www.thecubicle.com/products/mf8-cullinan-cube |
| How it turns, blocking, the hand of the loose kites, an algorithm | PeteTheGeek196, "Cullinan Cube Unboxing and Impressions", 20 December 2019, https://www.youtube.com/watch?v=FVNqctLYZSQ (transcript, and stills at 12:37 and 27:42) |

The museum gives 2020 as the year. The video shows a copy that was sold by December 2019, so the app says 2019.

## What it is

Twelve faces turn in steps of 36°. Top (white) and bottom (yellow) are regular pentagons that look just like
Sunminx faces. The ten side faces are the upper and lower halves of a five-sided double pyramid, mirror images of
each other across the equator. Around each face are ten places, 36° apart:

- on a pentagon, edge and corner in turn (5 + 5);
- on a side face 4 edges and 6 corners: edge, corner, edge, corner, corner, edge, corner, corner, edge, corner.

Where four side faces meet on the equator, four ordinary three-colour corner pieces stand together. Their third
stickers slope inwards and make a **sunken square** (a shallow inverted pyramid) in the colour of a face on the far
side. There are five of these, two on each side face, next to each other.

| Pieces | Count | Stickers |
| --- | --- | --- |
| centres | 12 | 12 |
| corners (10 ordinary, 20 in the sunken squares) | 30 | 90 |
| edges | 25 | 50 |
| kites (the article's petals) | 120 | 120 |
| slivers (the article's rays) | 120 | 120 |
| **all** | **307** | **392** |

The model also has 175 small hidden pieces.

**Colours.** From above white, counterclockwise: light green, orange, light blue, cream, pink. Below them, in the same
order: blue, grey, purple, dark green, red. Yellow is opposite white. The sunken squares: pink between
green, orange, blue and grey; then, going the same way round, green, orange, light blue, cream. The museum's net
says so and the CubeIn photos show all twelve faces and four of the squares; the arrangement is not mirrored.

## Geometry

The pieces are the Sunminx's own shapes and stickers. Only the core differs.

| Value | Used | How it was fitted |
| --- | --- | --- |
| lean of the side faces from vertical | 30° | grooves of the five CubeIn photos: 29.8° (`fit_arcs.py`); the app's stickers on the same photos: 29.89 ± 0.05° (`fit_spec.py`, 663 stickers) |
| distance of a side face | 1.0578 | not fitted: the distance at which neighbouring pieces meet. The photos say 1.057 |
| distance of a pentagon | 1.0705 | the same rule; the photos say 1.075 |

(Unit: the Sunminx's inscribed sphere, 1 = 55 mm there. The ± is the scatter of the fit only.) At 30° a pentagon
and a side face, and an upper and a lower side face, have axes exactly 60° apart, as on the Heaven's Eyes and the Big
Dipper; two side faces next to each other are 61.2° apart. The article instead lists the angles of a regular
dodecahedron for the Cullinan (a lean of 26.6°). The photos rule that out: with the lean held at 28° the grooves already
fit clearly worse (cost 11 200 against 9 700).

The Sunminx's pieces need 63.4° and neighbours at exact multiples of 36° around a face. Here a side face's
neighbours are up to 1.7° off, so the pieces do not fit perfectly; the real puzzle takes this up in its joints. The
model does all its logic in exact multiples of 36° and lets each piece settle into its real place when drawn.

## Moves and notation

Seen with white on top and light green in front, the upper side faces are F R BR BL L and the lower ones, straight below them,
DF DR DBR DBL DL; the pentagons are U and D. Turns are clockwise seen from outside.

| Written | Turn |
| --- | --- |
| `R+` / `R-` | 36° / back |
| `R` / `R'` | 72° / back |
| `R3+` / `R3-` | 108° / back |
| `R2` / `R2'` | 144° / back |
| `R5+` | 180° |

A face cannot turn while a piece lies across its cut. The reviewer's triple commutator of two neighbouring faces,
which swaps two corners and the middles of two edges (14:03 in the video), does that here too: `(F DF F' DF')3`.

**Kites have a hand.** Two of the four kites of an edge are left-handed and two right-handed. They look alike and
fit into each other's places, but a kite of the wrong hand blocks turns ("bandaging" in the reviews).
The model does this too, since the two hands are different solids. At the sunken squares either hand fits. On the
reviewer's copy both such kites are of one hand on every face around white and of the other on every face around yellow, and the model
follows that.

## Scramble

Shared with the other two puzzles (`src/sunfamily/scramble.ts`): short algorithms of two neighbouring faces chosen to
separate solved neighbours, Sunminx-like phrases, then the jumbling walk. Every turn is listed and played.
`tools/sunfamily/mixing.gen.ts`, 10 seeds, 131-147 turns, 0.5 s to build:

| Measure | Result |
| --- | --- |
| largest block still in one piece | median 2%, worst 3% |
| calmest side: stickers that have left it | 23 on average, never under 20 |
| faces that can still turn | 4.4 on average, at least 4 |
| pieces out of place | corners 99%, edges 99%, kites 93%, slivers 83% (shallow) and 62% (deep) |
| solved neighbours still together | centre-sliver 23%, kite-sliver 25%, edge-kite 48%, corner-kite 2%, corner-edge 0%, corner-corner 1% |

No edge keeps all four of its kites. The edge-kite share stays near a half: a kite can only leave its edge while the edge is in a
place of the solved shape.

## Photo layover

`tools/sunfamily/layover.py` draws the app's own sticker meshes through a camera fitted to each photo and
compares sticker pixels (Dice). No photo is straight face-on, so the whole visible puzzle is compared, over stickers seen at less than
65° from straight on ("seen") and over everything. The first five photos were used to fit the lean; the last four were not.

| Photo | Seen | Everything | Centre | Sliver | Kite | Edge | Corner | Wrong model (cuts at 0.45) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CubeIn, light blue in front | 0.896 | 0.849 | 0.977 | 0.714 | 0.877 | 0.830 | 0.850 | 0.708 |
| CubeIn, white | 0.904 | 0.881 | 0.925 | 0.687 | 0.895 | 0.897 | 0.909 | 0.729 |
| CubeIn, dark green and purple | 0.906 | 0.872 | 0.971 | 0.698 | 0.887 | 0.870 | 0.902 | 0.736 |
| CubeIn, grey | 0.906 | 0.866 | 0.971 | 0.679 | 0.896 | 0.876 | 0.891 | 0.736 |
| CubeIn, yellow | 0.923 | 0.888 | 0.957 | 0.659 | 0.913 | 0.916 | 0.920 | 0.738 |
| TheCubicle, white | 0.885 | 0.858 | 0.955 | 0.646 | 0.854 | 0.863 | 0.867 | 0.744 |
| museum 1 | 0.931 | 0.900 | 0.965 | 0.769 | 0.928 | 0.913 | 0.923 | 0.776 |
| museum 2 | 0.914 | 0.910 | 0.966 | 0.726 | 0.918 | 0.887 | 0.895 | 0.765 |
| museum 3 | 0.926 | 0.862 | 0.989 | 0.793 | 0.924 | 0.873 | 0.887 | 0.740 |

The slivers are only 3-4 mm across, so a shift of half a millimetre costs them a lot. Sheets:
`fit-out/sunfamily/cullinan/layover-<photo>.png`.

```
MODEL=cullinan npx vitest run -c tools/sunfamily/vitest.config.ts tools/sunfamily/export
python tools/sunfamily/layover.py cullinan
python tools/sunfamily/cullinan/fit_solid.py
python tools/sunfamily/cullinan/fit_arcs.py
python tools/sunfamily/cullinan/fit_spec.py
MODEL=cullinan npx vitest run -c tools/sunfamily/vitest.config.ts tools/sunfamily/mixing --disableConsoleIntercept
MODEL=cullinan npx vitest run -c tools/sunfamily/vitest.config.ts tools/sunfamily/favicon
MODEL=cullinan npx vitest run -c tools/sunfamily/vitest.config.ts tools/sunfamily/overlap --disableConsoleIntercept
```

The photos are in the gitignored `dev-assets/dodeca9/mf8-cullinan-cube/photos/`.

## Guesses and limits

- Which hand the loose kites around white have is a guess. The video only shows that they are all alike, and opposite to those
  around yellow.
- That the pieces are exactly the Sunminx's is taken from the article and the layover. Nobody measured both.
- The inside is not photographed. The hidden pieces and the core follow from the cut model.
- Neighbouring pieces overlap slightly in places, because the angles are not ideal: at most 0.26 mm after a 36° turn
  and up to 0.8 mm for a moment in the middle of a 144° turn (`tools/sunfamily/overlap.gen.ts`).
- The mf8 logo on the white centre is left out.
- There is no solver ladder.
