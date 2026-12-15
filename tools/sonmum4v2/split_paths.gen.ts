import { appendFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import type { SliceId } from '../../src/mixup/geometry';
import { mulberry32 } from '../../src/puzzle/moves';

/** Random walks (tryTurn only); records the walk prefix at the FIRST state with a wedge off its wing. */
const ids: SliceId[] = ['U', 'D', 'L', 'R', 'F', 'B', 'Uw', 'Dw', 'Lw', 'Rw', 'Fw', 'Bw', 'M', 'E', 'S', 'Mr', 'Ml', 'Eu', 'Ed', 'Sf', 'Sb'];
const OUT = 'C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/dev-assets/son-mum-4x4-v2/split_paths.txt';
it('first-split paths', () => {
  const spec = getMixupSpec('4x4-son-mum-v2');
  const proto = MixupState.solved(spec);
  const idx = new Map<string, number>();
  proto.pieces.forEach((p, i) => idx.set(p.label, i));
  const pairs: [number, number, string][] = [];
  for (const p of proto.pieces) if (p.kind === 'wedge') pairs.push([idx.get(p.label)!, idx.get(p.label.replace('Wedge', 'Wing'))!, p.label]);
  const rng = mulberry32(Number(process.env.SEED ?? 21));
  const budget = Number(process.env.BUDGET_MS ?? 100000);
  const t0 = Date.now();
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rng() * a.length)];
  writeFileSync(OUT, '');
  let walks = 0, found = 0;
  while (Date.now() - t0 < budget) {
    walks++;
    const s = MixupState.solved(spec);
    const path: string[] = [];
    for (let k = 0; k < 14; k++) {
      const id = pick(ids);
      const order = s.sliceMap.get(id)!.stepOrder;
      const st = order === 4 ? pick([1, -1, 2]) : pick([1, -1, 2, -2, 3, -3, 4]);
      if (!s.tryTurn(id, st)) continue;
      path.push(id + st);
      const split = pairs.filter(([a, b]) => s.getOrientationIndex(a) !== s.getOrientationIndex(b));
      if (split.length) { found++; appendFileSync(OUT, `${path.length} | ${path.join(' ')} | ${split.map((x) => x[2]).join(',')}\n`); break; }
    }
  }
  console.log(`walks ${walks} found ${found}`);
});
