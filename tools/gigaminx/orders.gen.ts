/**
 * Orders of a few sequences and which pieces they move, to back the panel examples with facts.
 *
 *   npx vitest run -c tools/gigaminx/vitest.config.ts orders
 */
import { it } from 'vitest';
import { parseSequence } from '../../src/gigaminx/notation';
import { PIECES, PIECE_KINDS } from '../../src/gigaminx/pieces';
import { GigaminxState } from '../../src/gigaminx/state';

it('orders', () => {
  for (const text of ["R U R' U'", "r u r' u'", "[2R, U]", "[2R, U']", "[r, U]", "[R, U]", "R2 2U R2' 2U'", "[[2R, U], DL]", "R U2 R' U'"]) {
    const seq = parseSequence(text);
    const s = GigaminxState.solved();
    let n = 0;
    do {
      for (const m of seq) s.apply(m);
      n++;
    } while (!s.isSolved() && n < 2000);
    const once = GigaminxState.solved();
    for (const m of seq) once.apply(m);
    const moved: Record<string, number> = {};
    PIECES.forEach((p, i) => {
      const a = once.point(i);
      if (Math.hypot(a[0] - p.rep[0], a[1] - p.rep[1], a[2] - p.rep[2]) > 1e-6) moved[p.kind] = (moved[p.kind] ?? 0) + 1;
    });
    console.log(text.padEnd(18), 'order', n, PIECE_KINDS.map((k) => `${k} ${moved[k] ?? 0}`).join(' '));
  }
});
