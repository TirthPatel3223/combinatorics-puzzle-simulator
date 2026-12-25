# MF8 Void Megaminx Pentultimate

A Pentultimate with a pentagonal hole through every face. Code: `src/voidpent/`, tests: `tests/voidpent/`,
tools: `tools/voidpent/`.

## Identity and sources

The museum and mf8 call it **Void Pentultimate**; "Void Megaminx Pentultimate" is TheCubicle's title for it.
mf8, designed by Mr. Fok, 2016, sold in black, white and transparent red.

- Twisty Puzzles museum, "Void Pentultimate", `museum_showitem.php?pkey=6000` (maker, designer, year, bodies;
  pictures `museum/large/06000-01..05.jpg`, one of them of the inside). Its "edge length 90 mm" must mean the
  puzzle's size: mf8 sells it in its 9 cm series.
- mf8's own shop, `shop.mf8-china.com` product 74: stickered face-on photos, with the round stickers inside.
- TheCubicle product page and photos: black and white bodies, the sticker sheet, weight 214 g.

## The true cuts

**Only the six Pentultimate cuts. There are no Megaminx cuts and no edge pieces**, whatever the shop's title
suggests. What settles it:

1. A perspective camera fitted to six photos, with a plain dodecahedron cut by six planes through its centre,
   puts every predicted line on a groove (median 0.3 to 0.5 px on the stickered photos) and leaves no groove
   unexplained (`fit-out/voidpent/camera-*.png`).
2. mf8's stickered photos, solved and scrambled, and the museum's copy (a different owner's stickering) all
   show six stickers on a face: one pentagonal ring and five triangles. The ring is never split.
3. The sticker sheet shows the same: one pentagon and five triangles per colour.
4. The museum lists it as a mass-produced hollow Pentultimate.

So: 12 centres (the rings) and 20 corners, 32 pieces, 72 face stickers. Every turn moves half the puzzle
(6 centres, 10 corners), in fifths. Nothing blocks. The hole's corners point at the middles of the face's
edges.

## The hollow and the stickers

Model units: the dodecahedron's inradius is 1 (45 mm). All values are in `src/voidpent/config.ts`.

| value | what | how it was found |
|---|---|---|
| `hole` 0.338 | inradius of the hole at the face (a face's inradius is 0.618) | corners of the holes back-projected from the white-body photo (0.28 to 0.36, mean 0.33); mf8 stickers end at 0.353, one border outside it |
| `wallSlope` 0.53 | walls lean in 28 degrees from the face's axis | shape of the round stickers on the front face's walls: short/long axis 0.45 to 0.50 in mf8's three photos, 0.48 to 0.51 in the model (`tools/voidpent/fit/dots.py`) |
| `cavity` 0.8 | radius of the ball the hollow is | **rough**: three back-projected inner corners of the white body gave 0.80 to 0.89; checked by eye with the overlay below |
| sticker border 0.36 mm on the flat | | ring sticker 0.353 to 0.482 and triangles 0.513 to 0.587 measured on rectified faces |
| `DOT` radius 0.105, depth 0.118 | the wall stickers, centred on the wall | the dots on the front face of the mf8 photos (they read about 4% wider than the model's) |

`tools/voidpent/fit/hollow.py` draws the model's mouths, wall creases and inner lips over TheCubicle's white
body (`fit-out/voidpent/hollow-cubicle-white.png`); by eye they land on the real ones.

The inner surface of the real puzzle carries screws and the mechanism's rails; the model has a smooth ball
surface there. **That is a simplification.**

## Colours and the dots

The mf8 twelve colours in the arrangement of the Sunminx (`src/sunminx/config.ts`). Checked on mf8's photos:
round white the ring order reads red, green, purple, yellow, blue clockwise, and the five wall dots inside the
light green face read gray, pink, blue, yellow, orange, which are that face's neighbours in the right order.

mf8's own stickering puts a round dot on each of the five walls of every hole, in the colour of the
neighbouring face the wall looks towards. They make the twist of a centre visible (a supercube). A panel
switch hides them, and then centre twists neither show nor count. Whether every retail sticker set has the
dots is **not confirmed**: they are on mf8's shop photos, not on the museum's copy, and too small to make out
on TheCubicle's photo of the sticker sheet.

## Moves, notation, solved

`U F R BR BL L D DR DBR B DBL DL` (the Megaminx's names), a fifth clockwise seen from that face, with `'`,
`2`, `(...)3` and `[X, Y]`. A turn moves the whole half on that face's side. Turning a face is the same as
turning the opposite half the other way and then the whole puzzle, so `U D'` is a whole-puzzle turn and
"solved" is judged over all 60 ways of holding it.

Panel examples, found with `tools/voidpent/search.gen.ts` and checked in the tests: `[U2, B2]3` changes four
corners only, `[[R, L'], B]` seven corners only.

## Scramble

30 random face turns, listed and played from solved; no two turns running about one axis (opposite faces
count as one axis). Doctrinaire, so no algorithms are needed. Over 400 seeds (`tools/voidpent/mixing.gen.ts`):

| turns | pieces off home | centre-corner pairs together | corner-corner | largest chunk (mean, max) | calmest side (mean, min) |
|---|---|---|---|---|---|
| 8 | 0.862 | 0.196 | 0.045 | 3.9, 9 | 0.49, 0.17 |
| 12 | 0.896 | 0.094 | 0.023 | 2.8, 6 | 0.56, 0.33 |
| 20 | 0.918 | 0.033 | 0.016 | 2.1, 5 | 0.61, 0.33 |
| 30 | 0.923 | 0.018 | 0.016 | 1.9, 3 | 0.62, 0.17 |
| 200 | 0.924 | 0.018 | 0.017 | 1.9, 3 | 0.62, 0.17 |

## Layover

```
python tools/voidpent/fit/camera.py
npx vitest run -c tools/voidpent/vitest.config.ts export
python tools/voidpent/fit/layover.py
```

No straight-on orthographic photo exists, so the final meshes are drawn through a perspective camera fitted to
each photo (cuts and edges only). Both pictures are reduced to bright (sticker, or background through a hole)
and dark (black plastic); the photo's mask is a brightness threshold. Sheets:
`fit-out/voidpent/layover-<photo>.png` (photo, model, difference, photo with the model's sticker outlines).

| photo | used to size stickers and hole | Dice | IoU | wrong model* | ring | triangles | dots | see-through |
|---|---|---|---|---|---|---|---|---|
| mf8 shop, white face-on | yes | 0.913 | 0.841 | 0.800 | 0.935 | 0.903 | 0.845 | 0.964 |
| mf8 shop, gray face-on | yes | 0.895 | 0.810 | 0.793 | 0.911 | 0.889 | 0.819 | 0.970 |
| mf8 shop, green, scrambled | **no** | 0.910 | 0.835 | 0.806 | 0.927 | 0.901 | 0.865 | 0.942 |
| museum 06000-02 | **no** | 0.854 | 0.745 | 0.762 | 0.834 | 0.870 | - | 0.918 |
| museum 06000-03 | **no** | 0.857 | 0.750 | 0.765 | 0.853 | 0.858 | - | 0.886 |

\* rings 10% larger, triangles 10% smaller, dots 25% larger.

The museum copy's rings reach slightly less far into the holes than the model's (and mf8's): a different
sticker set. The photos are small (350 to 580 px), so a sticker edge is only good to about a pixel.

## Known limits

- The inside of the pieces is a smooth ball surface; screws and rails are not modelled.
- TheCubicle's "Primary" (cream) body is not offered; the model is the black one.
- No solver ladder.
