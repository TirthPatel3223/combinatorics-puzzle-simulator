import { type Vec3, add, normalize, scale, sub } from '../puzzle/vec';

/** Triangles, three corners of three numbers each, and what they belong to. */
export interface Soup {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** One flag per triangle: 1 = outside of the puzzle. */
  readonly outside: Uint8Array;
}
/** Zero where two colours meet. */
export type Seam = (p: Vec3) => number;

/** Cuts the triangles along the seams, so that each has one colour. */
export function splitAt(soup: Soup, seams: readonly Seam[]): Soup {
  if (!seams.length) return soup;
  type Corner = readonly [p: Vec3, n: Vec3];
  const get = (xs: Float32Array, i: number): Vec3 => [xs[i], xs[i + 1], xs[i + 2]];
  let tris = Array.from(soup.outside, (out, t) => ({ out, at: [0, 3, 6].map((j): Corner => [get(soup.positions, 9 * t + j), get(soup.normals, 9 * t + j)]) }));
  for (const seam of seams) {
    tris = tris.flatMap((tri) => {
      const d = tri.at.map(([p]) => seam(p));
      if (Math.min(...d) > -1e-5 || Math.max(...d) < 1e-5) return [tri];
      return [1, -1].flatMap((side) => {
        const ring = tri.at.flatMap((a, i): Corner[] => {
          const [b, da, db] = [tri.at[(i + 1) % 3], d[i] * side, d[(i + 1) % 3] * side];
          const s = da / (da - db);
          const mid: Corner = [add(a[0], scale(sub(b[0], a[0]), s)), normalize(add(a[1], scale(sub(b[1], a[1]), s)))];
          return [...(da >= 0 ? [a] : []), ...(da * db < 0 ? [mid] : [])];
        });
        return ring.slice(2).map((c, i) => ({ out: tri.out, at: [ring[0], ring[i + 1], c] }));
      });
    });
  }
  return {
    positions: Float32Array.from(tris.flatMap((t) => t.at.flatMap(([p]) => p))),
    normals: Float32Array.from(tris.flatMap((t) => t.at.flatMap(([, n]) => n))),
    outside: Uint8Array.from(tris, (t) => t.out),
  };
}
