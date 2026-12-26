# Examinx, Zettaminx, Yottaminx, Ronnaminx and the 1×1 Megaminx

ShengShou's 11-, 13-, 15- and 17-layer Megaminxes and the one-piece novelty, all in `src/bigminx/`. Tests: `tests/bigminx/`.

| Puzzle (`?puzzle=`) | Layers | Edge | Tiles on a face | Tiles | Outer pieces | Source |
|---|---|---|---|---|---|---|
| `shengshou-examinx` | 11 | 62 mm | 151 | 1812 | 1502 | [TheCubicle](https://www.thecubicle.com/products/shengshou-examinx), CubeIn |
| `shengshou-zettaminx` | 13 | about 68 mm | 211 | 2532 | 2162 | [TheCubicle](https://www.thecubicle.com/products/shengshou-zettaminx), museum 10786 |
| `shengshou-yottaminx` | 15 | 75 mm | 281 | 3372 | 2942 | [TheCubicle](https://www.thecubicle.com/products/shengshou-yottaminx), CubeIn, museum 1185 (Matthew Bahner's, 2011) |
| `shengshou-ronnaminx` | 17 | about 85 mm | 361 | 4332 | 3842 | [TheCubicle](https://www.thecubicle.com/products/shengshou-ronnaminx) |
| `1x1-megaminx` | 1 | 14 mm | 1 | 12 | 1 | [TheCubicle](https://www.thecubicle.com/products/1x1-megaminx) |

## Model

- Cuts are planes parallel to the faces: a wider first row, then even steps (`cuts` in `specs.ts`). They never go below 1/φ = 0.618, where more pieces would appear.
- The faces are slightly domed, which bends the rows near the edges on the photos (`bulge`; `DOME_POWER` is the profile: hollow nowhere and nearly straight at the edges, so that two faces meet without a gap). `rows.py` finds the depths, and `lines.py` depths, bulge and camera together.
- Every layer turns in fifths and nothing blocks: face turns and slice turns. `3R` is the third layer of R.
- Tiles are drawn as instances of a few shapes, so that 4332 of them turn smoothly.
- Scrambles are 360 to 576 random turns with all layers weighed alike. Afterwards 90-91 % of the tiles are off their face and 1.5-1.9 % of neighbours are still together, which is what chance gives.
- The 1×1 has nothing to turn, so it has no scramble or undo.

## Layover of the final meshes

Same method as in [dodecahedra-27.md](dodecahedra-27.md#layover-of-the-final-meshes). They are stickerless, so Dice only compares the faces' colours; `match` is what tells right cuts from wrong ones (correlation of the model's seams with the photo's dark lines).

<!-- layover -->
| Puzzle | Photo | Dice | Match | Match, wrong cuts |
|---|---|---|---|---|
| shengshou-examinx | CubeIn exa-04 | 0.965 | 0.284 | 0.167 |
| shengshou-examinx | store shengshou-examinx/00 | 0.987 | 0.244 | 0.091 |
| shengshou-ronnaminx | store shengshou-ronnaminx/06 | 0.958 | 0.154 | 0.015 |
| shengshou-ronnaminx | store shengshou-ronnaminx/06 | 0.881 | 0.213 | 0.052 |
| shengshou-yottaminx | museum 01185-03 | 0.917 | 0.220 | 0.027 |
| shengshou-yottaminx | store shengshou-yottaminx/00 | 0.848 | -0.007 | 0.011 |
| shengshou-zettaminx | museum 10786-01 | 0.955 | 0.272 | 0.128 |
| shengshou-zettaminx | museum 10786-02 | 0.833 | 0.210 | 0.135 |
<!-- /layover -->

## Limits

- **Ronnaminx:** both scores pass, but the two views come from one and the same shop picture, so they are not independent photos.
- **Zettaminx:** only one of its two photos reaches 0.85 (0.955 and 0.833).
- **Yottaminx:** the weakest evidence of the four. The museum photo that passes (0.917) is Matthew Bahner's 15-layer puzzle of 2011, not ShengShou's. The shop photo of ShengShou's gives 0.848, and its seams do not tell the right row depths from the wrong ones.
- The four large ones were fitted on ShengShou's photos and TheCubicle's; each photo resolves the rows on two or three faces.
- The colours of the 1×1 are FangShi's LimCube set, as the shop says; which colour is opposite which is a guess for the faces its photo does not show.
- No solver ladder.
