/** Stops, blocking and whether the hidden pieces ever block a turn that the visible ones allow.
 *   npx vitest run --disable-console-intercept -c tools/pentagram/vitest.config.ts explore */
import { it } from 'vitest';
import { AXES, AXIS_COUNT, AXIS_NAMES } from '../../src/pentagram/geometry';
import { CUT_DEPTH } from '../../src/pentagram/config';
import { ALL_PIECES, PIECE_COUNT, SHAPES } from '../../src/pentagram/pieces';
import { PentagramModel, PentagramState } from '../../src/pentagram/state';
import { dot, mat3Vec } from '../../src/puzzle/vec';
const rngOf = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
it('explores', () => {
  const model = new PentagramModel();
  const st = PentagramState.solved(model);
  console.log('pieces', PIECE_COUNT, 'all', ALL_PIECES.length, SHAPES.map((s) => `${s.name} v${s.poly.vertices.length} vol ${s.poly.volume?.toFixed?.(5)} st ${s.stickers.length}`).join(' | '));
  const deg = (a: number) => ((a * 180) / Math.PI).toFixed(3);
  console.log('stops A', st.stops(0, -1).map((s) => { const c = st.clone(); c.apply(s.turn); return `${deg(s.angle)}: free ${c.freeAxes().map((k) => AXIS_NAMES[k]).join('')}`; }).join(' | '), 'members', st.members(0).length);
  const depth = new Map<string, number>(); let states = 0, differ = 0, freeSum = 0; const angles = new Map<string, number>();
  let shallow = Infinity;
  for (let seed = 1; seed <= 12; seed++) {
    const rng = rngOf(seed * 7919); const s = PentagramState.solved(model);
    for (let step = 0; step < 60; step++) {
      const free = s.freeAxes(); const ax = free[Math.floor(rng() * free.length)]; if (ax === undefined) break;
      const stops = s.stops(ax, rng() < .5 ? 1 : -1); if (!stops.length) continue;
      const t = stops[Math.floor(rng() * stops.length)]; s.apply(t.turn);
      const k = deg(Math.min(t.angle, 2 * Math.PI - t.angle)); angles.set(k, (angles.get(k) ?? 0) + 1);
      let vis = 0, hid = 0;
      ALL_PIECES.forEach((p, i) => { const r = model.relation(p.shape, (s as any).worldIds[i]); if (i < PIECE_COUNT) vis |= r.straddle; else hid |= r.straddle; });
      for (let i = 0; i < PIECE_COUNT; i++) { const at = SHAPES[ALL_PIECES[i].shape].poly.vertices.map((v) => mat3Vec(s.matrix(i), v)); for (const a of AXES) { const d = at.map((p) => dot(a, p) - CUT_DEPTH); const m = Math.min(Math.max(...d), -Math.min(...d)); if (m > 1e-6) shallow = Math.min(shallow, m); } }
      states++; if (hid & ~vis) differ++; for (let a = 0; a < AXIS_COUNT; a++) if (!(vis >> a & 1)) freeSum++;
    }
  }
  console.log({ states, differ, meanFree: freeSum / states, shallow, table: model.table.size }, [...angles].sort((a, b) => b[1] - a[1]).slice(0, 24).map((x) => x.join('x')).join(' '));
}, 600000);
