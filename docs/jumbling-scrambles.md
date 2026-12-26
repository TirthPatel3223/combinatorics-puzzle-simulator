# How the jumbling scrambles end

The last stage of a scramble on every puzzle that jumbles or changes shape should leave it properly broken up. Up to
December 2026 that stage was a short random walk that kept many turns free. It looked jumbled by the number of pieces out
of place, but most pieces were still in one or two big solid blocks: two halves twisted against each other count as 50 %
out of place.

**What is measured.** Two pieces are in the same *chunk* when one rotation carries both from the unjumbled shape to where
they are now. The share of the pieces in the largest chunk says how much of the puzzle is still whole (100 % = in shape).

**The jumbling walk** ([jumble.ts](../src/puzzle/jumble.ts), `jumbleWalk`). Each step weighs five random legal turns and
prefers those that leave smaller chunks, sometimes taking a worse one to get out of dead ends. A turn that would leave
fewer than a few axes free is never taken. The walk is at least 12 turns where the puzzle allows it, and is cut off where
the puzzle was most broken up. Every turn is a real one, listed and played like the rest of the scramble.

**Largest chunk, median over 4 to 12 scrambles** (`bash tools/jumble/run.sh` measures it):

| Puzzle | Before | Now |
|---|---|---|
| Curvy Copter | 91 % | 55 % |
| Quantum Cube V3 | 90 % | 40 % |
| LanLan Flower Copter | 84 % | 46 % |
| LanLan Butterflower | 80 % | 33 % |
| Skewb Mixup II | 74 % | 45 % |
| Skewb Mixup III | 65 % | 21 % |
| Curvy Copter Plus | 63 % | 51 % |
| Sun Cube (bandaged) | 59 % | 38 % |
| Polaris Cube | 58 % | 26 % |
| DeCETH (Jumble) | 56 % | 41 % |
| Quantum Cube V1 | 55 % | 35 % |
| LanLan Master Clover | 54 % | 27 % |
| Mixup Cubes (WitEden, 13 models) | 39-54 % | 23-44 % |
| Sun Cube | 50 % | 26 % |
| Quantum Cube V2 | 49 % | 28 % |
| Son-Mum Cubes (5 models) | 39-49 % | 31-44 % |
| Skewby Copter Plus | 48 % | 28 % |
| Skewby Copter Extreme | 48 % | 30 % |
| Twins Skewb | 45 % | 26 % |
| Shuang Fei Yan | 42 % | 21 % |
| Clover Mastermorphix Plus | 40 % | 21 % |
| Bagua Cube | 40 % | 28 % |
| Quantum Cube V4 | 40 % | 26 % |
| Bi Yi Niao | 34 % | 20 % |
| LanLan Sunflower | 33 % | 28 % |

Handled differently:

- **AJ Bauhinia Dodecahedron II**: the walk's `accept` option ends it at the first shape that is broken up enough on every one of
  the 12 sides, instead of at the most broken one. Looking only at the chunks left a whole face untouched now and then, and
  ended in few different shapes. Largest chunk 28 %.
- **Clover Octahedron Fragmentation**: the walk's `accept` option ends it at the first shape that is broken up enough on every one of
  the eight sides, has 12 horns turned (the most possible) and has hardly any piece back in place. The last two steer the walk
  through its `penalty` option. Largest chunk 23 to 31 %.
- **Dodecahedra from TheCubicle** (`src/dodeca`: Bauhinia Rex and Ball, Helicopter Dodecahedron and Ball, Petal, Clover, both
  Andromedas, LanLan 12-Axis): the walk comes after sequences that part neighbours. They are judged by the solved neighbours that
  are still together, for each kind of pair, and by the calmest side; [dodecahedra-27.md](dodecahedra-27.md#scrambles) has the numbers.
- **Insanity Cube**: the walk counts all pieces inside the cube as one chunk. Pieces sticking out: 29 % before, 39 % now.
- **Skewb Mixup II / III**: 12 shape-shifting steps, each the best of six by sectors sticking out.
- **Polaris**: corner twists leave at least six of the eight corners out of line.
- **Discrete Pyraminx**: ends with at most one bar along a pyramid edge; it used to be turned back into the pyramid.

Left as they were: Hexastar Prism (18 %) and Andromeda (31 %) already end well broken up. Dreidel never blocks, and even a
long guided walk leaves half its pieces in the cube frame. The Cuboids and the Puppet Cubes turn in 90° steps, and their
scrambles already end about as far out of shape as a long random walk gets.

**The super cuboids and the SQ2** (2026-12-24) have the walk too. The SQ2 uses it as it is. Chunks say nothing about cuboids, where
everything turns by 90°, so their rules bring a `score` of their own: how much of the solved outline is left
([shape.ts](../src/cuboids/shape.ts), numbers in [super-cuboids.md](super-cuboids.md)).
