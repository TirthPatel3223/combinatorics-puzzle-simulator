import { it } from 'vitest';
import { mulberry32 } from '../../src/puzzle/moves';

/** Does the listed text of a scramble replay to the same position? `ONLY=name N=seeds`. */
const LANLAN = ['butterflower', 'sunflower', 'biyiniao', 'shuangfeiyan', 'masterclover', 'ajmorphix', 'flowercopter'];
const only = process.env.ONLY!.split(',');
const N = Number(process.env.N ?? 20);
const same = (a: ArrayLike<number>, b: ArrayLike<number>) => Array.from(a).every((x, k) => Math.abs(x - b[k]) < 1e-6);

it('replay', { timeout: 600_000 }, async () => {
  for (const f of only) {
    const S: any = await import(`../../src/${f}/scramble.ts`);
    const st: any = await import(`../../src/${f}/state.ts`);
    const Pc: any = await import(`../../src/${f}/pieces.ts`);
    const Model: any = Object.entries(st).find(([k]) => k.endsWith('Model'))?.[1];
    const State: any = Object.entries(st).find(([k]) => k.endsWith('State'))![1];
    const model = LANLAN.includes(f) ? new Model() : Pc.buildModel(f === 'curvy' ? 'plus' : undefined);
    const t0 = performance.now();
    let bad = 0, n = 0, first = '';
    for (let seed = 1; seed <= N && performance.now() - t0 < 45_000; seed++, n++) {
      const rng = mulberry32(seed * 7919);
      const s = LANLAN.includes(f) ? S.scramble(model, rng) : f === 'curvy' ? S.generateCurvyScramble(model, rng) : S.generateScramble(model, rng, f === 'deceth' ? 'jumble' : undefined);
      const a = State.solved(model);
      for (const t of s.turns) a.apply(t);
      try {
        const b = State.solved(model);
        if (LANLAN.includes(f)) for (const t of S.playSequence(model, s.text)) b.apply(t);
        else {
          const No: any = await import(`../../src/${f}/notation.ts`);
          const p = No.parseTurns(s.text);
          if (!p.ok) throw new Error(p.error);
          for (const t of p.turns) { const r = No.resolveTurn(b, t); if (!r.ok) throw new Error(r.reason); b.apply(r.turn); }
        }
        const count = (Pc.PIECES ?? model.pieces).length;
        for (let i = 0; i < count; i++) if (!same(a.matrix(i), b.matrix(i))) throw new Error('different position');
      } catch (e) { bad++; first ||= `seed ${seed}: ${(e as Error).message.slice(0, 60)}`; }
    }
    console.log(`| ${f} ${bad}/${n} bad ${first}`);
  }
});
