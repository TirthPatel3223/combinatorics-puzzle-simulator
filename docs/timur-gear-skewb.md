# Timur Gear Skewb (Skewb des Soleils)

Route: `?puzzle=timur-gear-skewb`. Code: `src/timurgearskewb/`. Tools: `tools/timur-gear-skewb/`.

## Identity and sources

- Designed by Timur Evbatyrov, made by Calvin's Puzzle. 2013 prototype ("Skewb des Soleils"), 2015 mass-produced as "Timur Gear Skewb". 51 mm.
- Museum entry pkey 3918 (twistypuzzles.com/app/museum/museum_showitem.php?pkey=3918). Not museum 5496 ("Timur Gear Skewb Extreme"), which is the Gear Compy Cube.
- Designer video `OheRIOx8Yhk` (Feb 2013): "Gear Halpern-Meier Tetrahedron in a cubic form". Only four corners are geared. A clockwise corner turn turns the geared corner one tooth anticlockwise; the same turn six times restores the puzzle and after three the gears are placed correctly but the corner is flipped.
- martywolfman tutorial `_ZJnndwwO9Y` and review `uD231VzNgMA`: each geared corner is one piece with 3 two-colour edge tabs; small triangles at the suns' edges are fused to the suns; plain corners permute and orient like Skewb corners (1, 0, 2 or 4 right, never 3); a tooth can be skipped when the gears are badly aligned.
- RedKB `o1zZDdXlCss`: turn by spinning a corner or by twisting the three stationary corners; the gears spin without the pieces moving.
- Photos: museum 3918 (tp01-08) and the Cubicle shop pictures, in the git-ignored `dev-assets/timur-gear-skewb/photos/`.

## Settled versus guessed

Settled: a Skewb engine (four diagonal planes, 14 pieces: 6 sun centres + 8 corners, no fixed core); 4 geared corners on one tetrad; 11 stickers per face, 66 in all (1 star, 2 plain-corner stickers, 2 cap triangles, 2 small blocks, 4 edge-tab stickers); the suns of the turning half and the geared corner's cap move with every turn.

Guessed (recorded in `config.ts`): colour scheme (U red, D orange, F green, B blue, R yellow, L white); which tetrad is geared (UFL, UBR, DFR, DBL); the cap's gear ratio (6 teeth, 60 degrees per turn, which gives period 6 and "flipped at 3"; 60/180/300 are not excluded by anything found); the suns' ratio (8 teeth, one tooth per turn, from the tooth counts; its only visible effect is the animation, since the star has 8-fold symmetry); the odd-step look of the cap (it sticks out of the cube); the sizes of the edge tabs, cap and blocks; the floor depth.

## Fitted values

Sun star: not traced but fitted: a centre disc plus 8 identical spokes (tapered neck, round head) with a fillet, optimised by Nelder-Mead against the rectified, symmetrised photo consensus (`fit_star.py`, Dice 0.979 against that mask). Plain-corner sticker: traced from the same consensus, smoothed (Fourier low-pass), mirror-symmetric. Both live in `outlines.ts` (generated). The layout numbers (`LAYOUT` in `config.ts`) were fitted by pattern search on the layover (`fit_shape.gen.ts`).

## Moves and scramble

Notation: the eight corner names (UFR UFL UBL UBR DFR DFL DBL DBR), `'` for anticlockwise, `(...)n`, `[X,Y]`. Each move turns the half of the cube that holds the corner by 120 degrees; the geared piece on that diagonal gains one gear step and the three suns of the turned half turn one tooth. Turning either end of a diagonal is the same puzzle up to holding (tested). The scramble is 24 random corner turns (never the same diagonal twice in a row); `mixing.gen.ts` shows that 6 turns already put 78% of the cells off home and 24 turns put 82% of the gears out of line (the maximum is 5/6).

## Layover (Dice of sticker masks, photo against the rendered model)

| Photo | Role | Stickers Dice | Silhouette Dice | star | corner | cap | edge tab | block |
|---|---|---|---|---|---|---|---|---|
| tp01 | fit | 0.857 | 0.976 | 0.92 | 0.84 | 0.74 | 0.66 | 0.67 |
| tp02 | fit | 0.856 | 0.976 | 0.91 | 0.88 | 0.72 | 0.62 | 0.50 |
| shop1 | held out | 0.799 | 0.944 | 0.91 | 0.84 | 0.76 | 0.62 | 0.51 |

A deliberately wrong model (star 8% larger, corner sticker 12% smaller) scores 0.823 / 0.802 / 0.759, so the check does discriminate. Sheets: `fit-out/timur-gear-skewb/layover_sheet.png` (git-ignored).

## Known limits

- The held-out photo is below 0.85 (0.799) and the photos are 350 px; the small tabs, blocks and caps are the weakest families.
- The suns spin in the animation only; mid-turn, a spinning star is not checked for overlap (the overlap tests cover the pieces and the cap at rest and mid-turn).
- No video frame clearly shows the gears moving, so the sun/cap spin ratio is derived, not measured.
