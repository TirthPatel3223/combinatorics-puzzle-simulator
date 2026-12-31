import { describe, expect, it } from 'vitest';
import { type Timing, deal, plan } from '../tools/test/deal.mjs';
import { fingerprints } from '../tools/test/fingerprint.mjs';
import { type Report, mergeLedgers } from '../tools/test/ledger.mjs';
import { type Task, unitsOf, unitsOfPart } from '../tools/test/parts.mjs';

describe('the tests of a deploy', () => {
  it('are dealt out completely, each once, in parts of about the same length', () => {
    const items = Array.from({ length: 97 }, (_, i) => i);
    const cost = (i: number) => 1 + ((i * 37) % 50);
    const parts = deal(items, 10, cost);
    expect(parts.flat().sort((a, b) => a - b)).toEqual(items);
    const sums = parts.map((p) => p.reduce((s, i) => s + cost(i), 0));
    expect(Math.max(...sums) - Math.min(...sums)).toBeLessThan(50);
  });

  it('leave no part of a long file out, and give no machine two parts of one', () => {
    const long = (n: number, s: number): Timing => ({ base: 1, cases: Object.fromEntries(Array.from({ length: n }, (_, i) => [`case ${i}`, s])) });
    const known: Record<string, Timing> = { a: long(40, 3), b: long(2, 30), c: long(1, 50), d: 4, e: 0.1 };
    const paths = [...Object.keys(known), 'new', ...Array.from({ length: 60 }, (_, i) => `small ${i}`)];
    for (const machines of [1, 3, 18]) {
      const dealt = plan(paths, machines, known);
      expect(dealt).toHaveLength(machines);
      for (const own of dealt) expect(new Set(own.map((u) => u.path)).size).toBe(own.length);
      for (const path of paths) {
        const parts = dealt.flat().filter((u) => u.path === path);
        expect(parts.map((u) => u.part).sort((a, b) => a - b), path).toEqual(Array.from({ length: parts[0].of }, (_, i) => i + 1));
      }
      if (machines === 18) expect(dealt.flat().filter((u) => u.path === 'a').length).toBeGreaterThan(5);
    }
    expect(plan([], 4, known).flat()).toEqual([]);
  });

  it('run every case of a file in exactly one of its parts, also cases that are new or have the same name', () => {
    const test = (name: string): Task => ({ name, type: 'test' });
    const suite = (name: string, ...tasks: Task[]): Task => ({ name, type: 'suite', tasks });
    const file = { tasks: [test('one'), suite('s', test('two'), test('two'), suite('t', test('three'))), suite('whole', test('four'), test('five')), test('one')] };
    const units = unitsOf(file, (t) => t.name === 'whole');
    expect(units.map((u) => u.name)).toEqual(['one', 's > two', 's > two (2)', 's > t > three', 'whole', 'one (2)']);
    for (const of of [2, 3, 8]) {
      const parts = Array.from({ length: of }, (_, i) => [...unitsOfPart(units, i + 1, of, { 'one': 3, 's > two': 5, 'whole': 2, 'gone': 9 })]);
      expect(parts.flat().map((u) => u.name).sort()).toEqual(units.map((u) => u.name).sort());
    }
  });

  it('count a file as passed only if every part of it has, of the same code', () => {
    const report = (r: Partial<Report>): Record<string, Report> => ({ f: { part: 1, of: 2, print: 'new', state: 'pass', seconds: 9, all: 3, cases: { a: 8 }, reads: ['x'], ...r } });
    const before = { passed: { f: 'old', g: 'g' }, times: { f: 1, g: 2 }, reads: {} };
    const second = { part: 2, cases: { b: 5, c: 0 }, seconds: 7, reads: ['y'] };
    const good = mergeLedgers(before, [report({}), report(second)], 5);
    expect(good.passed).toEqual({ f: 'new', g: 'g' });
    expect(good.times).toEqual({ f: { base: 2, cases: { a: 8, b: 5 } }, g: 2 });
    expect(good.reads).toEqual({ f: ['x', 'y'] });
    const live = mergeLedgers(before, [report({ live: true, reads: [] }), report({ ...second, live: true, reads: [] })], 5);
    expect([live.passed.f, live.times.f]).toEqual(['new', 1]);
    for (const bad of [[report({})], [report({}), report({})], [report({}), report({ ...second, state: 'fail' })], [report({}), report({ ...second, print: 'other' })], [report({}), report({ ...second, all: 4 })], [report({ print: null }), report({ ...second, print: null })]]) {
      expect(mergeLedgers(before, bad, 5).passed.f).toBe('old');
    }
  });

  it('know every test file, and do not trust those that read files on their own', async () => {
    const own = Object.keys(import.meta.glob('./**/*.test.ts')).map((f) => `tests/${f.slice(2)}`);
    const now = await fingerprints('.');
    expect(Object.keys(now).sort()).toEqual([...own, 'tests/deployTests.test.ts'].sort());
    for (const f of ['tests/baked.test.ts', 'tests/landing.test.ts', 'tests/rungs.test.ts']) expect(now[f], f).toBeNull();
    for (const f of ['tests/history.test.ts', 'tests/sunfamily/mesh.test.ts']) expect(now[f], f).toMatch(/^[0-9a-f]{16}$/);
  });
});
