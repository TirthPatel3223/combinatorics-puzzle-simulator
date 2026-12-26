/**
 * How far random turns mix, by scramble length, over 400 seeds each.
 *
 *   npx vitest run -c tools/voidpent/vitest.config.ts mixing --silent=false
 */
import { it } from 'vitest';
import { measure } from '../../src/voidpent/mixing';
import { scrambleMoves, seeded } from '../../src/voidpent/scramble';
import { VoidState } from '../../src/voidpent/state';

it('measures mixing', () => {
  const lines: string[] = [];
  for (const length of [4, 8, 12, 16, 20, 30, 40, 60, 200]) {
    const all = Array.from({ length: 400 }, (_, seed) => {
      const s = VoidState.solved();
      for (const m of scrambleMoves(seeded(seed * 7919 + 11), length)) s.apply(m);
      return measure(s);
    });
    const mean = (f: (m: ReturnType<typeof measure>) => number) => all.reduce((a, m) => a + f(m), 0) / all.length;
    lines.push(
      `${length}: off ${mean((m) => m.offHome).toFixed(3)}  centre-corner ${mean((m) => m.together['centre-corner']).toFixed(3)}  corner-corner ${mean((m) => m.together['corner-corner']).toFixed(3)}` +
        `  chunk mean ${mean((m) => m.largestChunk).toFixed(2)} max ${Math.max(...all.map((m) => m.largestChunk))}  calmest side ${mean((m) => m.calmestSide).toFixed(3)} min ${Math.min(...all.map((m) => m.calmestSide)).toFixed(2)}`,
    );
  }
  console.log(lines.join('\n'));
});
