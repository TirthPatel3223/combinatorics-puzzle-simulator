# 2×2 Time Machine: research notes

The stickered 2×2 Time Machine (Li Chung Man, first built 2009, sold by SMAZ; budget copies by LeFun and Ziina).
Built in `src/timemachine/`, closest relatives in the app: the [Square-1](square-1.md) (small discrete state, a
layer turn that carries half a ring) and the Bram & Oskar Gear 2×2 (a 2×2 with six turning faces).

## What is known (from retail pages and reviews)

- A 2×2 shape mod: "turns like a 2×2", with a dial of the numbers 1 to 12 on every face; the dials turn independently
  ([TheCubicle, SMAZ version](https://www.thecubicle.com/products/2x2-time-machine),
  [TheCubicle, LeFun version](https://www.thecubicle.com/products/lefun-2x2-time-machine-numbered)).
- Solving: the 2×2 first, then the numbers; "just a 2×2 with big cube centers", the dials "solve sort of like 5×5
  centers, sort of like a Square-1" (reviews on those pages), "easy if you can solve a 4×4"
  ([SpeedCubeShop](https://speedcubeshop.com/products/z-2x2-time-machine)).
- The dials must be on a click for the layers to turn, and pieces of a dial can fall out when it is turned off the click.
- The stickered SMAZ photo shows what each sticker is: a numbered sticker on every ring sector's top and a plain
  coloured one on its rim, a coloured sticker on each of the four hub quarters, a curved triangle in each corner of
  a face, and six colours (orange, red, blue, green, yellow, white).

## The model

| Part | Count | Notes |
|---|---|---|
| Corner | 8 | a 2×2 corner with three hub quarters (quarter discs) standing on its outer faces |
| Ring sector | 72 | 12 per face colour, each 30°, numbered 1 to 12 clockwise |

- A cut always runs between two sectors, so a layer turn of 90° carries **the whole wheel on its own face and half
  (6 sectors) of each of the four side wheels**; those six end up in the next face's wheel. Nothing is ever blocked.
- A dial turn moves one ring by whole sectors (30°) and nothing else.
- State: 8 integer rotation matrices (corner poses) + the sector in each of the 72 slots. Slot tables are built by
  matching face frames, not written by hand (`src/timemachine/state.ts`).
- Solved: the 2×2 is solved in any of its 24 orientations and every wheel holds one colour's sectors in order, whatever
  the dial's rotation. The panel reports 2×2 state, numbers on the wrong dial and numbers out of order.

### Notation

`U D F B R L` quarter turn clockwise, `'` back, `2` half. `*U` turns the U dial one sector clockwise, `*U3'` three
sectors back, `(R U R' U')2` repeats.

### Scramble

40 real moves from solved, about two layer turns to one dial turn; all are listed and all are played
(`tests/timemachine/scramble.test.ts` measured that sectors on the wrong wheel stop rising by then: 59.0 of 72 at 40
moves against 59.2 at 60; a random placement gives 60).

## Estimates and guesses (please correct from a physical puzzle)

- **Hub quarters belong to the corners and only the ring turns.** Photos show no scrambled puzzle; this follows from the
  reviews ("2×2 with big centers", a cut always on a sector boundary) but is not proven. If the whole disc turned, a
  layer turn would need the dial at a quarter-turn.
- **Proportions.** Wheel radius 0.93 of the half-edge, hub 0.52, height 0.34 (about 8.5 mm on a 50 mm cube), read off
  retail photos. No face-on photo was found, so the 3D-over-photo layover (Dice) the playbook asks for was **not done**;
  the check was by eye against the SMAZ and LeFun photos.
- **Size** (50 mm), **number direction** (clockwise, 12 at the top on a solved wheel) and **colour scheme** (white up, green
  front, red right) are assumed.
- The position of the small central hole and the exact wording on the box are not modelled.

## Sources not read

`twistypuzzles.com` (blocked by Cloudflare for fetchers), Jim Storer's Brandeis page (certificate error, not bypassed).
