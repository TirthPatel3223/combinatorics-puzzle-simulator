# MF8 Skewby Copter Plus: research notes

Built from the [MF8 Twins Skewb](mf8-twins-skewb.md) model: the Twins Cube is this puzzle plus one more cut.

## Identity

| | |
|---|---|
| Designer / maker | Diogo Sousa / mf8, 2017 (Schwandtner's history list) |
| Size | 62 mm |
| Family | Curvy Copter Plus edges + Skewb halves, redesigned so nothing overhangs |

Sources: [Puzzlemad review](https://www.puzzlemad.co.uk/2019/07/mf8-takes-it-to-maxor-is-it-plus.html) (no overhang bandaging; half skewb turns still leave the edges turning; photos used for the layover), [TheCubicle listing](https://www.thecubicle.com/products/mf8-skewby-copter-plus), Kevin Sadler's scramble video (see the Twins notes).

## Model

Same cuts as the Twins Skewb (12 edge cones at 45°, 4 skewb planes, 24 X cones), **without the twins plane**. So the middle piece of each edge face is one whole piece:

| Piece | Count | Stickers |
|---|---|---|
| corner | 8 | 3 |
| outer / inner petal, triangle | 24 each | 1 |
| edge tip | 24 | 2 |
| middle | 24 | 1 |

128 pieces, 28 stickers per face. Edge stops: 70.53°, 109.47°, 180° only. The 54.74° stop of the Twins Skewb does not exist because the whole middle piece lies across the skewb cut. A skewb half still stops at 60° and leaves its six edges free.

## Scramble

Every turn is played and listed: 24 flush turns, 8 cube-keeping jumble algorithms in random orientations, then middle turns and random stops that keep at least 6 turns free. Text can be pasted back in.

## Verification

`tools/skewby-copter/render.gen.ts` + `layover.py` lay the app's face-on render over the top face of the Puzzlemad solved photo (aligned with the straight cuts only): sticker Dice **0.92**. The side faces of that photo are too foreshortened to score (0.63–0.66); they are not evidence. Only oblique photos of this puzzle were found, no face-on one.

## Limits

Core radius, face-centre sliver, stops and mechanics are estimates from geometry and videos, not a puzzle in hand.
