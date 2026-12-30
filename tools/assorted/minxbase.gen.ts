/** Scrambles of the WitEden 2x2 Megaminx measured: the old way (line up, then turn) beside its own search. SEEDS=n npx vitest run --config tools/assorted/vitest.config.ts --disableConsoleIntercept tools/assorted/minxbase.gen.ts */
import { env } from 'node:process';
import { it } from 'vitest';
import { innerShare, solidShare, wholeShare } from '../../src/assorted/halving';
import { Model } from '../../src/assorted/model';
import { homeShare, hydrateScramble, scramblePortable } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
import { pairs, purity, together } from './minxmix';
it('base', () => {
  const spec = specOf('witeden-2x2-megaminx'), real = new Model(spec), p = pairs(real), n = Number(env.SEEDS ?? 10);
  for (const [name, m] of [['old', new Model({ ...spec, wheels: 'Sides', jumbles: false, halving: undefined })], ['new', real]] as const) {
    const sum: Record<string, number> = {}; let slow = 0, long = 0, worst = 0;
    const add = (k: string, x: number) => (sum[k] = (sum[k] ?? 0) + x / n);
    for (let s = 1; s <= n; s++) {
      const t0 = performance.now(), sc = hydrateScramble(real, scramblePortable(m, s)), ms = performance.now() - t0; add('ms', ms); slow = Math.max(slow, ms); long = Math.max(long, sc.turns.length);
      const st = State.solved(real), show = (at: string) => { for (const [k, x] of Object.entries({ whole: wholeShare(st), inner: innerShare(st), solid: solidShare(st), home: homeShare(st), purity: purity(st) })) add(at + k, x); };
      sc.turns.forEach((t, i) => { if (i === sc.mixed && name === 'new') show('mid '); if (!st.apply(t)) throw new Error(`blocked ${t.name}`); });
      show(''); add('turns', sc.turns.length); add('mixed', sc.mixed); add('shape', st.inShape() ? 1 : 0); add('free', st.free().length); worst = Math.max(worst, wholeShare(st));
      for (const [k, x] of Object.entries(together(st, p))) add(k, x);
    }
    console.log(`${name}: slowest ${slow.toFixed(0)} ms, longest ${long}, worst whole ${worst.toFixed(3)}\n   ` + Object.entries(sum).map(([k, x]) => `${k} ${x.toFixed(x > 9 ? 0 : 3)}`).join(' | '));
  }
});
