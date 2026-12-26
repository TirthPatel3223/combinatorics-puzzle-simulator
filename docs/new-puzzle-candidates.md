# New puzzles worth adding, chosen for their groups

Research note, 2026-12-23. The question: which puzzles would teach the general solver something that the present collection cannot?

**Evidence labels.** *Computed*: I built the moves and measured the group myself. *Published*: taken from the source, not recomputed.
*My design*: the group is computed, but I know of no real puzzle like it.

## 1. What the collection already has

I ran the pipeline's own piece finder over the collection: 145 of the 150 site puzzles (left out: ShuangFeiYan, Andromeda, Maltese,
Petaminx, Teraminx, for size or format) and the cubing.js corpus.

| Property | On the site today | So this would be new |
|---|---|---|
| How a set of pieces can be permuted | Every arrangement, or every even one (S_n, A_n). Only exception: 6 edges with a group of 24 on Gear Barrel, Gear Egg and Gear Mastermorphix | Any other primitive group |
| How a piece turns in its place | Always cyclic: 1, 2, 3, 4, 6, 7 or 12 ways | Five ways; any non-cyclic group |
| Sets that are tied together | By a parity or a twist sum, or gears that sit on another piece | Two sets that carry one group in two different ways |
| Surface | Sphere-like, cube, tetrahedron, dodecahedron, prism | Octahedron, icosahedron, two axes only, 4D, surfaces with holes |

**Why the first row matters most.** Jordan's theorem: a primitive group with a single 3-cycle contains all even permutations. So a puzzle with any
other primitive group has *no* 3-cycle at all. The shared ladders are built from commutators that are 3-cycles, and `docs/group_transformer.md`
measured that rungs get hard when a macro disturbs many pieces (regret 1% below 15% of the places, 56% above half). These puzzles force that case:

| Group | Pieces | Fewest pieces any sequence can move |
|---|---|---|
| M12 | 12 | 8 |
| PSL(2,11) | 12 | 10 |
| PΓL(2,8) | 9 | 6 |
| PSL(2,7) | 8 | 6 |
| PSL(2,13) | 14 | 12 (published cycle table) |
| M24 | 24 | 16 (lowest in 150,000 sampled elements) |

They are also small, so exact distances can be tabulated and a network's error is known exactly.

## 2. Build these first

