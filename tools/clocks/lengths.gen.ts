/** Writes a sample scramble and the scramble lengths to fit-out/clocks/lengths.txt. npx vitest run --config tools/clocks/vitest.config.ts tools/clocks/lengths.gen.ts */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { CLOCKS } from '../../src/clocks/ids';
import { independentDials, scramble } from '../../src/clocks/scramble';
import { specOf } from '../../src/clocks/specs';
it('lengths', () => {
  const out: string[] = [];
  for (const { id } of CLOCKS) {
    const s = specOf(id);
    const t = performance.now();
    const m = scramble(s);
    out.push([id, 'pin teeth', s.pinTeeth, 'free', independentDials(s), 'moves', m.length, 'chars', m.map((x) => x.name).join(' ').length, `${(performance.now() - t).toFixed(0)} ms`, m.slice(-12).map((x) => x.name).join(' ')].join(' '));
  }
  writeFileSync('fit-out/clocks/lengths.txt', out.join('\n'));
});
