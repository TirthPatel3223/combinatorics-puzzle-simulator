/**
 * Export the Gear Ball's real 3D meshes (world space, one pose) for the Python render-over-photo layover.
 *
 *   BALL_ALG="R2 U2" BALL_OUT=mesh_solved.json \
 *     npx vitest run --config tools/gear-ball/vitest.config.ts tools/gear-ball/export_mesh.gen.ts
 *
 * Writes fit-out/gear-ball/<BALL_OUT>: [{ family, color, black, positions[], indices[] }] where `family` is one of
 * centre | bracket | cross | crown | body | core and `black` marks the unpainted plastic.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { getGear3Spec } from '../../src/gear3/catalog';
import { buildGear3Model } from '../../src/gear3/model';
import { parseAlgorithm } from '../../src/gear3/notation';
import { BALL } from '../../src/gear3/render/ball';
import { buildGear3Geometry } from '../../src/gear3/render/pieces';
import { Gear3State } from '../../src/gear3/state';
import { type Mat3, mat3Vec } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';

const OUT = join(__dirname, '../../fit-out/gear-ball');

it('exports the Gear Ball meshes', async () => {
  const wasm = await loadManifoldKernel();
  // Optional tuning overrides, e.g. BALL_SET='{"centrePlate":0.1,"arm":{"dist":1.2}}'
  const set = JSON.parse(process.env.BALL_SET ?? '{}') as Record<string, unknown>;
  for (const [k, v] of Object.entries(set)) {
    const target = BALL as unknown as Record<string, unknown>;
    if (v && typeof v === 'object') Object.assign(target[k] as object, v);
    else target[k] = v;
  }
  const model = buildGear3Model(getGear3Spec('gear-ball'));
  const geo = buildGear3Geometry(wasm, model);
  const st = Gear3State.solved(model);
  const alg = process.env.BALL_ALG ?? '';
  if (alg.trim()) {
    const parsed = parseAlgorithm(alg, model);
    if (!parsed.ok) throw new Error(parsed.error);
    st.applyAll(parsed.moves);
  }
  const out: { family: string; color: string; black: boolean; positions: number[]; indices: number[] }[] = [];
  const push = (family: string, color: string, black: boolean, positions: Float32Array, indices: Uint32Array, m: Mat3) => {
    const pos: number[] = [];
    for (let i = 0; i < positions.length; i += 3) {
      const p = mat3Vec(m, [positions[i], positions[i + 1], positions[i + 2]]);
      pos.push(Math.round(p[0] * 1e5) / 1e5, Math.round(p[1] * 1e5) / 1e5, Math.round(p[2] * 1e5) / 1e5);
    }
    out.push({ family, color, black, positions: pos, indices: Array.from(indices) });
  };
  const famOf = { corner: 'cross', centre: 'centre', edge: 'bracket' } as const;
  for (const p of model.pieces) {
    const part = geo.parts[p.id];
    const m = st.baseMatrix(p.id);
    push('body', '#141416', true, part.body.positions, part.body.indices, m);
    for (const s of part.stickers) push(famOf[p.kind], s.color, false, s.positions, s.indices, m);
    if (p.kind === 'edge') {
      const cog = geo.cogs[p.edgeIndex];
      if (cog) {
        const cm = st.cogMatrix(p.edgeIndex);
        push('body', '#141416', true, cog.body.positions, cog.body.indices, cm);
        for (const s of cog.stickers) push('crown', s.color, false, s.positions, s.indices, cm);
      }
    }
  }
  push('core', '#0b0c0f', true, geo.core.positions, geo.core.indices, [1, 0, 0, 0, 1, 0, 0, 0, 1]);
  mkdirSync(OUT, { recursive: true });
  const name = process.env.BALL_OUT ?? 'mesh_solved.json';
  writeFileSync(join(OUT, name), JSON.stringify(out));
  console.log('wrote', name, out.length, 'meshes');
});
