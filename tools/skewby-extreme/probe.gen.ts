/** Engine probe: npx vitest run -c tools/skewby-extreme/vitest.config.ts probe */
import { it } from 'vitest';
import { mat3Transpose, mat3Vec, type Vec3 } from '../../src/puzzle/vec';
import { mulberry32 } from '../../src/puzzle/moves';
import { insideBounds } from '../../src/skewbyextreme/geometry';
import { buildModel } from '../../src/skewbyextreme/pieces';
import { ExtremeState } from '../../src/skewbyextreme/state';

const deg = (a: number) => Math.round((a * 18000) / Math.PI) / 100;

it('probes', () => {
  const model = buildModel();
  const count: Record<string, number> = {};
  const perFace: Record<string, number> = {};
  for (const p of model.pieces) {
    count[p.kind] = (count[p.kind] ?? 0) + 1;
    for (const s of p.stickers) perFace[s.color] = (perFace[s.color] ?? 0) + 1;
  }
  console.log('pieces', model.pieces.length, JSON.stringify(count), JSON.stringify(perFace));
  const random = mulberry32(7);
  const homes = model.pieces.map((p) => mat3Transpose(p.home));
  let bad = 0;
  for (let k = 0; k < 20000; ) {
    const v: Vec3 = [random() * 2 - 1, random() * 2 - 1, random() * 2 - 1];
    const l = Math.hypot(...v);
    if (l > 1 || l < 0.1) continue;
    k++;
    const d: Vec3 = [v[0] / l, v[1] / l, v[2] / l];
    const owners = model.pieces.filter((p, i) => insideBounds(model.shapes[p.shape].region.bounds, mat3Vec(homes[i], d)));
    if (owners.length !== 1) bad++;
  }
  console.log('tiling failures', bad);
  const st = ExtremeState.solved(model);
  console.log('free turns solved:', st.freeTurns().join(' '));
  for (const t of ['UF', 'UFR'] as const) {
    for (const dir of [1, -1] as const) {
      console.log(t, dir, st.stops(t, dir).map((s) => `${deg(Math.abs(s.angle))}->${s.unlocks.join(',')}`).join(' | '));
    }
  }
});
