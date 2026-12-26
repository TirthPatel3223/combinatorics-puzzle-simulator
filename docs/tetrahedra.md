# Ten tetrahedra

One engine in `src/tetra/`. `specs.ts` describes the puzzles, `config.ts` holds every fitted number, `curved.ts` the
round-cut ones. Flat-cut puzzles are convex cells; round-cut pieces are exact solids (planes, balls, cones, cylinders,
lathed surfaces, gears) with rounded edges. A part turns when no piece lies across its cut.

| `?puzzle=` | What turns | Pieces / coloured faces |
| --- | --- | --- |
| `lee-pyraminx-2` | a Skewb inside a tetrahedron, solved with one half turned 90 degrees; jumbles | 14 / 28 |
| `limcube-trefoil-1`, `-2`, `-3` | corners by 120 and halves by 90 degrees; shape-shifts; 12 colours, by face, by corner | 52 / 72 |
| `mefferts-vulcano` | four layers on each of four axes, 120 degrees | 36 / 96 |
| `qiyi-duomo-cube` | four round corner cups, 120 degrees | 14 / 28 |
| `diansheng-carnation-tetrahedron` | corners by 60 degrees; three turned corners free a hidden face layer | 20 / 40 |
| `shengshou-q-platypus-3` | four columns by 60 and four face layers by 120 degrees | 56 / 80 |
| `heshu-gear-pyraminx` | corner layers by 120 degrees, with gears of 9, 6 and 15 teeth | 20 / 24 |

**Gears.** From Timur Evbatyrov's tutorial (building-geared3d.pdf, mail.twistypuzzles.com) and the TwistyPuzzles museum
(pkey 2259): while a layer turns 120 degrees its edges roll 5 of 6 teeth and the corner goes on by 8 of 9. Three turns bring
the shape back, 18 solve it.

## Photo layovers

`tools/tetra/export.gen.ts` writes the app's final meshes and `tools/tetra/layover.py` fits only a camera to each photo.
Dice compares coloured pixels; "wrong" is the same model with its cuts about 10% off. Groove is the median distance from the
photo's grooves to the model's seams, in % of the picture's width. For Carnation and Platypus Dice covers whole faces, so
only the groove column says anything about the cuts.

| Photo | Dice | Wrong | Groove | Wrong |
| --- | --- | --- | --- | --- |
| Lee, three photos | 0.970, 0.956, 0.958 | 0.862, 0.881, 0.862 | | |
| Trefoil V1, two photos | 0.908, 0.910 | 0.893, 0.896 | 0.66, 0.66 | 0.78, 0.78 |
| Trefoil V2, two photos | 0.952, 0.932 | 0.910, 0.901 | 0.31, 0.44 | 0.62, 0.78 |
| Trefoil V3, one photo | 0.907 | 0.881 | 0.34 | 0.56 |
| Vulcano, two photos | 0.858, 0.891 | 0.760, 0.792 | | |
| Magic Volcano, two photos | 0.848, 0.844 | 0.735, 0.724 | | |
| DuoMo, two photos | 0.953, 0.898 | 0.829, 0.864 | -, 0.56 | -, 1.03 |
| Carnation, two photos | 0.989, 0.985 | 0.989, 0.985 | 0.44, 0.87 | 1.41, 1.56 |
| Platypus V3, two photos | 0.970, 0.945 | 0.970, 0.944 | 0.56, 0.50 | 0.62, 1.25 |
| Gear Pyraminx (Meffert's, HeShu) | 0.906, 0.908 | 0.872, 0.870 | | |

## Guesses and limits

- Z Magic Volcano was a model of its own at first. It is the Vulcano in other colours and with other borders, so it was taken out; its old link opens the Vulcano. Its layover is kept above.
- Trefoil V3: only one solved photo was found. V1 to V3 share their geometry.
- Colours nobody photographed: DuoMo's bottom and left faces, the Gear Pyraminx's fourth colour (blue).
- Carnation's logos are not drawn. The Gear Pyraminx's gears follow the tutorial's numbers; its bare middle parts were not fitted.
- None of the ten has a solver ladder. The photos are not in the repository (`dev-assets/` is ignored).
