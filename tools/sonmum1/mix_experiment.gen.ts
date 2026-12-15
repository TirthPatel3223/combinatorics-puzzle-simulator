import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { type MixupMove } from '../../src/mixup/notation';
import { MixupState } from '../../src/mixup/state';
import { mulberry32 } from '../../src/puzzle/moves';
import { faceMixing, fusedPairFraction, isCubic } from '../../src/mixup/sonmumMetrics';

const spec = getMixupSpec('3x3-son-mum-v1');
const K = 30;
const SLABS = ['E', 'M', 'S'] as const;
const OUTERS = ['U', 'D', 'L', 'R', 'F', 'B'] as const;

function sonDistinctHome(st: MixupState): number {
  // average number of distinct home faces among the 9 pieces now on each face (cubic states)
  return faceMixing(st);
}

it('mixing vs rounds', () => {
  const lines: string[] = [];
  for (const rounds of [4, 6, 8, 10, 12]) {
    let fused = 0, mix = 0, cub = 0;
    const N = 20;
    for (let seed = 1; seed <= N; seed++) {
      const rng = mulberry32(seed * 7919);
      const pick = <T,>(a: readonly T[]) => a[Math.floor(rng() * a.length)];
      const st = MixupState.solved(spec);
      for (let r = 0; r < rounds; r++) {
        st.tryTurn(pick(OUTERS), pick([1, -1, 2]));
        let best: { seq: MixupMove[]; score: number } | null = null;
        for (let attempt = 0; attempt < K; attempt++) {
          const x: MixupMove = { slice: pick(SLABS), steps: pick([1, -1, 3, -3]) };
          const ys: MixupMove[] = [{ slice: pick(OUTERS), steps: pick([2, 2, 1, -1]) }];
          if (rng() < 0.6) ys.push({ slice: pick(OUTERS), steps: 2 });
          const seq = [x, ...ys, { slice: x.slice, steps: -x.steps }];
          const trial = st.clone();
          let ok = true;
          for (const m of seq) ok = ok && trial.tryTurn(m.slice, m.steps);
          if (!ok || !isCubic(trial)) continue;
          const score = fusedPairFraction(trial) - 0.03 * faceMixing(trial);
          if (!best || score < best.score) best = { seq, score };
        }
        if (best) for (const m of best.seq) st.tryTurn(m.slice, m.steps);
      }
      fused += fusedPairFraction(st);
      mix += sonDistinctHome(st);
      cub += isCubic(st) ? 1 : 0;
    }
    lines.push(`rounds ${rounds}: fusedPairs ${(fused / N).toFixed(3)}  homeFacesPerFace ${(mix / N).toFixed(2)}  cubic ${cub}/${N}`);
  }
  writeFileSync(join(__dirname, '../../dev-assets/son-mum-v1/mix.txt'), lines.join('\n'));
}, 600_000);
