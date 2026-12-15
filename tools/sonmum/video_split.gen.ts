import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import type { SliceId } from '../../src/mixup/geometry';
import { sonMumMixing } from '../../src/mixup/sonmumScramble';

type Mv = [SliceId, number];
const parse = (s: string): Mv[] => s.trim().split(/\s+/).map((t) => [t.replace(/-?\d+$/, '') as SliceId, Number(t.match(/-?\d+$/)![0])]);
const show = (m: Mv[]) => m.map(([a, b]) => a + b).join(' ');

/** QBAndo video 6:03-7:01: edge into a centre, turn it 90°, back out to an edge position turned, then the extra turn. */
it('which turn after the video setup splits a wing', () => {
  const spec = getMixupSpec('son-mum-v2');
  const setups = ['E1 R1 U-1 R-1 E-1', 'E-1 R-1 U1 R1 E1'];
  const out: string[] = [];
  for (const su of setups) {
    for (const f of [1, -1]) {
      for (const [mid, ms] of [['E', 1], ['E', -1], ['M', 1], ['M', -1], ['S', 1], ['S', -1]] as Mv[]) {
        const base = MixupState.solved(spec);
        const pre = [...parse(su), ['F', f] as Mv, [mid, ms] as Mv];
        if (!pre.every(([a, b]) => base.tryTurn(a, b))) continue;
        for (const s of base.slices) {
          for (const st of s.stepOrder === 4 ? [1, -1] : [1, -1]) {
            const t = base.clone();
            if (!t.tryTurn(s.id, st)) continue;
            const w = sonMumMixing(t).wingsApart;
            if (w > 0) out.push(`${show(pre)} | ${s.id}${st}  -> wings apart ${w}`);
          }
        }
      }
    }
  }
  console.log(out.length ? out.join('\n') : 'no single turn splits a wing');
});
