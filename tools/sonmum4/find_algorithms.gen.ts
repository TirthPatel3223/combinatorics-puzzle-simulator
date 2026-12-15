/**
 * Offline search for the Son-Mum 4x4 separating algorithms in src/mixup/sonmumAlgorithms.ts.
 * Random legal walks from the solved state: the first turn is a 45 degree middle-layer turn, the walk is 4 to 11
 * turns long, and a walk is kept when it ends with every piece axis-aligned again (cube shape restored).
 * Each kept sequence is scored with the scramble report (fewer fused quarters / neighbouring cells = better).
 * Run: npx vitest run --config tools/sonmum4/vitest.config.ts tools/sonmum4/find_algorithms.gen.ts   (4 minutes)
 * Output: dev-assets/son-mum-4x4/algorithms.json (gitignored), sorted best first.  The embedded library is the
 * 26 lowest-quarter and 26 lowest-neighbour entries of length 5 to 9, without prefix duplicates.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { isCubeShaped, scrambleReport } from '../../src/mixup/sonmumScramble';
import { MixupState } from '../../src/mixup/state';
import { mulberry32 } from '../../src/puzzle/moves';

const OUT = join(__dirname, '../../../../../dev-assets/son-mum-4x4');

it('searches shape-restoring algorithms', () => {
  mkdirSync(OUT, { recursive: true });
  const base = MixupState.solved(getMixupSpec('4x4-son-mum-v1'));
  const rng = mulberry32(12345);
  const found = new Map<string, { quarters: number; neighbours: number; cellPairs: number; length: number }>();
  const t0 = Date.now();
  while (Date.now() - t0 < 240_000) {
    const s = base.clone();
    const seq: string[] = [];
    const len = 4 + Math.floor(rng() * 8);
    let prev = '';
    for (let k = 0; k < len; k++) {
      const pool = k === 0 ? s.slices.filter((x) => x.stepOrder === 8) : s.slices.filter((x) => x.id !== prev);
      const sl = pool[Math.floor(rng() * pool.length)];
      const steps = sl.stepOrder === 4 ? [1, -1, 2][Math.floor(rng() * 3)] : [1, -1, 2, -2, 3, -3, 4][Math.floor(rng() * 7)];
      if (!s.tryTurn(sl.id, steps)) continue;
      seq.push(`${sl.id}${steps}`);
      prev = sl.id;
      if (seq.length >= 3 && isCubeShaped(s)) {
        const r = scrambleReport(s);
        const key = seq.join(' ');
        if (!found.has(key)) found.set(key, { quarters: r.fusedQuarters, neighbours: r.fusedNeighbours, cellPairs: r.fusedCellPairs, length: seq.length });
      }
    }
  }
  const all = [...found.entries()].map(([sequence, v]) => ({ sequence, ...v }));
  all.sort((a, b) => a.quarters - b.quarters || a.neighbours - b.neighbours || a.length - b.length);
  writeFileSync(join(OUT, 'algorithms.json'), JSON.stringify(all));
}, 600_000);
