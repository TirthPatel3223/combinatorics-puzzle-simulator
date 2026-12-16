/** Orders of a few short sequences, for the panel's examples. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { parseSequence } from '../../src/megaminx/notation';
import { PIECES } from '../../src/megaminx/pieces';
import { MegaminxState } from '../../src/megaminx/state';

const sig = (s: MegaminxState) => PIECES.map((_, i) => s.poseIndex(i)).join(',');

it('orders', () => {
  const out: string[] = [];
  for (const text of ["R U R' U'", 'R U', 'R2 U2', "R2 U2'", "R U2 R' U2'", "R U R' U R U2 R'", "R U' R' U'", 'R L', "R BR' R' BR", "R D", "R U R' U' L' U' L U", 'R++ D++', "R++ D--"]) {
    const alg = parseSequence(text);
    const s = MegaminxState.solved();
    const solved = sig(s);
    let n = 0;
    do {
      for (const m of alg) s.apply(m);
      n++;
    } while (sig(s) !== solved && n < 1000);
    out.push(`${text} | order ${n}`);
  }
  mkdirSync('fit-out/megaminx', { recursive: true });
  writeFileSync('fit-out/megaminx/orders.txt', out.join('\n'));
});
