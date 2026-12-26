/** Writes the specs for the Python tools to fit-out/clocks/specs.json. npx vitest run --config tools/clocks/vitest.config.ts tools/clocks/specs.gen.ts */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { CLOCKS } from '../../src/clocks/ids';
import { specOf } from '../../src/clocks/specs';
it('specs', () => {
  mkdirSync('fit-out/clocks', { recursive: true });
  writeFileSync('fit-out/clocks/specs.json', JSON.stringify(Object.fromEntries(CLOCKS.map(({ id }) => [id, specOf(id)]))));
});
