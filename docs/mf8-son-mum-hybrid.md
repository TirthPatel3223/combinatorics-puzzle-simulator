# MF8 Son-Mum Hybrid 4x4+3x3

`?puzzle=mixup&mixup=son-mum-hybrid`, family `sonmum-hybrid`. Model: `src/mixup/sonmumHybrid.ts`. Scramble:
`src/mixup/partingScramble.ts`. Tests: `tests/mixup/limcubeMaster.test.ts`. Tools: `tools/limcube-master/` (layout `hybrid`).

## What it is

A 3x3 "mum" with a 4x4 "son" in each centre: 8 corners, 12 edge bars and 6 × 16 son cells, 116 pieces and 144 stickers (24 a face).
Outer layers turn 90°, middle layers 45°, as on the 3x3 Son-Mum V1.

**Sources.** Five photos from TheCubicle's product page (gitignored, `dev-assets/son-mum-hybrid/`) and the video `MQMs0j0rofs`, which shows only
90° outer turns and 45° middle turns.

## Cuts

The layer planes are those of the 3x3 V1 (±b), and the son cells are those of the 4x4 V1: seams at 0 and ±a with b = 2a, so all 16 cells of a
centre are equal squares. Fitted freely on six faces, a = 0.259–0.264 against 0.2612.

## The seam through the middle never turns

The son has a seam through the middle of the cube, but no layer can turn about it:

- A slab (a middle layer) has eight places, and an outer layer has five for anything but a corner: four edges and one centre.
- A bar in a slab always reaches across the middle of that slab.
- The two outer layers of an axis therefore hold ten bars at most. There are twelve, so two or more always lie across the middle plane.

So the 48 pairs of neighbouring cells on either side of a middle seam never part. The other 216 neighbour pairs do. Checked with 40 random
walks of 400 turns, and in the tests.

## Scramble

Most random words of turns are blocked here, so the algorithms weighed are of one kind: up to two face turns, then a 45° slab turn, one to three
outer turns, and the slab back. Each time the one that parts the most neighbours is played, then the jumbling walk ends out of shape.

| | turns | neighbours still joined, of those that can part |
|---|---:|---:|
| this scramble (median, worst) | 64 (87) | 0.9% (2.3%) |
| the 3x3 V1's scramble on it | 81 | 4.6% (9.3%) |
| 60 random turns | 60 | 30% (37%) |

## Photo layovers

Dice of the stickers (`layover.py`, sheets in the gitignored `fit-out/son-mum-hybrid/`): `cubicle_03` orange 0.958 and white 0.956, `cubicle_04`
orange 0.957 and green 0.915, `cubicle_00` red 0.954, `cubicle_01` orange 0.937. In the lower two, layers of the real cube are turned a little.
The stickers' border measures 1.13 mm on most faces; the app draws 1.15 mm.

## Known limits

- The insides of the pieces are derived from the cuts, not seen.
- No solver ladder.
