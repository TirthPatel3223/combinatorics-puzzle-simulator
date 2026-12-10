# LanLan Mosaic Cube

`?puzzle=lanlan-mosaic-cube`. Also sold as the Curvy Mosaic Cube. Code in `src/mosaic/`, built on the
structure of Carl's Bubbloid 5×5×4 (`src/bubbloid/`): two cut depths per axis, piece membership by
balls, meshes by manifold booleans.

## Sources

- Puzzle Master listing (product photos of both opposite corners, ruler photo, 57 mm):
  <https://www.puzzlemaster.ca/browse/cubepuzzle/otherrubiks/12165-curvy-mosaic-cube-black-body>
- TheCubicle listing ("expanded corner twisting puzzle", curved design):
  <https://www.thecubicle.com/products/lanlan-mosaic-cube>
- djlhorsilver review, which compares it to higher-order Redi Cubes:
  <https://www.youtube.com/watch?v=27ZlMWRRxjE>

The photos are not in the repository (`dev-assets/mosaic/photos/` is ignored).

## Geometry

The cube is `[-1, 1]³`. Every corner vertex carries two cut spheres centred on the vertex itself, and
both turn 120° about that body diagonal.

| Cut | Radius | What it looks like on a face | Pieces turned |
| --- | --- | --- | --- |
| tip (`ufr`) | 1 | neighbouring tips touch at the edge midpoints | corner tip, 3 petals |
| deep (`UFR`) | √2 | face-diagonal opposites touch at the face centre | 11 |

The sphere cuts never block, so the puzzle is doctrinaire: it neither jumbles nor bandages.

| Piece | Count | Stickers |
| --- | --- | --- |
| corner tip | 8 | 3 |
| petal | 24 | 2 |
| edge diamond | 12 | 2 |
| corner shell (hidden, no sticker) | 8 | 0 |
| core | 1 | 0 |

52 moving pieces, 96 stickers (16 a face). Petals form two orbits of 12 and the diamonds one. The
group has 3⁸ · (12!/2)³ ≈ 9.0 × 10²⁸ positions (checked with a Schreier–Sims computation).

Colours are the Western scheme: white up, yellow down, green front, blue back, red right, orange left.

## Stickers

The margin is measured from the flat part of the plastic, past the rounded creases, so it reads the
same on every side: 1.2 mm of visible black around every sticker, 1 mm corner radius.
`tests/mosaic/mesh.test.ts` checks it on the built meshes.

## Fit and layover

`tools/mosaic/fit.py` first fitted one camera per photo together with the cut shape, free to move off
the values above. It returned a tip radius of 1.00 and a deep radius of 1.39–1.41, with the radii
centred on the vertex, and sticker margins within 0.05 mm of the design.

A cone about the body diagonal was tried as the other cut surface and rejected (sticker Dice 0.63–0.71):
its trace on a cube face is not the circle the photos show.

For the layover the shape is frozen at the app's values, only the cameras are fitted, and the app's
own meshes are rendered through them:

| Photo | Silhouette IoU | Sticker Dice | Corner / petal / edge Dice |
| --- | --- | --- | --- |
| red, blue, white corner | 0.977 | 0.926 | 0.956 / 0.911 / 0.922 |
| orange, yellow, green corner | 0.981 | 0.935 | 0.959 / 0.933 / 0.946 |
| TheCubicle (small, composite) | 0.942 | 0.889 | 0.925 / 0.864 / 0.897 |

The weakest single sticker is a petal seen at a grazing angle in the third photo (0.70).

```
python tools/mosaic/fit.py --cameras
npx vitest run -c tools/mosaic/vitest.config.ts render
python tools/mosaic/layover.py          # fit-out/mosaic/layover-sheet.png and layover-faces.png
npx vitest run -c tools/mosaic/vitest.config.ts favicon
```

## Scramble

120 random corner turns, never the same corner twice running, each one animated and listed.
`tools/mosaic/mixing.py` gives the distance from uniform of where three pieces of an orbit end up:

| Turns | Petals | Diamonds |
| --- | --- | --- |
| 20 | 20.6 % | 32.7 % |
| 50 | 1.46 % | 3.65 % |
| 100 | 0.02 % | 0.10 % |
| 150 | 0.00 % | 0.00 % |

## Assumptions and limits

- The inner shape of the mechanism is not visible in any source. The corner shells are modelled as
  separate unstickered pieces so that tip and deep turns leave no holes.
- The LanLan logo sticker on one corner of the real puzzle is not modelled.
