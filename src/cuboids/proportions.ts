/**
 * The outside of the big cubes: how thick their outer layers are, how far their faces bulge and how round their edges are.
 *
 * The engine counts every layer as one cubie. A real cube cannot be built like that from the 7×7×7 on: with a face
 * turned 45°, the inner tip of its corner lies √2·c from the axis, where c is the distance from the middle to the outermost cut,
 * and nothing holds the corner once that is past the side of the cube. So the outer layer must be thicker than (√2 − 1)·c, plus
 * something for the stalk of the corner to pass through. Half a layer for that agrees with photographs: see docs/cuboids.md.
 */
const STALK = 0.5;

export interface CubeShape {
  /** Thickness of the outer layers at the middle of a face, where an inner layer is 1. */
  readonly outer: number;
  /** Pillowed cubes: how far out a corner is, as a part of the distance to the middle of a face. 1 is flat. */
  readonly pillow: number;
  /** Radius of the rounded edges and corners, in inner layers. 0: only the small bevel every piece has. */
  readonly round: number;
}

/**
 * From the 17×17×17 on the faces are pillowed. The shape was fitted to product photographs of the YuXin HuangLong 17×17×17, the
 * SengSo 19×19×19 and the MoYu 21×21×21 (tools/bigcubes/fit.py). On one photograph the thickness of the outer layers, the pillow
 * and the camera can make up for each other, by about 8% and 0.04, but the means of the three hold, so all have one shape:
 * OUTER is the outer layer as a part of the distance to the outermost cut, PILLOW as in CubeShape. Nobody sells an 18×18×18 or a
 * 20×20×20, so for those two it is a guess.
 */
const PILLOWED_FROM = 17;
const PILLOWED_OUTER = 0.65;
const PILLOW = 0.806;

/** Edge radius of the YuXin HuangLong 13×13×13 to 16×16×16, which are flat with rounded edges: set by eye against photographs. */
const ROUND: Readonly<Record<number, number>> = { 13: 0.9, 14: 1.3, 15: 1.4, 16: 1.6 };

/** Thickness of the outer layers of an n×n×n cube, where an inner layer is 1. The 2×2×2, 3×3×3 and 4×4×4 have equal layers. */
export function outerLayer(n: number): number {
  return n >= PILLOWED_FROM ? PILLOWED_OUTER * (n / 2 - 1) : Math.max(1, (Math.SQRT2 - 1) * (n / 2 - 1) + STALK);
}

export function cubeShape(n: number): CubeShape {
  return { outer: outerLayer(n), pillow: n >= PILLOWED_FROM ? PILLOW : 1, round: ROUND[n] ?? 0 };
}

/**
 * Where a coordinate of the engine is drawn, both in doubled cubie units: `half` is the engine's distance from the middle to a
 * face, `outer` the thickness of the outer layers. It is odd and the same for every axis, so it goes with any turn.
 */
export function drawnCoord(c: number, half: number, outer: number): number {
  const beyond = Math.abs(c) - (half - 2);
  return outer === 1 || beyond <= 0 ? c : Math.sign(c) * (half - 2 + beyond * outer);
}

type V3 = readonly [number, number, number];

/** Carries points of the flat cube onto the real one. */
export interface Outline {
  at(p: V3): [number, number, number];
  /** The direction `n`, normal to a surface through `p` on the flat cube, as a normal of the carried surface. */
  normal(p: V3, n: V3): [number, number, number];
}

/**
 * The flat cube bent into its real outline: |x| ≤ `half`, with the outermost cuts at `cut`, all in one unit.
 *
 * Every face of a pillowed cube is a piece of a sphere. Between the outermost cuts nothing moves along an axis, and what is on
 * a cut stays on it, so the pieces still meet in flat cuts and turn past each other as before. The map is the same for all axes
 * and both directions, so it goes with every turn.
 */
export function cubeOutline(half: number, cut: number, pillow: number, round: number): Outline {
  const rim = half - cut;
  const corner = pillow * half;
  // the sphere of a face: centre −d along its axis, through (0, 0, half) and (corner, corner, corner)
  const d = pillow < 1 ? (3 * corner * corner - half * half) / (2 * (half - corner)) : 0;
  const r2 = (half + d) ** 2;
  /** Height of a face above (u, v), and how far out two faces meet at height v along their edge. */
  const height = (u: number, v: number) => (pillow < 1 ? Math.sqrt(r2 - u * u - v * v) - d : half);
  const edge = (v: number) => (pillow < 1 ? (Math.sqrt(d * d - 2 * (d * d + v * v - r2)) - d) / 2 : half);

  if (pillow >= 1 && round <= 0) return { at: (p) => [p[0], p[1], p[2]], normal: (_, n) => [n[0], n[1], n[2]] };

  const at = (p: V3): [number, number, number] => {
    let [x, y, z] = [Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2])];
    if (round > 0) {
      // the block of side `round` at an edge or a corner, squeezed into a cylinder or a ball
      const flat = half - round;
      const [a, b, c] = [Math.max(0, x - flat), Math.max(0, y - flat), Math.max(0, z - flat)];
      const length = Math.hypot(a, b, c);
      if (length > 0) {
        const k = Math.max(a, b, c) / length;
        if (a) x = flat + a * k;
        if (b) y = flat + b * k;
        if (c) z = flat + c * k;
      }
    }
    if (pillow < 1) {
      // how far each coordinate is through the outer layer, and where it is on the edges and at the corner
      const part = (t: number) => (t - cut) / rim;
      const onCorner = (t: number) => (t > cut ? cut + part(t) * (corner - cut) : t);
      const onEdge = (t: number, other: number) => (t > cut ? cut + part(t) * (edge(onCorner(other)) - cut) : t);
      const out = (t: number, u: number, v: number) => (t > cut ? cut + part(t) * (height(onEdge(u, v), onEdge(v, u)) - cut) : t);
      [x, y, z] = [out(x, y, z), out(y, z, x), out(z, x, y)];
    }
    return [p[0] < 0 ? -x : x, p[1] < 0 ? -y : y, p[2] < 0 ? -z : z];
  };

  const normal = (p: V3, n: V3): [number, number, number] => {
    // two directions along the flat surface, carried over; their cross product is the new normal
    const a: V3 = Math.abs(n[0]) < 0.6 ? [0, -n[2], n[1]] : [n[2], 0, -n[0]];
    const la = Math.hypot(...a);
    const u: V3 = [a[0] / la, a[1] / la, a[2] / la];
    const v: V3 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    const h = 1e-4 * half;
    const along = (w: V3) => {
      const [f, b] = [at([p[0] + h * w[0], p[1] + h * w[1], p[2] + h * w[2]]), at([p[0] - h * w[0], p[1] - h * w[1], p[2] - h * w[2]])];
      return [f[0] - b[0], f[1] - b[1], f[2] - b[2]];
    };
    const [f, g] = [along(u), along(v)];
    const c = [f[1] * g[2] - f[2] * g[1], f[2] * g[0] - f[0] * g[2], f[0] * g[1] - f[1] * g[0]];
    const l = Math.hypot(...(c as [number, number, number]));
    return l > 0 ? [c[0] / l, c[1] / l, c[2] / l] : [n[0], n[1], n[2]];
  };
  return { at, normal };
}
