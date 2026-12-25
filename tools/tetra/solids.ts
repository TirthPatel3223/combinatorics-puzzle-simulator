import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { type Mat3, mat3Mul } from '../../src/puzzle/vec';
import type { TetraModel } from '../../src/tetra/pieces';
import { roundSolids } from '../../src/tetra/render/meshes';
import { type TetraState, pieceMotion } from '../../src/tetra/state';

/** The drawn bodies of a round-cut puzzle as closed solids, one per kind of piece. */
export function closedSolids(wasm: ManifoldToplevel, model: TetraModel): Manifold[] {
  const solids: Manifold[] = [];
  roundSolids(wasm, model, (body) => solids.push(body.translate([0, 0, 0])));
  return solids;
}

/**
 * Largest volume, in cubic millimetres, that two pieces of different or the same kind share when grip 0 is `t` steps on its way.
 * On the way only a moving piece and a still one can meet anew: the others lie to each other as they did at rest, so t = 0 checks them.
 */
export function clashes(model: TetraModel, solids: readonly Manifold[], s: TetraState, t: number): Map<string, number> {
  const homes = model.spec.round!.kinds.flatMap((k, i) => k.at.map((m) => ({ solid: solids[i], kind: k.name, m })));
  const at = (m: Mat3) => [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1] as never;
  const g = model.grips[0];
  const moving = new Set(s.check(0).moving);
  const placed = homes.map((h, i) => {
    const m = s.matrix(i);
    return h.solid.transform(at(mat3Mul(moving.has(i) ? mat3Mul(pieceMotion(model.pieces[i], m, g, t * g.step), m) : m, h.m)));
  });
  const boxes = placed.map((p) => p.boundingBox());
  const worst = new Map<string, number>();
  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      if (t && moving.has(i) === moving.has(j)) continue;
      if ([0, 1, 2].some((x) => boxes[i].min[x] > boxes[j].max[x] || boxes[j].min[x] > boxes[i].max[x])) continue;
      const both = placed[i].intersect(placed[j]);
      const key = [homes[i].kind, homes[j].kind].sort().join('+');
      worst.set(key, Math.max(worst.get(key) ?? 0, both.volume() * (model.k / model.mm) ** 3));
      both.delete();
    }
  }
  placed.forEach((p) => p.delete());
  return worst;
}
