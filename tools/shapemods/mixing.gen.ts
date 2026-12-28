/**
 * How well the scrambles of mixing.ts mix. Writes 20000 scrambles of the 2x2 Constrained for `constrained.mjs mix`, which knows
 * how far every state is from solved, and compares those of the Bandaged Circle with walks of 100 rounds.
 *   npx vitest run --config tools/shapemods/vitest.config.ts tools/shapemods/mixing.gen.ts   -> fit-out/kanyon2/mixing.txt
 */
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { type Circles, areTogether, isLocked, mixCircle, mixConstrained, play, shapeMap, solvedCircles } from '../../src/shapemods/mixing';
import { mulberry32 } from '../../src/shapemods/scramble';

mkdirSync('fit-out/kanyon2', { recursive: true });
writeFileSync('fit-out/kanyon2/mixing.txt', '');
const say = (line: string) => appendFileSync('fit-out/kanyon2/mixing.txt', `${line}\n`);

it('constrained', () => {
  const map = shapeMap();
  const depths = [...map.values()].reduce<number[]>((n, d) => ((n[d] = (n[d] ?? 0) + 1), n), []);
  say(`${map.size} shapes, by slices from the square one: ${depths.join(' ')}`);
  const rng = mulberry32(7);
  const from = performance.now();
  const all = Array.from({ length: 20000 }, () => mixConstrained(rng));
  say(`${((performance.now() - from) / 20000).toFixed(2)} ms each`);
  const mean = (f: (s: (typeof all)[number]) => number) => (all.reduce((n, s) => n + f(s), 0) / all.length).toFixed(1);
  say(`slices ${mean((s) => s.filter((t) => t.slice).length)}, single turns ${mean((s) => s.reduce((n, t) => n + (t.x % 12 ? 1 : 0) + (t.y % 12 ? 1 : 0) + (t.slice ? 1 : 0), 0))}`);
  writeFileSync('fit-out/kanyon2/scrambles.txt', all.map((s) => s.map((t) => `${t.x},${t.y}${t.slice ? '/' : ''}`).join(' ')).join('\n'));
});

const EDGES = new Set([0, 2, 4, 7, 8, 10, 12, 15]);
/** Numbers that tell a mixed puzzle from a fresh one. */
const facts = ({ rings, circles }: Circles): Record<string, number> => {
  const order = (a: readonly Int8Array[], edges: boolean) => {
    const seq = a.flatMap((l) => [...l].filter((v, i) => v !== l[(i + 11) % 12] && EDGES.has(v) === edges));
    let n = 0;
    seq.forEach((x, i) => seq.slice(i + 1).forEach((y) => (n += x > y ? 1 : 0)));
    return n;
  };
  const on = (a: Int8Array, below: boolean) => [...a].filter((v) => v >= 8 === below).length / 12;
  const kinds = (a: Int8Array) => new Set([...a].filter((v) => EDGES.has(v))).size;
  // How often a wedge of the circle still lies under its own piece of the ring.
  const own = rings.reduce((n, r, l) => n + r.reduce((m, v, i) => m + (v === circles[l][i] ? 1 : 0), 0), 0) / 24;
  return {
    'ring above from above': on(rings[0], false),
    'circle above from above': on(circles[0], false),
    'wedges under their piece': own,
    'fused together': +areTogether({ rings, circles }),
    'top ring has 4 edges': +(kinds(rings[0]) === 4),
    'top circle has 4 edges': +(kinds(circles[0]) === 4),
    'odd ring edges': order(rings, true) % 2,
    'odd circle edges': order(circles, true) % 2,
    'odd ring corners': order(rings, false) % 2,
    'ring edges out of order': order(rings, true) / 28,
    'circle edges out of order': order(circles, true) / 28,
    'some circle free': +(!isLocked(rings[0]) || !isLocked(rings[1])),
  };
};
it('circle', () => {
  const run = (first: number, rounds: number, times: number) => {
    const sum: Record<string, number> = {};
    let [slices, turns] = [0, 0];
    for (let i = 0; i < times; i++) {
      const s = mixCircle(mulberry32(1000 * first + 31 * rounds + i * 7919), first, rounds);
      let at = solvedCircles();
      for (const t of s) at = play(at, t)!;
      for (const [k, v] of Object.entries(facts(at))) sum[k] = (sum[k] ?? 0) + v / times;
      slices += s.filter((t) => t.slice).length / times;
      turns += s.reduce((n, t) => n + [t.x, t.y, t.u, t.d, t.slice].filter(Boolean).length, 0) / times;
    }
    return { sum, slices, turns };
  };
  const cases = [[14, 0], [30, 0], [60, 0], [8, 5], [12, 8], [12, 10], [12, 14], [16, 20], [20, 100]].map(([a, b]) => ({ name: `${a}+${b}`, ...run(a, b, b > 99 ? 1200 : 2000) }));
  say(' '.repeat(28) + cases.map((c) => c.name.padStart(8)).join(''));
  for (const k of Object.keys(cases[0].sum)) say(k.padEnd(28) + cases.map((c) => c.sum[k].toFixed(3).padStart(8)).join(''));
  say('slices'.padEnd(28) + cases.map((c) => c.slices.toFixed(0).padStart(8)).join(''));
  say('single turns'.padEnd(28) + cases.map((c) => c.turns.toFixed(0).padStart(8)).join(''));
}, 100000);
