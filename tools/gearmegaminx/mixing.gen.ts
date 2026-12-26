/** npx vitest run -c tools/gearmegaminx/vitest.config.ts mixing   -> fit-out/gearmegaminx/mixing.json */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { NEIGHBOURS } from '../../src/gearmegaminx/scramble';
import { measure } from './mixing';

it('measures the scramble', () => {
  const counts = Object.fromEntries(Object.entries(NEIGHBOURS).map(([k, v]) => [k, v.length]));
  writeFileSync('fit-out/gearmegaminx/mixing.json', JSON.stringify({ counts, used: measure(1000), withoutRedraw: measure(1000, true) }, null, 1));
});
