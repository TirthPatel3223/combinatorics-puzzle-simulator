/**
 * What the joined discs of the Bandaged Gear Orbits still allow: breadth first over the places of the half discs alone.
 * And how well scrambles of different lengths mix: the share of pieces away from home, with the lowest share of a single piece.
 * npx vitest run --config tools/gearworks/vitest.config.ts halves
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { JOINS, bandagedOrbit } from '../../src/gearworks/halves';
import { applyAll, mulberry32 } from '../../src/gearworks/machine';
import { orbit } from '../../src/gearworks/orbit';

const F = ['U', 'D', 'L', 'R', 'F', 'B'] as const;
const LIMIT_MS = 40_000;

it('places of the halves', () => {
  const lines: string[] = [];
  const say = (...x: unknown[]): void => {
    lines.push(x.join(' '));
    mkdirSync('fit-out/gearworks', { recursive: true });
    writeFileSync('fit-out/gearworks/halves.txt', lines.join('\n'));
  };
  for (const [name, halves] of [['Bandaged-2', { U: 0, D: 0 }], ['Bandaged-4', { F: 0, B: 0, L: 2, R: 2 }]] as const) {
    const k = orbit({ halves });
    const count = (part: string): number => k.bodies.filter((b) => b.part === part).length;
    say(name, count('half'), 'halves', count('quarter'), 'quarters; free when solved:', F.filter((f) => !k.blocked(k.solved(), { name: f, n: 1 })).join(''));
    const ids = k.bodies.filter((b) => b.part === 'half').map((b) => b.id);
    const key = (s: number[]): string => String.fromCharCode(...ids.map((i) => s[i]).sort((a, b) => a - b));
    const seen = new Set([key(k.solved())]);
    let edge = [k.solved()];
    const first: Partial<Record<string, number>> = {};
    const patterns: Record<string, number> = {};
    const t0 = Date.now();
    for (let depth = 0; edge.length && Date.now() - t0 < LIMIT_MS && seen.size < 400_000; depth++) {
      const next: number[][] = [];
      for (const s of edge) {
        const free = F.filter((f) => !k.blocked(s, { name: f, n: 1 }));
        patterns[free.join('')] = (patterns[free.join('')] ?? 0) + 1;
        for (const f of free) {
          first[f] ??= depth;
          for (const n of [1, 2, -1]) {
            const t = [...s];
            k.apply(t, { name: f, n });
            const q = key(t);
            if (!seen.has(q)) (seen.add(q), next.push(t));
          }
        }
      }
      edge = next;
      say(`  after ${depth + 1} turns: ${next.length} new, ${seen.size} in all`);
    }
    say(name, edge.length ? 'CUT OFF' : 'COMPLETE', seen.size, 'turns before a face is first free:', JSON.stringify(first), 'free faces by position:', JSON.stringify(patterns));
  }
});

it('mixing by the number of turns', () => {
  const lines: string[] = [];
  for (const [name, joins] of Object.entries(JOINS)) {
    for (const length of [4, 8, 12, 16, 20, 30, 40, 60, 80, 200]) {
      const k = bandagedOrbit({ ...joins, length });
      const [home, SEEDS] = [k.solved(), 400];
      const away = home.map(() => 0);
      for (let seed = 0; seed < SEEDS; seed++) applyAll(k, k.solved(), k.scramble(mulberry32(seed))).forEach((x, i) => (away[i] += Number(x !== home[i])));
      const by = (part: string): string => {
        const ids = k.bodies.filter((b) => b.part === part && away[b.id]).map((b) => away[b.id] / SEEDS);
        return `${part} ${(ids.reduce((a, b) => a + b, 0) / ids.length).toFixed(3)} (${Math.min(...ids).toFixed(2)}, ${ids.length} pieces)`;
      };
      lines.push(`${name} ${length} turns: ${['corner', 'edge', 'quarter', 'half'].map(by).join('  ')}`);
    }
  }
  mkdirSync('fit-out/gearworks', { recursive: true });
  writeFileSync('fit-out/gearworks/halves-mixing.txt', lines.join('\n'));
});
