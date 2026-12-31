import { describe, expect, it } from 'vitest';
import { deal } from '../tools/test/deal.mjs';
import { fingerprints } from '../tools/test/fingerprint.mjs';

describe('the tests of a deploy', () => {
  it('are dealt out completely, each once, in parts of about the same length', () => {
    const items = Array.from({ length: 97 }, (_, i) => i);
    const cost = (i: number) => 1 + ((i * 37) % 50);
    const parts = deal(items, 10, cost);
    expect(parts.flat().sort((a, b) => a - b)).toEqual(items);
    const sums = parts.map((p) => p.reduce((s, i) => s + cost(i), 0));
    expect(Math.max(...sums) - Math.min(...sums)).toBeLessThan(50);
  });

  it('know every test file, and do not trust those that read files on their own', async () => {
    const own = Object.keys(import.meta.glob('./**/*.test.ts')).map((f) => `tests/${f.slice(2)}`);
    const now = await fingerprints('.');
    expect(Object.keys(now).sort()).toEqual([...own, 'tests/deployTests.test.ts'].sort());
    for (const f of ['tests/baked.test.ts', 'tests/landing.test.ts', 'tests/rungs.test.ts']) expect(now[f], f).toBeNull();
    for (const f of ['tests/history.test.ts', 'tests/sunfamily/mesh.test.ts']) expect(now[f], f).toMatch(/^[0-9a-f]{16}$/);
  });
});
