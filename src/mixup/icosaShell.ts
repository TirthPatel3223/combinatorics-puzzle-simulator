import { type Plane, halfSpace, insetPlane } from '../puzzle/planes';
import { type Mat3, type Vec3, add, cross, dot, normalize, scale } from '../puzzle/vec';
import { polyhedronFromPlanes } from '../puzzle/polyhedron';
import { CUBE_ROTATIONS } from '../curvy/pieces';
import { D1_OSKAR, type FaceId, SQRT2 } from './config';
import { FACES } from './geometry';
import { type PieceDef, type PieceKind, type StickerDef } from './pieces';

/**
 * WitEden Icosahedral Mixup: the 3x3 Mixup mechanism inside a rhombicuboctahedron with a pyramid on six of its eighteen
 * squares, U, D and the four edges of the belt. The six tips are the corners of a regular octahedron whose belt is set
 * 45 degrees round. Read off the shop's photo with a fitted camera (tools/icosa/witeden_free.py, docs/witeden-icosahedral-mixup.md).
 * Lengths are in half edges of the mechanism's cube.
 *
 * All eighteen square pieces share one body, a square pyramid with 45 degree walls, so any of them fits any slot.
 */

/** Distance of the tips from the middle, along the axis of their square. */
export const TIP = SQRT2;

/**
 * Twelve colours, three for each side of the belt. The front and right ones are read off the photo; the back and left ones
 * are in no photo and follow the pattern of the front.
 */
const RING: readonly FaceId[] = ['F', 'R', 'B', 'L'];
const TOP: readonly number[] = [0xf6f6f4, 0xf56fb8, 0xd0192b, 0x1c9be6];
const BELT: readonly number[] = [0xf08a10, 0x5cc46e, 0xf2cf1d, 0x5a38a8];
const LOW: readonly number[] = [0x8a4b22, 0x1b6b30, 0x98a0a8, 0x14306e];

const UP: Vec3 = [0, 1, 0];
const n = (f: FaceId) => FACES[f].normal;

/** `T` is the depth of the cuts; only the photo check (tools/icosa/witeden.gen.ts) asks for another one. */
export function buildIcosaShellPieces(gapUnit: number, T = D1_OSKAR): readonly PieceDef[] {
  const out: PieceDef[] = [];
  const sticker = (plane: Plane, color: number): StickerDef => ({ face: 'U', color, normal: plane.n, planeOffset: plane.d });
  const push = (kind: PieceKind, label: string, walls: readonly Plane[], outer: readonly StickerDef[]) => {
    const shell = outer.map((s): Plane => ({ n: s.normal, d: s.planeOffset }));
    const poly = polyhedronFromPlanes([...shell, ...walls], 1e-11);
    const solidPoly = polyhedronFromPlanes([...shell, ...walls.map((p) => insetPlane(p, gapUnit))], 1e-11);
    if (!poly || !solidPoly) throw new Error(`Degenerate Icosahedral Mixup piece ${label}`);
    out.push({ id: out.length, kind, label, poly, solidPoly, stickers: outer });
  };

  /** A square piece facing `a`, flat in one colour, or a tip with the colour of each side by its direction. */
  const square = (kind: PieceKind, label: string, a: Vec3, u: Vec3, color: number | ((side: Vec3) => number)) => {
    const v = cross(a, u);
    const sides = [u, v, scale(u, -1), scale(v, -1)];
    const walls = sides.map((s) => halfSpace(add(s, scale(a, -1)), T - 1));
    push(kind, label, walls, typeof color === 'number' ? [sticker(halfSpace(a, 1), color)] : sides.map((s) => sticker(halfSpace(add(s, a), TIP), color(s))));
  };

  RING.forEach((f, k) => {
    const prev = RING[(k + 3) % 4];
    for (const [y, colors] of [['U', TOP], ['D', LOW]] as const) {
      const around = [n(f), n(prev), n(y)];
      push('corner', `Corner-${y}${f}${prev}`, around.map((p) => halfSpace(scale(p, -1), -T)), [sticker(halfSpace(add(add(around[0], around[1]), around[2]), 1 + 2 * T), colors[k])]);
    }
    square('center', `Center-${f}`, n(f), UP, BELT[k]);
    square('edge', `Edge-U${f}`, normalize(add(n(f), UP)), cross(UP, n(f)), TOP[k]);
    square('edge', `Edge-D${f}`, normalize(add(n(f), scale(UP, -1))), cross(UP, n(f)), BELT[k]);
    square('edge', `Edge-${f}${prev}`, normalize(add(n(f), n(prev))), UP, (s) =>
      s[1] > 0.5 ? TOP[k] : s[1] < -0.5 ? LOW[k] : dot(s, n(f)) > 0 ? BELT[k] : BELT[(k + 3) % 4]);
  });
  const toward = (colors: readonly number[]) => (s: Vec3) => colors[RING.findIndex((f) => dot(s, n(f)) > 0.5)];
  square('center', 'Center-U', UP, [1, 0, 0], toward(TOP));
  square('center', 'Center-D', [0, -1, 0], [1, 0, 0], toward(BELT));
  return out;
}

const key = (nn: Vec3, p: Vec3) => [...nn, ...p].map((x) => Math.round(x * 500) + 0).join();
const turn = (m: Mat3, v: Vec3): Vec3 => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];

/**
 * Pieces whose colours sit where they do when solved, in the best way of holding the puzzle. Flat squares show neither
 * which way round they are nor which of two alike they are, so poses alone would be too strict.
 */
export function countWrongColors(pieces: readonly PieceDef[], poseOf: (i: number) => Mat3): number {
  const home = new Map<string, number>();
  for (const p of pieces) for (const s of p.stickers) home.set(key(s.normal, p.poly.centroid), s.color!);
  let least = pieces.length;
  for (const hold of CUBE_ROTATIONS) {
    let wrong = 0;
    pieces.forEach((p, i) => {
      const m = poseOf(i);
      const at = turn(hold, turn(m, p.poly.centroid));
      if (!p.stickers.every((s) => home.get(key(turn(hold, turn(m, s.normal)), at)) === s.color)) wrong++;
    });
    least = Math.min(least, wrong);
  }
  return least;
}
