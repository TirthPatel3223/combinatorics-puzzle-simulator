/**
 * The two shapes of piece, straight from their formulas: part of a round shell between two meridian cuts and two cuts of latitude,
 * with rounded edges. Both are made for segment 0 of the northern half; `pose` puts copies in the other places.
 */
import type { Vec3 } from '../puzzle/vec';
import { GEOMETRY } from './config';

export interface PieceShape {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  /** Per corner, how much light the colour gets: less down in the grooves. */
  readonly shade: Float32Array;
}

const SEGMENT = Math.PI / 4;
const COLUMNS = 20;
const ROWS = 22;
const ROUND = 6;
/** What is left of the light at the bottom of a groove. */
const DEEP = 0.3;

const at = (lat: number, az: number): Vec3 => [Math.cos(lat) * Math.sin(az), Math.sin(lat), Math.cos(lat) * Math.cos(az)];
const mix = (a: number, b: number, t: number) => a + t * (b - a);

/** A spot of a piece, whose edges lie `off` from the cuts: how far along its width and height, 0 to 1. At radius 1. */
function spot(cap: boolean, capLatitude: number, off: number, u: number, v: number): { lat: number; az: number } {
  const cut = (capLatitude * Math.PI) / 180;
  const low = (cap ? cut : 0) + Math.asin(off);
  // Two meridian cuts meet at the pole; a cap piece ends where it is only twice `tip` wide.
  const high = cap ? Math.acos((off + GEOMETRY.tip) / Math.sin(SEGMENT / 2)) : cut - Math.asin(off);
  const lat = mix(low, high, v);
  const side = Math.asin(Math.min(1, off / Math.cos(lat)));
  return { lat, az: mix(side, SEGMENT - side, u) };
}

export function pieceShape(cap: boolean, capLatitude: number = GEOMETRY.capLatitude): PieceShape {
  const { gap, edge, inner } = GEOMETRY;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const shade: number[] = [];
  const vertex = (p: Vec3, r: number, n: Vec3, light: number): number => {
    const l = Math.hypot(...n);
    positions.push(p[0] * r, p[1] * r, p[2] * r);
    normals.push(n[0] / l, n[1] / l, n[2] / l);
    return shade.push(light) - 1;
  };
  /** Rows of corners; seen from outside each next row lies above, or `flip`. */
  const skin = (rows: readonly (readonly number[])[], flip = false) => {
    for (let i = 0; i + 1 < rows.length; i++) {
      for (let j = 0; j + 1 < rows[i].length; j++) {
        const [a, b, c, d] = [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]];
        indices.push(...(flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]));
      }
    }
  };
  const grid = (off: number, r: number, light: number, out: 1 | -1) =>
    Array.from({ length: ROWS + 1 }, (_, i) =>
      Array.from({ length: COLUMNS + 1 }, (_, j) => {
        const { lat, az } = spot(cap, capLatitude, off / r, j / COLUMNS, i / ROWS);
        const p = at(lat, az);
        return vertex(p, r, [p[0] * out, p[1] * out, p[2] * out], light);
      }),
    );

  skin(grid(gap + edge, 1, 1, 1));
  skin(grid(gap, inner, DEEP, -1), true);

  // Down each side: round the edge, then along the cut to the inside.
  const rings = [
    ...Array.from({ length: ROUND + 1 }, (_, k) => {
      const b = (Math.PI / 2) * (1 - k / ROUND);
      return { off: gap + edge * (1 - Math.cos(b)), r: 1 - edge * (1 - Math.sin(b)), side: Math.cos(b), up: Math.sin(b), light: mix(DEEP, 1, Math.sin(b)) };
    }),
    { off: gap, r: inner, side: 1, up: 0, light: DEEP },
  ];
  const sides: readonly { readonly n: number; readonly uv: (t: number) => [number, number]; readonly out: (lat: number, az: number) => Vec3 }[] = [
    { n: COLUMNS, uv: (t) => [t, 0], out: (lat, az) => [Math.sin(lat) * Math.sin(az), -Math.cos(lat), Math.sin(lat) * Math.cos(az)] },
    { n: ROWS, uv: (t) => [1, t], out: () => [Math.cos(SEGMENT), 0, -Math.sin(SEGMENT)] },
    { n: COLUMNS, uv: (t) => [1 - t, 1], out: (lat, az) => [-Math.sin(lat) * Math.sin(az), Math.cos(lat), -Math.sin(lat) * Math.cos(az)] },
    { n: ROWS, uv: (t) => [0, 1 - t], out: () => [-1, 0, 0] },
  ];
  for (const s of sides) {
    skin(
      rings.map((ring) =>
        Array.from({ length: s.n + 1 }, (_, j) => {
          const { lat, az } = spot(cap, capLatitude, ring.off / ring.r, ...s.uv(j / s.n));
          const [p, o] = [at(lat, az), s.out(lat, az)];
          return vertex(p, ring.r, [ring.side * o[0] + ring.up * p[0], ring.side * o[1] + ring.up * p[1], ring.side * o[2] + ring.up * p[2]], ring.light);
        }),
      ),
      true,
    );
  }
  return { positions: Float32Array.from(positions), normals: Float32Array.from(normals), indices: Uint32Array.from(indices), shade: Float32Array.from(shade) };
}
