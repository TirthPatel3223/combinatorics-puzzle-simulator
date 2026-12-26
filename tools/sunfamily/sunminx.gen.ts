/**
 * For comparison: the Sunminx's own scramble (src/sunminx) measured the way mixing.gen.ts measures these
 * three, i.e. which neighbours of the solved puzzle still sit together.
 *
 *   npx vitest run -c tools/sunfamily/vitest.config.ts tools/sunfamily/sunminx --disableConsoleIntercept
 */
import { it } from 'vitest';
import { type Mat3, mat3Mul, mat3Transpose, mat3Vec } from '../../src/puzzle/vec';
import { PIECES, SHAPES, shapeSamples } from '../../src/sunminx/pieces';
import { scramble } from '../../src/sunminx/scramble';
import { SunminxState } from '../../src/sunminx/state';

it('measures the Sunminx', () => {
  const solved = SunminxState.solved();
  const kind = (id: number) => SHAPES[PIECES[id].shape].kind;
  const ids = PIECES.flatMap((p, id) => (p.colors.length ? [id] : []));
  const at = ids.reduce((m, id) => m.set(id, mat3Vec(solved.orientation(id), shapeSamples()[PIECES[id].shape].centre)), new Map<number, readonly number[]>());
  const far = (a: number, b: number) => Math.hypot(...at.get(a)!.map((v, i) => v - at.get(b)![i]));
  const pairs: { a: number; b: number; kind: string; between: Mat3 }[] = [];
  const join = (a: number, others: number[], n: number, name: string) => {
    for (const b of others.sort((p, q) => far(a, p) - far(a, q)).slice(0, n)) pairs.push({ a, b, kind: name, between: mat3Mul(mat3Transpose(solved.orientation(a)), solved.orientation(b)) });
  };
  for (const a of ids) {
    for (const f of PIECES[a].colors) {
      const on = (k: string) => ids.filter((b) => kind(b) === k && PIECES[b].colors[0] === f);
      if (kind(a) === 'edge') join(a, on('kite'), 2, 'edge-kite');
      if (kind(a) === 'corner') join(a, on('kite'), 2, 'corner-kite');
      if (kind(a) === 'centre') join(a, on('sliver'), 10, 'centre-petal');
      if (kind(a) === 'kite') join(a, on('sliver'), 2, 'kite-petal');
    }
  }
  const sum: Record<string, [number, number]> = {};
  const seeds = 10;
  let whole = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const s = SunminxState.solved();
    for (const step of scramble(seed)) s.carry(step.move, step.moving);
    const kites = new Map<number, number>();
    for (const p of pairs) {
      const now = mat3Mul(mat3Transpose(s.orientation(p.a)), s.orientation(p.b));
      const same = now.every((v, i) => Math.abs(v - p.between[i]) < 1e-4);
      const row = (sum[p.kind] ??= [0, 0]);
      row[0] += same ? 1 : 0;
      row[1]++;
      if (p.kind === 'edge-kite') kites.set(p.a, (kites.get(p.a) ?? 0) + (same ? 1 : 0));
    }
    whole += [...kites.values()].filter((n) => n === 4).length / seeds;
  }
  console.log(`Sunminx, shipped scramble: still together ${Object.entries(sum).map(([k, [n, all]]) => `${k} ${((100 * n) / all).toFixed(0)}% of ${all / seeds}`).join(', ')}; edges with all four kites ${whole.toFixed(1)} of 30`);
});
