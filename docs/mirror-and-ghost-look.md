# The look of mirror and ghost puzzles

Every puzzle that is solved by its shape alone, a mirror, a ghost or a golden something, is black with silver stickers here, whatever the shop's photo shows. Colours would say nothing, and one look makes them a family.

| | |
| --- | --- |
| Colours, border, foil | `src/render/silver.ts` |
| Outline of the stickers | `src/render/fitted.ts` |
| Test | `tests/mirrorLook.test.ts` |

A spec asks for it with `colors: [SILVER]` and `look: silver(border)`. The border runs from the middle of a groove to the sticker.

## Stickers cut to the piece

A sticker's outline does not come from the puzzle's cuts. It is taken from the finished plastic: `addStickers` finds the part of a face that the rounded edges leave over and takes one margin off all round. So the border is even beside slanting cuts too, the sticker sits in the middle of its piece, and a pointed piece has a pointed sticker. The corners are rounded by 0.3 of the border and no more.

- **Flat faces:** the outline is offset exactly (Manifold's `CrossSection`).
- **Curved faces** (egg, pillow, barrel, heart, the Curvy Mirrors): the face is divided until the outline runs straight through every triangle, then cut along it. Where the engine can say how far a point is from the rounded edges (`edgeOf`), the outline follows that, and not the triangles, so it is smooth.
- **Small faces:** the margin shrinks to 0.7 and 0.45 before a face goes without a sticker.

The bandaged engine has only rectangular tiles, whose borders are even anyway. It shares the colours and the foil.

## What differs from the shop

- **Horror Mirrors (2×2, 3×3):** the real ones also have six colours that never agree with the shape, which gives them a second solution. In one colour only the solution by shape is left.
- **Golden Dodecahedron, Golden Egg:** gold in the shop.
- **Ninja Ghost Cube:** clear plastic in the shop.
- **YJ Inequilateral, MFJS Asymmetric, Penrose Mirror, Mirror Illusion, Ghost Crazy 3×3×2, Lee Ghost 4×4:** several colours in the shop.

The layovers and Dice values in the other notes were made with the colours of the photos, before this look.
