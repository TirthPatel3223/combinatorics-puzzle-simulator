import { CUBE_GROUP } from '../../src/assorted/kit';
import { type Mat3, type Vec3, axisAngleMat3, mat3Mul, mat3Transpose, mat3Vec } from '../../src/puzzle/vec';
import type { Model, Piece } from '../../src/gridmods/model';
import { gap } from '../../src/gridmods/surface';

const D = Math.PI / 180;

/**
 * How far piece `a` would stick out or fall short if it took the place of `b`: the least over all ways round. Its corners
 * on the outside are compared with the sides of the body there.
 */
export function misfit(model: Model, a: Piece, b: Piece): number {
  const { axes, main, bodies } = model.spec;
  const untwist = (p: Piece): Mat3 => axisAngleMat3(axes[main], (p.block.turn ?? 0) * D);
  const frame: Mat3 = [axes[0][0], axes[1][0], axes[2][0], axes[0][1], axes[1][1], axes[2][1], axes[0][2], axes[1][2], axes[2][2]];
  const side = (p: Piece) => [0, 1, 2].map((k) => { const [lo, hi] = [p.block.lo[k], p.block.hi[k]]; return Number.isFinite(lo) ? (Number.isFinite(hi) ? (lo + hi) / 2 : 9) : -9; }) as unknown as Vec3;
  const { faces } = bodies[0];
  const outer = a.solid.flatMap((f) => ('face' in f.tag ? f.pts : []));
  let best = Infinity;
  for (const g of CUBE_GROUP) {
    if (mat3Vec(g, side(a)).some((x, k) => Math.abs(x - side(b)[k]) > 1e-6)) continue;
    if (a === b && g.every((x, i) => Math.abs(x - [1, 0, 0, 0, 1, 0, 0, 0, 1][i]) < 1e-9)) continue;
    const m = [untwist(b), frame, g, mat3Transpose(frame), mat3Transpose(untwist(a))].reduce(mat3Mul);
    best = Math.min(best, Math.max(...outer.map((p) => Math.abs(Math.max(...faces.map((f) => gap(f.s, mat3Vec(m, p))))))));
  }
  return best;
}

/** Every piece against every place that the turns can bring it to: corners to corners, edges to edges, centres to centres. */
export function misfits(model: Model): { a: number; b: number; off: number }[] {
  return model.pieces.flatMap((p, a) => model.pieces.map((q, b) => ({ a, b, off: misfit(model, p, q) }))).filter((m) => Number.isFinite(m.off));
}
