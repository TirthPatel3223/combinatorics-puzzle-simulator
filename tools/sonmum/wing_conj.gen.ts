import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import type { SliceId } from '../../src/mixup/geometry';
import { sonMumMixing } from '../../src/mixup/sonmumScramble';
import { mulberry32 } from '../../src/puzzle/moves';

type Mv = [SliceId, number];
const parse = (s: string): Mv[] => s.trim().split(/\s+/).map((t) => [t.replace(/-?\d+$/, '') as SliceId, Number(t.match(/-?\d+$/)![0])]);
const inv = (m: Mv[]): Mv[] => [...m].reverse().map(([a, b]) => [a, -b]);
const show = (m: Mv[]) => m.map(([a, b]) => a + b).join(' ');

/** Nested conjugates S [45° turn, inner turns, 45° undone] S^-1 that end cube-shaped with a wing off its bar. */
it('wing-splitting nested conjugates', () => {
  const spec = getMixupSpec('son-mum-v2');
  const rng = mulberry32(Number(process.env.SEED ?? 1));
  const pick = <T>(a: readonly T[]): T => a[Math.floor(rng() * a.length)];
  const setups = (process.env.SETUPS ?? 'E1 R1 U-1 R-1 E-1 F1|E1 R1 U-1 R-1 E-1 F-1|E1 R1 U-1 R-1 E-1 F2|E1 R1 U-1 R-1 E-1').split('|').map(parse);
  const found = new Map<string, number>();
  const tries = Number(process.env.TRIES ?? 20000);
  for (let n = 0; n < tries; n++) {
    const S = pick(setups);
    const t = MixupState.solved(spec);
    if (!S.every(([a, b]) => t.tryTurn(a, b))) continue;
    const body: Mv[] = [];
    const undo: Mv[] = [];
    const firsts = process.env.FIRSTS ? parse(process.env.FIRSTS) : null;
    const first: Mv = firsts ? pick(firsts) : [pick(['E', 'M', 'S'] as SliceId[]), pick([1, -1, 3, -3])];
    if (!t.tryTurn(...first)) continue;
    body.push(first);
    undo.unshift([first[0], -first[1]]);
    const inner = 1 + Math.floor(rng() * Number(process.env.INNER ?? 3));
    let ok = true;
    for (let k = 0; k < inner && ok; k++) {
      const legal = t.slices.filter((s) => t.checkTurn(s.id, 1).ok);
      const s = pick(legal);
      const st = s.stepOrder === 4 ? pick([1, -1, 2]) : pick([1, -1, 2, -2, 3, -3, 4]);
      ok = t.tryTurn(s.id, st);
      if (ok) {
        body.push([s.id, st]);
        if (s.stepOrder === 8 && st % 2 !== 0) undo.unshift([s.id, -st]);
      }
    }
    if (!ok) continue;
    const tail = [...undo, ...inv(S)];
    if (!tail.every(([a, b]) => t.tryTurn(a, b))) continue;
    const m = sonMumMixing(t);
    if (!m.cubic || m.wingsApart === 0) continue;
    const key = show([...S, ...body, ...tail]);
    found.set(key, m.wingsApart);
  }
  console.log(`found ${found.size}`);
  for (const [k, w] of [...found].slice(0, 15)) console.log(`${w} wings: ${k}`);
});
