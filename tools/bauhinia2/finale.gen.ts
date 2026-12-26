/**
 * How far the puzzle can be broken up: long guided jumbles under several goals, and what each reaches.
 *   GOAL=chunk MINFREE=2 npx vitest run --disable-console-intercept -c tools/bauhinia2/vitest.config.ts finale
 */
import { it } from 'vitest';
import { ChunkMeter, chunkSizes, intactness } from '../../src/puzzle/jumble';
import { AXIS_COUNT, DODECA_ROTATIONS } from '../../src/bauhinia2/geometry';
import { PIECES } from '../../src/bauhinia2/pieces';
import { seededRng } from '../../src/bauhinia2/scramble';
import { BauhiniaModel, BauhiniaState } from '../../src/bauhinia2/state';

it('finale', () => {
  const model = new BauhiniaModel(); const meter = new ChunkMeter(DODECA_ROTATIONS);
  const minFree = Number(process.env.MINFREE ?? 2); const t0 = performance.now(); const rng = seededRng(5);
  const labels = (s: BauhiniaState) => PIECES.map((_, i) => meter.label(s.matrix(i)));
  const hist = new Map<string, { n: number; at: number; free: number }>(); let steps = 0; let walks = 0;
  while (performance.now() - t0 < 45000) {
    walks++; const heat = [0.01, 0.03, 0.08, 0.2][walks % 4];
    let s = BauhiniaState.solved(model); let last = -1;
    for (let n = 0; n < 150; n++) {
      const free = s.freeAxes().filter((k) => k !== last);
      if (!free.length) break;
      let best: BauhiniaState | null = null; let bv = Infinity; let bk = 0;
      for (let c = 0; c < 6; c++) {
        const k = free[Math.floor(rng() * free.length)]; const st = s.stops(k, 1); if (!st.length) continue;
        const x = s.clone(); x.apply(st[Math.floor(rng() * st.length)].turn, false);
        if (x.freeAxes().length < minFree) continue;
        const v = intactness(labels(x)) + heat * Math.log(-Math.log(1 - rng() * 0.999999));
        if (v < bv) { bv = v; best = x; bk = k; }
      }
      if (!best) break;
      s = best; last = bk; steps++;
      const c = chunkSizes(labels(s)); const id = `${(100 * c[0] / PIECES.length).toFixed(1)}% ${c.length} chunks (${c.slice(0, 9).join(',')}) out ${s.outOfShapeCount()}`;
      const h = hist.get(id); if (h) h.n++; else hist.set(id, { n: 1, at: n + 1, free: s.freeAxes().length });
    }
  }
  const rows = [...hist].sort((a, b) => parseFloat(a[0]) - parseFloat(b[0]));
  console.log('minFree', minFree, 'walks', walks, 'steps', steps, 'kinds', rows.length, 'axes', AXIS_COUNT);
  console.log(rows.slice(0, 16).map(([k, v]) => `${k} seen ${v.n}, first at ${v.at}, free ${v.free}`).join('\n'));
}, 100000);
