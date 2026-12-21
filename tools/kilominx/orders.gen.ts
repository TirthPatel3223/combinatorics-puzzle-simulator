/** Prints what the panel's examples do, so the tests can pin it. npx vitest run -c tools/kilominx/vitest.config.ts orders */
import { writeFileSync, mkdirSync } from 'node:fs';
import { it } from 'vitest';
import { parseSequence } from '../../src/kilominx/notation';
import { PIECES } from '../../src/kilominx/pieces';
import { KilominxState } from '../../src/kilominx/state';
import { EXAMPLES } from '../../src/kilominx/ui/panel';

it('orders', () => {
  const lines = EXAMPLES.map((e) => {
    const s = KilominxState.solved();
    const moves = parseSequence(e.text);
    for (const m of moves) s.apply(m);
    const moved = PIECES.map((p, i) => [p.kind, s.poseIndex(i)] as const).filter((x) => x[1] !== 0);
    const count = (k: string) => moved.filter((x) => x[0] === k).length;
    let order = 1;
    const t = s.clone();
    while (!t.isSolved() && order < 2000) {
      for (const m of moves) t.apply(m);
      order++;
    }
    return `${e.name}: ${e.text} -> corners ${count('corner')} edges ${count('edge')} centres ${count('centre')}, order ${order}, wrong ${s.wrongStickers()}`;
  });
  mkdirSync('fit-out/kilominx', { recursive: true });
  writeFileSync('fit-out/kilominx/orders.txt', lines.join('\n') + '\n');
});
