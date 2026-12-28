# LimCube 3x3 Mixup Ultimate

`?puzzle=mixup&mixup=limcube-3x3-mixup-ultimate`, family `limcube-master`.
Model: `src/mixup/limcubeMaster.ts`. Scramble: `src/mixup/partingScramble.ts`. Tests: `tests/mixup/limcubeMaster.test.ts`.
Tools: `tools/limcube-master/` (`layover.py`, `kinds.gen.ts`, `scramble_check.gen.ts`).

## What it is

A 3x3 Mixup by Guan Yang, made by FangShi / LimCube and on sale by spring 2017. The box calls it "3×3×3 super Mixup cube". Its outer layers turn 90°.
Its middle layers stop every 30°, where Oskar's Mixup Cube stops every 45°.

| piece | how many | stickers | on a face, from the middle out |
|---|---:|---:|---|
| centre | 6 | 1 | 0 to 0.196 |
| thin strip | 24 | 1 | 0.196 to 0.351 |
| big edge block | 24 | 1 | 0.351 to 0.804 |
| outer edge | 12 | 2 | 0.804 to 1 |
| corner | 8 | 3 | |

That is 74 pieces, 17 stickers a face and 102 in all, with 24 pieces in every ring.

**The outer edge is one piece with two colours.** An owner's photo of a scrambled cube (PuzzleMad) shows loose bars with two stickers each: green and red, red
and yellow, pink and blue. The Twisty Puzzles museum counts 24 pieces in each ring, which also fits only if the outer edges are whole (4 centres + 4 × 5).

**Relatives.** The cuts and pieces are the same as those of the LimCube Master Mixup 0, a larger stickerless cube. The museum's 30° cube (item 9285) is
WitEden's version; its photo shows whole outer edges too. The app's `3x3-mixup-30deg` is modelled with other cuts and with the outer edges split in two.

**Sources.** [TheCubicle](https://www.thecubicle.com/products/fangshi-limcube-3x3-mixup) (four photos),
[PuzzleMad, 9 April 2017](https://www.puzzlemad.co.uk/2017/04/yet-another-twisty-candidate-for-my.html) (solved, turned 30°, scrambled, unsolved),
[Twisty Puzzles museum 9285](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=9285). The photos are in the gitignored
`dev-assets/limcube-3x3-mixup-ultimate/`.

**Colours.** Pink opposite red, grey opposite yellow, blue opposite green. With pink on top and grey in front, blue is on the right (shop photo). The other
three follow from the two PuzzleMad photos. The red is orange-red in one photo and red in the other.

## Cuts

The 30° turn leaves one free number, T, half the width of a middle layer: C1 = (1 − 2T)/√3 and C3 = (1 + 2T)/√3. Two values were possible:

| | T | C1 / T |
|---|---:|---:|
| WitEden 30° Mixup in the app | (√3 − 1)/4 = 0.1830 | 2.00 |
| Master Mixups | 3√3 − 5 = 0.1962 | 1.79 |

Fitted freely on eight faces in four photos, C1/T came out between 1.77 and 1.83, 1.80 on average. The ratio does not depend on the scale of the photo. So
T = 3√3 − 5.

## Photo layovers

The finished stickers over the straightened photos, with only the camera free (`layover.py`). Dice, 1 is perfect:

| photo | face | Dice | with T = 0.1830 |
|---|---|---:|---:|
| PuzzleMad, solved | red | 0.964 | 0.936 |
| | blue | 0.956 | 0.934 |
| | grey | 0.942 | 0.927 |
| PuzzleMad, unsolved | green | 0.957 | 0.932 |
| | yellow | 0.933 | 0.913 |
| TheCubicle, second photo | grey | 0.951 | 0.925 |
| | blue | 0.948 | 0.924 |
| TheCubicle, first photo | grey | 0.950 | 0.924 |

The sheets are in the gitignored `fit-out/limcube-3x3-mixup-ultimate/`.

## Turns

`U D L R F B` turn 90°, `M E S` 30° a step (`E3` is 90°). A 30° turn of a middle layer puts four big blocks into centre places and four outer edges into
strip places. No layer ever locks: a piece always lies wholly on one side of every cut, so all nine layers can turn in every position. The puzzle leaves the
cube shape all the same, and centres trade places with blocks and outer edges with strips.

## Scramble

Turning at random is not enough. A strip sits between two pieces that nearly always move with it, and the outer layers alone never part them. The scramble does what
an owner does by hand: it plays short algorithms and then turns the cube out of shape.

1. **Algorithms.** At every step it weighs 600 words of the forms `x y x'`, `x y z y' x'`, `x y x' y'` and similar, made of real turns, and plays the one that parts
   the most pieces that belong side by side. 36 to 40 turns.
2. **Jumbling.** The shared walk (`jumbleWalk`) of 30° turns and face turns, which breaks up the largest block that still turns as one. 12 to 30 turns.

Every turn is listed and played from solved. Over 30 seeds (`kinds.gen.ts`):

| | the scramble (55 turns) | 20 random turns | 54 random turns | 54 turns of outer layers |
|---|---:|---:|---:|---:|
| strips still on their block | 0.1% | 57% | 20% | 100% |
| edges still on their block | 0.1% | 59% | 19% | 100% |
| strips still on their centre | 0.3% | 14% | 5% | 5% |
| worst: neighbours still joined | 2.1% | 25% | 12% | 35% |
| worst: largest block, share of the pieces | 26% | 65% | 46% | 100% |
| pieces standing askew, of 74 | 58 | 45 | 50 | 0 |

About 5 blocks end in centre places and 10 outer edges in strip places. Finding a scramble takes 0.3 to 0.4 s, in a web worker; 24 are stored ready-made.

The one algorithm owners need, "a very simple 8 move" one from the Mixup Plus (PuzzleMad), is not written out there. `(E R2 E' L2) x 2`, the published one of the 4x4
Mixups, does what the text says: it cycles outer edges and strips and leaves everything else in place. A test checks that.

## Known limits

- The insides of the pieces follow from the cuts. The photos show that the real edges have hollows underneath, which are not modelled.
- The lim logo on one grey corner sticker is not drawn.
- The museum gives 66 mm for the WitEden version; no source gives the size of this one, so it is drawn at 66 mm.
- No solver ladder.
