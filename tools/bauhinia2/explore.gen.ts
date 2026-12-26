/** Scratch numbers about the mechanism: stops, what they free, and piece orbits. */
import { it } from 'vitest';
import { AXES, AXIS_NAMES, NEIGHBOURS } from '../../src/bauhinia2/geometry';
import { PIECES, SHAPES } from '../../src/bauhinia2/pieces';
import { SHAPE_SAMPLES } from '../../src/bauhinia2/samples';
import { BauhiniaModel, BauhiniaState, thirdTurn } from '../../src/bauhinia2/state';
import { seededRng } from '../../src/bauhinia2/scramble';

const deg = (a: number) => ((a * 180) / Math.PI).toFixed(2);
it('explore', () => {
  const model = new BauhiniaModel();
  const s = BauhiniaState.solved(model);
  console.log('pieces', PIECES.length, SHAPES.map((x, i) => `${x.name}:${PIECES.filter((p) => p.shape === i).length} (${SHAPE_SAMPLES[i].count} pts, out ${x.outside.length})`).join(' '));
  console.log('solved', s.isSolved(), 'free', s.freeAxes().length, 'members', s.members(0).length);
  for (const st of s.stops(0)) {
    const t = s.clone(); t.apply(st.turn);
    console.log(deg(st.angle), 'free', t.freeAxes().map((k) => AXIS_NAMES[k]).join(''), 'of neighbours', NEIGHBOURS[0].filter((k) => t.canTurn(k)).length, 'shape', t.isDodecahedron(), 'out', t.outOfShapeCount());
  }
  // Orbits under 120 degree turns.
  const parent = PIECES.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const at = (p: readonly number[], shape: number) => PIECES.findIndex((q) => q.shape === shape && Math.hypot(q.center[0] - p[0], q.center[1] - p[1], q.center[2] - p[2]) < 1e-6);
  AXES.forEach((_, k) => {
    const t = s.clone(); t.apply(thirdTurn(model, k, 1));
    if (!t.isDodecahedron()) console.log('120 leaves shape!', AXIS_NAMES[k]);
    PIECES.forEach((p, i) => { parent[find(i)] = find(at(t.center(i), p.shape)); });
  });
  SHAPES.forEach((x, sh) => {
    const c = new Map<number, number>();
    PIECES.forEach((p, i) => { if (p.shape === sh) c.set(find(i), (c.get(find(i)) ?? 0) + 1); });
    console.log('orbits', x.name, [...c.values()].join(','));
  });
  // Random jumbling: how many axes stay free, and which stop angles occur.
  const rng = seededRng(3); const seen = new Map<string, number>(); let back = 0;
  for (let w = 0; w < 20; w++) {
    let t = BauhiniaState.solved(model); const frees: number[] = [];
    for (let i = 0; i < 40; i++) {
      const f = t.freeAxes(); if (!f.length) break;
      const st = t.stops(f[Math.floor(rng() * f.length)], rng() < 0.5 ? 1 : -1);
      if (!st.length) continue;
      for (const q of st) seen.set(deg(q.angle), (seen.get(deg(q.angle)) ?? 0) + 1);
      const n = t.clone(); n.apply(st[Math.floor(rng() * st.length)].turn); t = n; frees.push(t.freeAxes().length);
      if (t.isDodecahedron()) back++;
    }
    if (w < 5) console.log('walk', frees.join(' '));
  }
  console.log('angles', [...seen].sort((a, b) => +a[0] - +b[0]).map((x) => x.join(':')).join(' '), 'back in shape', back, 'orientations', model.table.size);
}, 60000);
