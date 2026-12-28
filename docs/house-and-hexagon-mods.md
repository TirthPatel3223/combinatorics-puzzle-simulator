# Eight 3×3 houses and hexagons from TheCubicle

Five houses, a six-sided prism and two double pyramids. They run on the engine of the [N×N mods](gridmods.md), `src/gridmods`; their numbers are in `houses.ts`.

| Puzzle | `?puzzle=` | Stickers | What it is |
|---|---|---|---|
| [FangCun House Cube I](https://www.thecubicle.com/products/fangcun-house-cube-i) | `fangcun-house-cube-i` | 51 | two layers of a cube under a gable roof |
| [FangCun House Cube II](https://www.thecubicle.com/products/fangcun-house-cube-ii) | `fangcun-house-cube-ii` | 53 | the same with a chimney in front |
| [FangCun House Cube III](https://www.thecubicle.com/products/fangcun-house-cube-iii) | `fangcun-house-cube-iii` | 55 | the same with a chimney on both sides |
| [Calvin's Inverted House Cube](https://www.thecubicle.com/products/calvins-inverted-house-cube) | `calvins-inverted-house-cube` | 52 | roof of a plain 3×3, walls of a Fisher cube |
| [Calvin's Monster House Cube](https://www.thecubicle.com/products/calvins-monster-house-cube) | `calvins-monster-house-cube` | 45 | plain 3×3 pieces on top of windmill pieces |
| [FanXin Hexagonal Prism](https://www.thecubicle.com/products/fanxin-hexagonal-prism) | `fanxin-hexagonal-prism` | 56 tiles | a 3×3 on its corner in a prism |
| [DianSheng 3×3 Hexagonal Dipyramid](https://www.thecubicle.com/products/diansheng-3x3-hexagonal-dipyramid) | `diansheng-3x3-hexagonal-dipyramid` | 72 | twelve faces in six colours |
| [DianSheng 3×3 4-Corner Hexagonal Dipyramid](https://www.thecubicle.com/products/diansheng-3x3-4-corner-hexagonal-dipyramid) | `diansheng-3x3-4-corner-hexagonal-dipyramid` | 70 | four sharp corners, four cut away in grey |

## Mechanism and scramble

All eight are a 3×3 inside: 26 pieces, nine layers of 90° turns (`U D E R L M F B S`). No shape blocks a layer. The tests play 20 scrambles on each puzzle and find
all nine layers free before every turn. So they need no algorithms to get out of a block: the scramble is 40 random turns, listed and played one by one, and undoing them solves the puzzle.

Measured over 400 scrambles of four of the puzzles, 4.1 to 4.3% of neighbouring pieces are still joined as they were. In a perfectly mixed 3×3 it is 1 in 24, 4.2%. Scrambles four times as long give no less.

A centre that has turned on its spot shows on most of these, so `R U` comes round after 420 repeats, not 105.

## Geometry

Half the cube is 1, *u* is the thickness of the middle layer.

| Puzzle | *u* | Body |
|---|---|---|
| FangCun Houses | 0.667 | walls at 1; roof slopes at 45°, 0.983 from the middle, over the top layer only. A chimney is a ridge piece turned by a quarter |
| Inverted House | 0.680 | grid turned by 45° about front–back. The pieces along the ridge and on both slopes come from a plain cube, the rest from a box with upright walls at 1. The middle of the left slope is a Fisher centre: the chimney |
| Monster House | 0.679 | the same, turned by 31°. Here a windmill centre stands out of the steep right slope |
| FanXin Prism | 0.667 | six sides 0.940 from the axis, which is a long diagonal of the cube; ends at 0.945 |
| Hexagonal Dipyramid | 0.689 | a cube and the same cube turned half round about its long diagonal, 1.03 as large: what both share |
| 4-Corner Dipyramid | 0.651 | a cube; round four alternate corners the planes (1, 2, 2)/3 and its like at 1.019, and (1, 1, 1)/√3 at 0.984 |

On the FangCun Houses, the Monster House and the prism the stickers are much rounder where two grooves cross than at the rim. The look has a new number for it, `inner`.
Stickers with `inner` also keep their border from the edge one sees: along a sharp edge the rounding takes more of the face away, and the border would look narrower there.

## Layover

The app's meshes over the photos; only the camera is fitted. "Moved" is the same model with every cut 0.08 off. Pictures: `fit-out/gridmods/layover/<id>/`.

| Puzzle | Dice, photo by photo | Moved |
|---|---|---|
| FangCun House Cube I | 0.934, 0.935 | 0.804, 0.832 |
| FangCun House Cube II | 0.933, 0.921 | 0.833, 0.815 |
| FangCun House Cube III | 0.936, 0.926 | 0.827, 0.838 |
| Inverted House Cube | 0.927, 0.949, 0.947 | 0.868, 0.871, 0.869 |
| Monster House Cube | 0.920, 0.900 | 0.878, 0.880 |
| Hexagonal Prism | 0.931, 0.928 | 0.853, 0.831 |
| Hexagonal Dipyramid | 0.892, 0.900, 0.902, 0.865 | 0.802, 0.828, 0.867, 0.824 |
| 4-Corner Dipyramid | 0.852, 0.843, 0.911 | 0.742, 0.774, 0.802 |

### Photos

- **Every puzzle:** TheCubicle's own photo or photos.
- **FangCun Houses, second photo:** cubezz.com, "CB Magic House Cube Version 1/2/3". It is sold under another name; mould and sticker shapes are the same.
- **Inverted House, second and third:** the TwistyPuzzles museum, [no. 8217](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=8217) (Nathan Wilson, made by Calvin's Puzzle).
- **Monster House:** one shop photo with two cubes in it, one loose and one in its box, seen from opposite sides. Two views, but one source. The box and the spare part are masked out.
- **Prism, second:** hras.cz.
- **Hexagonal Dipyramid, third and fourth:** hras.cz, and the museum, [no. 1774](https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=1774) (Adam Zamora, made by DianSheng, 2007).
- **4-Corner Dipyramid:** the first two are the two cubes in TheCubicle's photo. The third is hras.cz's photo of the later tiled version. Its cuts lie a little closer in: fitted by itself it wants 1.00 where the first version wants 1.02. The model follows the first version.

Left out: a picture of the 4-corner puzzle from another shop that may be computer-made, and photos of patterns.

## What is a guess

- **Hidden colours.** No photo shows the bottom of the houses: orange on the FangCun and Inverted Houses, blue on the Monster House. The left side of the FangCun houses (white) and the back of House II are taken from the usual pairs.
- **Two colour orders are sold** of some of these. FangCun's House II has blue and green the other way round than I and III, as photographed. The black Hexagonal Dipyramid in TheCubicle's second and third photo runs its colours the other
  way round than the white one beside it, and the prism of a third shop has them one side further on. The models follow TheCubicle's main photo.
- **The Monster House's left slope** is flat in its box, as far as the reflections let one see. The loose green centre in the photo is taken to be the spare for it; it is not modelled.
- **Slivers without stickers.** Where a cut passes very close to an edge (Monster House, prism, both dipyramids) the thin strip that is left is bare plastic.
- The makers' logos are left out.

## Not done

No solver ladder (`?rungs=1`).

## Tools

`tools/gridmods/houses.py` lists the photos and sets the first cameras; then `layover.py`, `pose.py` and `tune.py` as for the others. The photos are in `dev-assets/househex` and not in the repository.
