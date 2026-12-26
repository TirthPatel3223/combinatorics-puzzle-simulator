/**
 * What the scramble's algorithms can do between them: which pieces each one moves, and how many places a piece of each kind can
 * get to by them (all symmetries, both directions). npx vitest run --disable-console-intercept -c tools/cloveroct/vitest.config.ts orbits
 */
import { it } from 'vitest';
import { ALGORITHMS, SYMMETRIES, algorithmTurns } from '../../src/cloveroct/algorithms';
import { PIECES, SHAPES } from '../../src/cloveroct/pieces';
import { CloverOctModel, CloverOctState } from '../../src/cloveroct/state';
import { length, sub } from '../../src/puzzle/vec';

it('orbits', () => {
  const model = new CloverOctModel();
  const root = PIECES.map((_, i) => i);
  const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])));
  for (const a of ALGORITHMS) {
    let row = '';
    for (const g of SYMMETRIES) {
      const s = CloverOctState.solved(model);
      const turns = algorithmTurns(model, a, g, false);
      for (const t of turns) if (!s.apply(t)) throw new Error(`${a.name} blocked`);
      if (!s.isOctahedron()) throw new Error(`${a.name} not back in shape`);
      const count = new Map<string, number>();
      PIECES.forEach((p, i) => {
        const c = s.center(i);
        const to = PIECES.findIndex((q) => SHAPES[q.shape].name === SHAPES[p.shape].name && length(sub(q.center, c)) < 1e-3);
        if (to < 0) throw new Error('off the grid');
        if (to !== i) count.set(SHAPES[p.shape].name, (count.get(SHAPES[p.shape].name) ?? 0) + 1);
        root[find(i)] = find(to);
      });
      if (!row) row = `${turns.length} turns: ${[...count].map(([k, n]) => `${k} ${n}`).join(', ')}`;
    }
    console.log(`${a.name}: ${row}`);
  }
  const names = [...new Set(SHAPES.map((x) => x.name))];
  for (const n of names) {
    const sizes = new Map<number, number>();
    PIECES.forEach((p, i) => SHAPES[p.shape].name === n && sizes.set(find(i), (sizes.get(find(i)) ?? 0) + 1));
    console.log(`${n}: groups of places ${[...sizes.values()].join()}`);
  }
}, 60000);
