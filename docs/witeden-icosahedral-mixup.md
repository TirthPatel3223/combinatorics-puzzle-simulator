# WitEden Icosahedral Mixup

The 3x3 Mixup in a shell with twenty sides ([shop](https://www.thecubicle.com/products/witeden-icosahedral-mixup)). It is `?puzzle=mixup&mixup=icosahedral-mixup`, in `src/mixup/icosaShell.ts`. No museum entry was found.

## Shape

Unit: half an edge of the mechanism's cube. The body is a rhombicuboctahedron (t = √2 − 1) with a pyramid on six of its eighteen squares: up, down and the four edges of the belt. The six tips are √2 from the middle, the corners of a regular octahedron with its belt set 45° round. 26 pieces, 44 stickers: 8 triangles, 12 flat squares and 6 tips.

All eighteen square pieces have the same body, so any of them fits any slot. U D L R F B turn 90°, E M S turn 45°, and nothing ever blocks.

A fitted camera (`tools/icosa/witeden_pose.py`) puts the corners of the grooves within 1 to 4 pixels in the 900 pixel photo. The obvious alternative, a convex solid with twenty planes, misses the tips.

## Colours

Twelve. White, pink, orange and the two greens are read off the photo. The back and left are in no photo and follow the pattern of the front.

## Scramble

The Mixup Cubes' own: legal moves from solved, all listed. Solved is judged by colour, because a flat square shows neither which way round it is nor which of two alike it is.

## Layover

There is **one photo**, showing a black copy and a clear one. That is one source, not the two independent ones the playbook asks for. The shop's other picture shows the Octahedral Mixup I.

| photo | squarely seen faces | whole puzzle | wrong model | per kind of piece (colours, how many) | note |
|---|---|---|---|---|---|
| witeden-black | **0.910** | 0.889 | 0.820 | center 0.94, center tip 0.90, corner 0.94, edge 0.87, edge tip 0.90 |  |
| witeden-clear | **0.843** | 0.847 | 0.811 | center 0.87, center tip 0.93, corner 0.78, edge 0.80, edge tip 0.86 | the clear copy in the same photo |

The wrong model has its cuts 12% further out. The border of 1.8 mm is fitted here: on the black copy 1.4 gives 0.895, 2.2 gives 0.901 and 2.6 gives 0.869.

## Limits

No solver ladder yet.
