import { describe, expect, it } from 'vitest';
import type { Plane } from '../../src/puzzle/planes';
import { polyhedronFromPlanes } from '../../src/puzzle/polyhedron';
import { type Mat3, dot, mat3Vec } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';
import { tetraModel } from '../../src/tetra/pieces';
import { bodyGeometry, buildVisuals, roundSolids, shrink } from '../../src/tetra/render/meshes';
import { generateScramble } from '../../src/tetra/scramble';
import { TETRA_IDS, TETRA_SPECS } from '../../src/tetra/specs';
import { TetraState } from '../../src/tetra/state';
import { clashes, closedSolids } from '../../tools/tetra/solids';

const turned = (p: Plane, m: Mat3): Plane => ({ n: mat3Vec(m, p.n), d: p.d });

describe.each(TETRA_IDS.filter((id) => !TETRA_SPECS[id].round))('%s meshes', (id) => {
  const model = tetraModel(id);
  const outside = model.pieces.slice(0, model.surface).filter((p): p is typeof p & { atom: NonNullable<typeof p.atom> } => p.atom !== null);

  it('keeps every body inside its own piece', () => {
    expect(outside).toHaveLength(model.surface);
    for (const p of outside) {
      const at = bodyGeometry(model, p, shrink(model, p)).getAttribute('position');
      for (let k = 0; k < at.count; k++) {
        for (const f of p.atom.planes) expect(dot(f.n, [at.getX(k), at.getY(k), at.getZ(k)])).toBeLessThan(f.d + 1e-6);
      }
    }
  });

  it('never runs two pieces into each other, scrambled', () => {
    const { state } = generateScramble(model, 7);
    const bodies = outside.map((p) => shrink(model, p));
    const planes = bodies.map((b, i) => b.planes.map((p) => turned(p, state.matrix(i))));
    const verts = bodies.map((b, i) => b.vertices.map((v) => mat3Vec(state.matrix(i), v)));
    const apart = (a: number, b: number) => planes[a].some((p) => verts[b].every((v) => dot(p.n, v) >= p.d - 1e-9));
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        if (apart(i, j) || apart(j, i)) continue;
        expect((polyhedronFromPlanes([...planes[i], ...planes[j]], 1e-12)?.volume ?? 0) / model.mm ** 3, `${i} and ${j}`).toBeLessThan(0.01);
      }
    }
  });
});

describe.each(TETRA_IDS.filter((id) => TETRA_SPECS[id].round))('%s meshes', (id) => {
  const model = tetraModel(id);

  it('turns without two parts touching, solved and after a turn', async () => {
    const solids = closedSolids(await loadManifoldKernel(), model);
    const s = TetraState.solved(model);
    for (const angles of [[0, 0.23, 0.5], [0.37]]) {
      for (const t of angles) for (const [pair, v] of clashes(model, solids, s, t)) expect(v, `${pair} at ${t}`).toBeLessThan(0.05);
      s.apply(s.stepTurn(0, 1));
    }
  }, 60_000);

  it('gives every coloured face of a stickered puzzle its sticker', async () => {
    const visuals = buildVisuals(model, roundSolids(await loadManifoldKernel(), model));
    expect(visuals).toHaveLength(model.surface);
    if (!model.spec.look.stickerless) for (const v of visuals) expect(v.stickers.length, `${v.id}`).toBe(model.pieces[v.id].stickers.length);
  }, 60_000);
});