| # | Puzzle | New thing | States | Evidence |
|---|---|---|---|---|
| 1 | **Dino Cube, then M12 Cube** and its gear variants | Mathieu group M12, and four more groups on one 3D model | 19,958,400; 855,360 | Computed |
| 2 | **Trapentrix and Undectrix** (two-axis engine) | PΓL(2,8), PSL(2,11), PGL(2,7) without gears; sets tied like points and lines | Undectrix 479,001,600 | Computed |
| 3 | **CMetrick** | Pieces with all 24 cube orientations; nothing changes place | 165,112,971,264 | Computed |
| 4 | **Crossteaser / Rolling Cubes** | A tile puzzle whose tiles roll: moving gap and 24 orientations | 270,888,468,480 | Computed |
| 5 | **2×2×2×2** (Melinda Green's physical 4D cube) | Corners with 12 orientations, group A4 | 3.4 × 10^27 | Computed |
| 6 | **Continental Drift** | Sliding tiles on a globe that come back turned (holonomy) | 3.7 × 10^31, gap fixed | Computed |
| 7 | **Face-Turning Octahedron** | Four-faced corners that turn two ways; octahedral axes | 3.14 × 10^22 | Published; tables in the corpus |
| 8 | **Little Chop, then M24 Cube** | Same solid and 24 pieces: every even arrangement, against M24 | 3.1 × 10^23; 244,823,040 | Groups computed |

## 3. Permutation groups that are not S_n or A_n

### One cube, many gear tables

A Dino Cube has 8 corners that turn by thirds and 12 edges. Alone it gives A12. Chandler Griscom's M12 Cube (2025) gears seven of its corners into
two sets. I tried every way to gear two disjoint sets of corners that do not block each other. The model stays the same; only a table changes.

`+` is anticlockwise seen from outside, `-` clockwise. X and Y are the two moves.

| Edges that move | Group | Order | X | Y | Real? |
|---|---|---|---|---|---|
| 12 | M12 | 95,040 | URF+ DRB+ ULB- | URB+ DRF+ ULF+ DLB- | M12 Cube |
| 12 | PSL(2,11) | 660 | URF+ DRB+ ULB- DLF- | URB+ DRF- ULF+ DLB- | My design |
| 9 | PΓL(2,8) | 1,512 | URF+ DRB+ | URB+ ULF+ | My design |
| 8 | PSL(2,7) | 168 | URF+ DRB- | URB+ DRF- | My design |
| 12, in pairs | imprimitive | 11,520 | URF+ DRB+ | URB+ DRF+ ULF+ DLB+ | My design |

This is the cleanest test of generalisation in the list: the geometry is identical, so a network that solves all five must be reading the moves.

The M12 Cube's page gives 19 as the longest solution. I get 19 for the edges alone and 24 when the two corner twists count too.

Close relatives with a slightly bent cube:

| Puzzle | Group on the edges | States | Evidence |
|---|---|---|---|
| Crammed Cube (2025) | M11 on 12 pieces | 71,280 | Group computed |
| Rocking Cube (2025) | PSL(2,13) on 14 | 9,828 | Group computed |
| Whisker Cube (Dec 2026) | 2³·PSL(3,2) on 14, a non-split extension; edges travel in 7 pairs | 12,096 | Order computed |

### Two axes, no gears

Two round caps overlap on a ball. One engine with four numbers (two turn angles, the angle between the axes, the cut radius) covers a whole family.

| Puzzle | Turns | Axis angle | Cut radius | Sets with unusual groups | Real? |
|---|---|---|---|---|---|
| Trapentrix | 120° / 120° | 138.19° | 83° to 116° | PΓL(2,8) on 9 pieces; the solution guide lists two such sets | Yes, Timur Evbatyrov |
| Undectrix | 180° / 120° | 144.74° | about 107° | PSL(2,11) on 11, twice; PGL(2,7) on 8 | Yes, Griscom 2026 |
| Fano two-axis | 180° / 120° | 54.74° | about 76° to 84° | PSL(3,2) on 7, twice; PGL(2,7) on 8 | My design |
| Ten-point two-axis | 90° / 180° | 45° | about 64° | PΓL(2,9) on 10; PGL(2,5) on 6 | My design |

The Trapentrix geometry is my match by group and turn angles, not taken from its maker. Check it against photos.

**Points and lines.** On the Undectrix both sets of 11 together still have only 660 arrangements, so solving one solves the other. But no piece of one set
belongs to a piece of the other: holding one piece still splits the other set into 5 and 6. The Fano design does the same with 3 and 4.
Nothing in the collection is tied like this.

### Others

| Puzzle | Group | States | Evidence | Note |
|---|---|---|---|---|
| DoDot M12 | M12 on the 12 dots of a corner-turning dodecahedron | 4.43 × 10^15 | Group computed | Other gear tables on the same solid give M11 on 11 and on 12, PSL(2,11), A6 on 10, PΓL(2,8) and PSL(3,2) (computed) |
| M24 Cube | M24 on 24 | 244,823,040 | Group computed from an online version | How the real cube limits its turns is not described in what I could read |
| Triskelion Barrel | PSL(3,3) on 13 | 5,616 or 698,720,256 | Published | Flat discs on a barrel |
| Fano Gem | PSL(3,2) on 7 | 168 | Published | A demonstration more than a puzzle |

## 4. Pieces that turn in non-cyclic ways

In 3D a piece away from the centre can only spin about one line, so its turns are always cyclic. New orientation groups need balls, rolling cubes or a fourth
dimension.

| Puzzle | Turns of a piece | What else | Evidence |
|---|---|---|---|
| CMetrick (3×3 balls; the Mini is 2×2) | S4, 24 ways | A row or column of balls rolls together. Group: 24^9 / 16. Mini: 165,888 arrangements | Computed |
| Rolling Cubes, Crossteaser | S4 | Gap on a 3×3 board; A8 on the places, A4^8 beneath, parity fixed by the place | Computed, matches Jaap |
| 2×2×2×2 | A4, 12 ways | 16 corners. Has a real 3D form of magnetic blocks | Computed |
| 3×3×3×3 | A4 corners, S3 on the 32 three-coloured pieces, 2 ways on the 24 two-coloured | 1.7 × 10^120 | Count computed |
| Planets | 24 ways, blocked by craters | 124,960; whether a ball can turn depends on its neighbours | Published |

## 5. Sliding and moving-gap puzzles

| Puzzle | New thing | Evidence |
|---|---|---|
| Continental Drift (Segerman) | 19 hexagons and a gap on a football pattern; six turns each; exactly half of all arrangements | Computed |
| 15+4 Puzzle, Hyperbolic 29 (Segerman) | Flat boards with the same effect, four turns each | Published theorem |
| 3×3×3 sliding cube | 26 cubelets and a gap; the 3D form of the 15 puzzle, A26 | Computed |
| Conway's M13 | A gap moving on a 13-point plane; its closed loops form M12 | Computed |

`tiles.py` in the pipeline already has the flat tile puzzles; none is on the site.

## 6. Other kinds of algebra

| Puzzle | Group | Why it is useful | Evidence |
|---|---|---|---|
| Rubik's Clock | Commutative, 12^14 = 1.3 × 10^15 | The order of moves is irrelevant; the present gear example (Gear Shift) is far smaller | Published |
| Lights Out Cube | Commutative, 2^48 | Pure linear algebra mod 2 on a cube's surface | Computed |
| Tower of Hanoi | Nested: order 2^(3^(n-1)) · 3^((3^n - 1)/2) for n discs | 3^n states but 2^n - 1 moves: tests very long solutions in a small space | Computed to 5 discs |

## 7. Known kinds of group in new combinations

All but the last two rows have move tables in `data/corpus` already. They only lack a 3D page.

| Puzzle | What is new | A turn moves |
|---|---|---|
| Face-Turning Octahedron | 6 four-faced corners (2 ways), 12 edges, two sets of 12 triangles | 50 to 60% |
| Little Chop | One set of 24, all moves half turns | 52% |
| Pentultimate | 20 corners with 12 centres, cut through the middle | 42 to 53% |
| Icosamate, Eitan's Star | 12 corners that turn **five** ways; no site puzzle has that | 30 to 55% |
| Pyraminx Crystal | Exactly the Megaminx's pieces and groups with deeper cuts: a controlled pair | about 40%, Megaminx 17 to 25% |
| Klein quartic puzzle | 24 seven-sided faces on a surface with three holes; 56 corners, 84 edges; 1/7 turns | 7 of 56 corners |
| Latch Cube | A 3×3×3 whose faces sometimes turn one way only: a move may have no immediate undo | as 3×3×3 |

## 8. What the pipeline needs first

1. **The piece finder splits these pieces.** It joins stickers that are always held together, which works only for cyclic turning. Run on CMetrick it reports 27 pieces for
   9 balls; on the 2×2×2×2 it reports 64 single stickers for 16 corners. Section 4 needs this fixed, or pieces given by the exporter.
2. **No 3-cycle macros exist in section 3.** Rungs there should be point stabilisers: fix one piece, then the next. After five pieces of M12 the rest are solved.
3. **A gear set is one move about several axes.** The transformer's move input assumes one axis or none.
4. **Moving gaps** need the legality rule that `tiles.py` has.

## 9. Looked at and left out

- **TopSpin, Hungarian Rings, Masterball**: S_n or A_n sets again, or two halves that swap. Good practice, no new group.
- **More cuboids, bigger cubes and minxes, bandaged cubes**: the series ladders and the 97 shape-changers cover them.
- **Sokoban, Klotski, Rush Hour**: planning puzzles without a group. Sokoban's moves cannot be undone.
- **Two overlapping discs past the critical radius**: the group is infinite, so there is no finite table to train on.
- **Quaternion Cube**: a beautiful group, SL(2,3), but only 24 states.

## 10. Sources

- Chandler Griscom: [M12 Cube](https://chandler.io/puzzle-gallery/m12-cube/), [Crammed Cube](https://chandler.io/puzzle-gallery/crammed-cube/),
  [Rocking Cube](https://chandler.io/puzzle-gallery/rocking-cube/), [Whisker Cube](https://chandler.io/puzzle-gallery/whisker-cube/),
  [Undectrix](https://chandler.io/puzzle-gallery/undectrix/), [Trapentrix solution](https://chandler.io/posts/trapentrix-solution/),
  [DoDot M12](https://chandler.io/puzzle-gallery/dodot-m12/), [Triskelion Barrel](https://chandler.io/puzzle-gallery/triskelion-barrel/),
  [Fano Gem](https://chandler.io/posts/2025/02/fano-gem-puzzle-simulator/), [Quaternion Cube](https://chandler.io/posts/2025/07/quaternion-cube-simulator/)
- Jaap Scherphuis: [CMetrick](https://www.jaapsch.net/puzzles/cmetrick.htm), [Rolling Cubes](https://www.jaapsch.net/puzzles/eightcub.htm),
  [Crossteaser](https://www.jaapsch.net/puzzles/crosstsr.htm), [Planets](https://www.jaapsch.net/puzzles/planets.htm),
  [Latch Cube](https://www.jaapsch.net/puzzles/latchcube.htm), [Lights Out](https://www.jaapsch.net/puzzles/lights.htm),
  [statistics](https://www.jaapsch.net/puzzles/puzstats.htm)
- M24: [M24 Cube, Twisty Puzzles museum](https://twistypuzzles.com/cgi-bin/puzzle.cgi?pkey=7976) (read through a search summary; the site blocks automated reading),
  [playable version](https://www.randelshofer.ch/rubik/virtual_cubes/revenge/4x_scripts/4x_m24/index.html)
- 4D: [physical 2×2×2×2](https://hypercubing.xyz/puzzles/physical/2x2x2x2/), [physical 3×3×3×3](https://hypercubing.xyz/puzzles/physical/3x3x3x3/)
- Sliding with turning: [Garcia, Hanson, Jensen, Owen 2022](https://arxiv.org/abs/2210.16930)
- Moving gaps: [Conway, Elkies, Martin on M13](https://arxiv.org/abs/math/0508630), [Conway groupoids](https://arxiv.org/abs/1604.04429)
- Others: [two-disc groups](https://arxiv.org/abs/2302.12950), [Hanoi Towers groups](https://arxiv.org/abs/math/0601592),
  [Rubik's Klein quartic](https://roice3-gplus.blogspot.com/2015/01/rubik-klein-quartic.html), [Rubik's abstract polytopes](https://arxiv.org/abs/2502.13518),
  [Face-Turning Octahedron](https://www.speedsolving.com/wiki/index.php/Face_Turning_Octahedron),
  [Jordan's theorem](https://en.wikipedia.org/wiki/Jordan%27s_theorem_(symmetric_group))

## 11. Not known

- Whether the "my design" puzzles can be built as real objects. The two-axis ones have 59 to 90 pieces in my sampled count, some very small.
- Exact cut shapes of the Trapentrix and Undectrix. The playbook's photo layover still applies.
- How well any network does on these. Nothing was trained.
