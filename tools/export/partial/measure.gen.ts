import { it } from 'vitest';
import { EDGES } from '../../../src/curvy/geometry';
import { resolveTurn, type Notated } from '../../../src/curvy/notation';
import { buildModel } from '../../../src/curvy/pieces';
import { CurvyState } from '../../../src/curvy/state';
import { mulberry32 } from '../../../src/puzzle/moves';

it.skipIf(process.env.MEASURE !== '1')('measures the cost of one resolveTurn', () => {
  for (const v of ['cc', 'plus'] as const) {
    const model = buildModel(v);
    const tokens: Notated[] = EDGES.flatMap((edge) => [
      { edge, kind: 'stop', dir: 1 }, { edge, kind: 'stop', dir: -1 }, { edge, kind: 'half', dir: 1 },
    ] as Notated[]);
    const rng = mulberry32(7);
    const states: CurvyState[] = [];
    let st = CurvyState.solved(model);
    for (let k = 0; k < 40; k++) {
      states.push(st.clone());
      const legal = tokens.map((t) => resolveTurn(st, t)).filter((r) => r.ok);
      if (!legal.length) { st = CurvyState.solved(model); continue; }
      const r = legal[Math.floor(rng() * legal.length)];
      if (r.ok) st.apply(r.turn, false);
    }
    const t0 = performance.now();
    let n = 0, ok = 0;
    for (const s of states) for (const t of tokens) { const r = resolveTurn(s, t); n++; if (r.ok) ok++; }
    const dt = performance.now() - t0;
    const pieces = model.pieces.length;
    const samples = model.shapes.map((s) => s.samples.count);
    console.log(`${v}: ${pieces} pieces, samples per shape ${samples}; ${n} resolutions in ${dt.toFixed(0)} ms = ${(dt / n).toFixed(2)} ms each (${ok} legal)`);
  }
});
