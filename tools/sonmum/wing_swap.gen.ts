import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import type { SliceId } from '../../src/mixup/geometry';
import { sonMumMixing } from '../../src/mixup/sonmumScramble';

type Mv = [SliceId, number];
const parse = (s: string): Mv[] => s.trim().split(/\s+/).map((t) => [t.replace(/-?\d+$/, '') as SliceId, Number(t.match(/-?\d+$/)![0])]);
const inv = (m: Mv[]): Mv[] => [...m].reverse().map(([a, b]) => [a, -b]);
const show = (m: Mv[]) => m.map(([a, b]) => a + b).join(' ');
/** Whole-cube turn about y applied to move names: F -> R -> B -> L. */
const ROT: Record<string, string> = { F: 'R', R: 'B', B: 'L', L: 'F', U: 'U', D: 'D', E: 'E' };
const rotY = (m: Mv[], k: number): Mv[] => m.map(([a, b]) => { let s: string = a; for (let i = 0; i < k; i++) s = ROT[s]; return [s as SliceId, b]; });

/** Two edges into two centres, both laid across by one E45, a half turn swaps their outer parts, then everything undone. */
it('two-edge wing swap', () => {
  const spec = getMixupSpec('son-mum-v2');
  const out: string[] = [];
  for (const a of ['E1 R1 U-1 R-1 E-1', 'E-1 R-1 U1 R1 E1', 'E1 L-1 U1 L1 E-1', 'E-1 L1 U-1 L-1 E1']) {
    for (const f of [1, -1]) {
      const s1 = [...parse(a), ['F', f] as Mv];
      for (const k of [1, 2, 3]) {
        for (const f2 of [1, -1]) {
          const s2 = rotY(s1.slice(0, 5), k).concat([[rotY([['F', f2]], k)[0][0], f2]]);
          for (const e of [1, -1]) {
            for (const T of ['R2', 'L2', 'F2', 'B2', 'R1', 'R-1', 'L1', 'L-1', 'F1', 'F-1', 'B1', 'B-1', 'M4', 'S4', 'M2', 'S2']) {
              const seq: Mv[] = [...s1, ...s2, ['E', e], ...parse(T.replace(/^(\w)(-?\d)$/, '$1$2')), ['E', -e], ...inv(s2), ...inv(s1)];
              const s = MixupState.solved(spec);
              const bad = seq.findIndex(([x, y]) => !s.tryTurn(x, y));
              if (bad >= 0) continue;
              const m = sonMumMixing(s);
              if (m.cubic && m.wingsApart > 0) out.push(`${m.wingsApart} wings, ${seq.length} moves: ${show(seq)}`);
            }
          }
        }
      }
    }
  }
  console.log(out.length ? out.join('\n') : 'none');
});
