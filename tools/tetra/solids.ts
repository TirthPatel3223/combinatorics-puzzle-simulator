import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { type Mat3, mat3Mul } from '../../src/puzzle/vec';
import type { TetraModel } from '../../src/tetra/pieces';
import { roundSolids } from '../../src/tetra/render/meshes';
import { type TetraState, pieceMotion } from '../../src/tetra/state';

/** The drawn bodies of a round-cut puzzle as closed solids, one per kind of piece. */
export function closedSolids(wasm: ManifoldToplevel, model: TetraModel): Manifold[] {
  return roundSolids(wasm, model).map((s) => {
    // Corners of neighbouring triangles in one place are one corner; triangles that vanish are left out.
    for (const grain of [1e6, 1e5, 3e4, 1e4]) {
      const index = new Map<string, number>();
      const verts: number[] = [];
      const id3 = Array.from({ length: s.positions.length / 3 }, (_, i) => {
        const key = [0, 1, 2].map((a) => Math.round(s.positions[3 * i + a] * grain)).join();
        if (!index.has(key)) { index.set(key, index.size); verts.push(s.positions[3 * i], s.positions[3 * i + 1], s.positions[3 * i + 2]); }
        return index.get(key)!;
      });
      const tris: number[] = [];
      for (let i = 0; i < id3.length; i += 3) if (id3[i] !== id3[i + 1] && id3[i + 1] !== id3[i + 2] && id3[i] !== id3[i + 2]) tris.push(id3[i], id3[i + 1], id3[i + 2]);
      try {
        return new wasm.Manifold(new wasm.Mesh({ numProp: 3, vertProperties: Float32Array.from(verts), triVerts: Uint32Array.from(tris) }));
      } catch { /* try a coarser grain */ }
    }
    throw new Error('no closed mesh');
  });
}

/** Largest volume, in cubic millimetres, that two pieces of different or the same kind share when grip 0 is `t` steps on its way. */
export function clashes(model: TetraModel, solids: readonly Manifold[], s: TetraState, t: number): Map<string, number> {
  const homes = model.spec.round!.kinds.flatMap((k, i) => k.at.map((m) => ({ solid: solids[i], kind: k.name, m })));
  const at = (m: Mat3) => [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1] as never;
  const g = model.grips[0];
  const { moving } = s.check(0);
  const placed = homes.map((h, i) => {
    const m = s.matrix(i);
    return h.solid.transform(at(mat3Mul(moving.includes(i) ? mat3Mul(pieceMotion(model.pieces[i], m, g, t * g.step), m) : m, h.m)));
  });
  const boxes = placed.map((p) => p.boundingBox());
  const worst = new Map<string, number>();
  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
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
