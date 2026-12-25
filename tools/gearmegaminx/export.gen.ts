/**
 * World-space meshes of the shipped model for the photo layover.
 * WHOLE=<cube group element> turns the whole puzzle afterwards.
 * CUT=ringTip:0.04,ringRoot:0.04 shifts cuts, for a deliberately wrong model.
 *   ALG="R2 U2" OUT=mesh-solved.json npx vitest run -c tools/gearmegaminx/vitest.config.ts export
 */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { CUBE_GROUP } from '../../src/gear3/geometry';
import { parseAlgorithm } from '../../src/gear3/notation';
import type { PiecePartGeometry } from '../../src/gear3/render/pieces';
import { Gear3State } from '../../src/gear3/state';
import { CUTS } from '../../src/gearmegaminx/config';
import { GEAR_MEGAMINX_MODEL as MODEL } from '../../src/gearmegaminx/model';
import { buildGearMegaminxGeometry } from '../../src/gearmegaminx/render/pieces';
import type { Mat3, Vec3 } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';

it('exports the meshes', async () => {
  for (const c of (process.env.CUT ?? '').split(',').filter(Boolean)) {
    const [k, v] = c.split(':');
    (CUTS as Record<string, number>)[k] += +v;
  }
  const geo = buildGearMegaminxGeometry(await loadManifoldKernel(), MODEL);
  const state = Gear3State.solved(MODEL);
  const p = parseAlgorithm(process.env.ALG ?? '', MODEL);
  if (!p.ok) throw new Error(p.error);
  state.applyAll(p.moves);
  if (process.env.WHOLE) for (const pc of MODEL.pieces) state.ori[pc.id] = CUBE_GROUP.mul(+process.env.WHOLE, state.ori[pc.id]);
  const out: unknown[] = [];
  const add = (part: PiecePartGeometry, m: Mat3, family: string, at: Vec3) => {
    const world = (a: Float32Array) => {
      const r: number[] = [];
      for (let i = 0; i < a.length; i += 3) {
        for (let k = 0; k < 3; k++) r.push(+(m[3 * k] * a[i] + m[3 * k + 1] * a[i + 1] + m[3 * k + 2] * a[i + 2]).toFixed(5));
      }
      return r;
    };
    out.push({ family, at, color: null, positions: world(part.body.positions), indices: [...part.body.indices] });
    for (const s of part.stickers) out.push({ family, at, color: s.color, positions: world(s.positions), indices: [...s.indices] });
  };
  for (const pc of MODEL.pieces) {
    add(geo.parts[pc.id], state.baseMatrix(pc.id), pc.kind, state.piecePos(pc.id));
    if (pc.edgeIndex >= 0) add(geo.cogs[pc.edgeIndex]!, state.cogMatrix(pc.edgeIndex), 'cog', state.piecePos(pc.id));
  }
  out.push({ family: 'core', at: [0, 0, 0], color: null, positions: [...geo.core.positions], indices: [...geo.core.indices] });
  writeFileSync(`fit-out/gearmegaminx/${process.env.OUT ?? 'mesh-solved.json'}`, JSON.stringify(out));
});
