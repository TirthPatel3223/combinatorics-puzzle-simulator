/**
 * Which solved neighbours plain random turning ever parts, and what each algorithm parts.
 *   npx vitest run --disable-console-intercept -c tools/cloveroct/vitest.config.ts bonds
 */
import { it } from 'vitest';
import { ALGORITHMS, SYMMETRIES, algorithmTurns } from '../../src/cloveroct/algorithms';
import { PAIRS, joinedShares, seededRng } from '../../src/cloveroct/scramble';
import { CloverOctModel, CloverOctState } from '../../src/cloveroct/state';

it('bonds', () => {
  const model = new CloverOctModel();
  const row = (s: CloverOctState) => Object.values(joinedShares(s));
  for (const a of ALGORITHMS) {
    const s = CloverOctState.solved(model);
    for (const t of algorithmTurns(model, a, SYMMETRIES[0], false)) s.apply(t, false);
    console.log(`${a.name} parts: ${row(s).flatMap((x, k) => (x < 1 ? [`${PAIRS[k].name} ${Math.round((1 - x) * PAIRS[k].list.length)}`] : [])).join(', ') || 'nothing'}`);
  }
  const rng = seededRng(8);
  const first = PAIRS.map(() => Infinity);
  for (let w = 0; w < 12; w++) {
    const s = CloverOctState.solved(model);
    for (let i = 1; i <= 400; i++) {
      const free = s.freeAxes();
      const stops = s.stops(free[Math.floor(rng() * free.length)], rng() < 0.5 ? 1 : -1);
      if (!stops.length) continue;
      s.apply(stops[Math.floor(rng() * stops.length)].turn, false);
      row(s).forEach((x, k) => x < 1 && (first[k] = Math.min(first[k], i)));
    }
  }
  console.log('random turning, first parted after (turns):', PAIRS.map((p, k) => `${p.name} ${first[k]}`).join(', '));
}, 60000);
