# MF8 Son-Mum 4x4 V3

Interactive model at `?puzzle=mixup&mixup=4x4-son-mum-v3` (Mixup app, family `sonmum4-v3`). It is the shell of the 4x4 V1 (`docs/mf8-son-mum-4x4-v1.md`)
around the 3x3 son of the 3x3 V1 (`docs/mf8-son-mum-cube-v1.md`): 8 corners + 24 wings + 6 x 9 son cells = **86 pieces, 126 stickers** (21 per face).

## 1. The real puzzle and sources

Two shops list this puzzle under different names; they are the same black cube (checked by photo):

- thecubicle.com `mf8-son-mum-4x4-v3` ("mf8 Son-Mum 4x4 V3", listed 2025-10-28): "a distinctive 3x3 'inside' structure within the outer 4x4 layer".
- cubein.cn `mf8-hybrid-cube-son-3-mum-4-expert` ("MF8 Hybrid Cube Son 3 - Mum 4", listed 2024-05-16): "a 3x3 'Son' core within a 4x4 'Mum' exterior". Its 10 photos
  (solved, box, three mid-turn, two cream-body prototypes) show exactly the face of the Cubicle photos. Its prose is generated marketing copy and was not used.
- **Not this puzzle:** cubein.cn `mf8-son-mum-4x4-iii-symmetric-puzzle` ("4x4 III"). Its photos show a 4x4 son grid (a "3" sticker on a seam), i.e. the 4x4 V1 pattern.
  Its "V3 compare with V1" photo is a mid-turn state that was not decoded. No cubein "III" photo is used here.
- No Twisty Puzzles museum entry, forum thread or video with the V3 mechanism was found; designer unknown (credit "MF8").

Photos used (in `dev-assets/son-mum-4x4-v3/photos`, not in git): `hybrid-2` (green face + box), `hybrid-5` (red and blue faces), `hybrid-6` (orange face), `cubicle-v3-3` (white face),
and `hybrid-1/3/4` (mid-turn, looked at only).

## 2. Geometry

Counted on every face: 4 corners, 8 wings (2 per edge), and a **3x3 son block** (big centre cell, 4 long edge cells, 4 small corner cells; centre 2:1 against the corner cells).
No seam at 0 inside the son block, so the centre cell spans the 0 plane. Constants are the Son-Mum ones (`SON_B = 0.5224`, `SON_A = b/2`, `SON_K`; `config.ts`):
corners and wings from the 4x4 V1 (`sonmum4.ts`), son cells from the 3x3 V1 (`sonCellPlanes`, `sonmumV1.ts`); the new file is `src/mixup/sonmum4v3.ts`.
Nothing was re-fitted: the inherited constants were tested directly against the photos (section 5).

## 3. Moves (measured on the engine, `tools/sonmum4v3/explore.gen.ts`)

Plane-cut puzzle, so only straddling matters. The centre cell (and the long edge cells) of a face straddle every plane-0 cut, so of the 21 slices of a 4x4
(`U D L R F B`, `Uw Dw ...`, `M E S`, `Mr Ml Eu Ed Sf Sb`) the 12 plane-0 slices (half cubes and thin inner layers) are **blocked from solved, and never legal in 16,000
states of random legal walks** (40 walks x 400 moves). The slices that ever turn are the 3x3 set: outer layers `U D L R F B` (90 degrees) and middle slabs `M E S` (45 degree steps).
So the spec carries the 3-layer slice set (`layers: [3,3,3]`); the 4x4 look comes from the pieces. The panel therefore shows 3 buttons per axis and no dead slices.
Consequences: the two wings of an edge always move together (tested, `tests/mixup/sonmum4v3.test.ts`), the son blocks behave exactly as on the 3x3 V1 (same macros:
`E' F2 E`, `E L2 R2 E'` split 72 of 216 same-block pairs).

## 4. Scramble

The 3x3 V1 scramble (`src/mixup/sonmumV1Scramble.ts`): face turns, ten rounds of face turn + best-of-14 separating conjugate, three shape-shifting rounds, a [jumbling walk](jumbling-scrambles.md). Every move is legal, listed and
animated. Over 6 seeds: 63-65 moves, 134-218 ms, 2.8-8.3 % of same-block son pairs still fused, 83-86 of 86 pieces moved, every face holds pieces from 4.8-5.3 of the 6 home blocks,
ends shape-shifted; undo returns to solved. The wing pairs are only moved as pairs (see section 3).

## 5. Layover (final meshes rendered face-on over the real photos)

`tools/sonmum4v3/export_mesh.gen.ts` + `layover_face.py` (`bright`/`light` = sticker mask polarity); sheets (`real | render | 50/50 | photo + render outlines`) in `fit-out/son-mum-4x4-v3/`.
Only the face-to-photo homography is re-fitted; the model constants are the inherited ones.

| photo (face) | overall Dice | corners | wings | son | sticker components |
|---|---:|---:|---:|---:|---:|
| hybrid-2 green (cubein, box photo) | 0.954 | 0.961 | 0.966 | 0.962 | 21 |
| hybrid-5 red (cubein) | 0.929 | 0.937 | 0.954 | 0.954 | 21 |
| hybrid-5 blue (cubein) | 0.931 | 0.934 | 0.962 | 0.959 | 21 |
| hybrid-6 orange (cubein) | 0.917 | 0.915 | 0.934 | 0.928 | 21 |
| cubicle-v3-3 white (The Cubicle, independent shop) | 0.922 | 0.915 | 0.928 | 0.946 | 21 |

Discriminator: the 4x4 V1 meshes (4x4 son grid, 28 components) against the same photos give son Dice 0.876 (green) and 0.889 (blue) vs 0.962 / 0.959, overall 0.936 / 0.912 vs 0.954 / 0.931.
The overall score is dominated by the shell; the son family and the component count are what tell V1 and V3 apart. Not done: a deliberately perturbed constant (as `tools/sonmum4v2/perturb.py`).

## 6. Guesses and limits

- **The mechanism is inferred, not seen.** The engine says only outer layers and whole middle slabs turn. A real V3 might let single layers turn once son cells have moved away; no source shows this.
  `hybrid-4` shows the whole middle slab turned 45 degrees. Owner check: "from solved, can one middle layer turn alone? can half the cube turn?".
- A real V3 might have its two wings of an edge separable (they are only split by a plane-0 cut that the centre cell blocks in this model).
- The son cells have the 3x3 V1 interiors (a guess); the core ball has radius 0.5.
- Cubein's "4x4 III" listing is another puzzle or an older prototype; if the user means that one, this model is not it.
- Scramble takes ~140 ms on the main thread (like the 3x3 V1); no Web Worker on this branch (the unmerged 4x4 V2 branch adds one).
- Merge note: `worktree-son-mum-4x4-v2` (not merged) edits the same lines of `catalog.ts`, `config.ts`, `pieces.ts`, `scramble.ts`, `puzzleLibrary.ts` and the same test counts; expect small conflicts
  (library 144 puzzles / mixup 18 once both are in).
