/**
 * How thick the outer layers of the big cubes are.
 *
 * The engine counts every layer as one cubie. A real cube cannot be built like that from the 7×7×7 on: with a face
 * turned 45°, the inner tip of its corner lies √2·c from the axis, where c is the distance from the middle to the outermost cut,
 * and nothing holds the corner once that is past the side of the cube. So the outer layer must be thicker than (√2 − 1)·c, plus
 * something for the stalk of the corner to pass through. Half a layer for that agrees with photographs: see docs/cuboids.md.
 */
const STALK = 0.5;

/** Thickness of the outer layers of an n×n×n cube, where an inner layer is 1. The 2×2×2, 3×3×3 and 4×4×4 have equal layers. */
export function outerLayer(n: number): number {
  return Math.max(1, (Math.SQRT2 - 1) * (n / 2 - 1) + STALK);
}

/**
 * Where a coordinate of the engine is drawn, both in doubled cubie units: `half` is the engine's distance from the middle to a
 * face, `outer` the thickness of the outer layers. It is odd and the same for every axis, so it goes with any turn.
 */
export function drawnCoord(c: number, half: number, outer: number): number {
  const beyond = Math.abs(c) - (half - 2);
  return outer === 1 || beyond <= 0 ? c : Math.sign(c) * (half - 2 + beyond * outer);
}
