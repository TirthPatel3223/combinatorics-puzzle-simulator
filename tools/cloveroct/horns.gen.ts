/**
 * How many horns can be turned at once? Horns never leave their disc, so this bounds how far the walk can go.
 * Every shape round one vertex is listed (its four discs only), then walks over the whole puzzle go for horns alone.
 *   npx vitest run --disable-console-intercept -c tools/cloveroct/vitest.config.ts horns
 */
import { it } from 'vitest';
import { jumbleWalk, stopRules } from '../../src/puzzle/jumble';
import { AXIS_NAMES, OCTA_ROTATIONS } from '../../src/cloveroct/geometry';
import { PIECES } from '../../src/cloveroct/pieces';
import { seededRng } from '../../src/cloveroct/rng';
import { turnedHorns } from '../../src/cloveroct/scramble';
import { CloverOctModel, CloverOctState, type Turn } from '../../src/cloveroct/state';

it.concurrent('one vertex', () => {
  const model = new CloverOctModel();
  const discs = ['RU', 'RF', 'RD', 'RB'].map((n) => AXIS_NAMES.indexOf(n));
  const key = (s: CloverOctState) => PIECES.map((_, i) => s.matrix(i).slice(0, 5).map((v) => Math.round(v * 1e3)).join()).join('|');
  let level = [CloverOctState.solved(model)];
  const seen = new Set([key(level[0])]);
  const count: Record<string, number> = {};
  for (let d = 1; d <= 7; d++) {
    const next: CloverOctState[] = [];
    for (const s of level) for (const k of discs) for (const x of s.stops(k, 1)) {
      const t = s.clone();
      t.apply(x.turn, false);
      const id = key(t);
      if (seen.has(id)) continue;
      seen.add(id);
      next.push(t);
      const n = `${turnedHorns(t)} turned, ${discs.filter((a) => t.canTurn(a)).length} free`;
      count[n] = (count[n] ?? 0) + 1;
    }
    level = next;
  }
  console.log('round one vertex:', seen.size, 'shapes', count);
});

it('whole puzzle', () => {
  const model = new CloverOctModel();
  for (const minFree of [1, 2, 4, 6]) {
    const rules = stopRules<Turn, CloverOctState>(OCTA_ROTATIONS, [0], (s) => s.freeAxes());
    const r = jumbleWalk(CloverOctState.solved(model), rules, seededRng(minFree), { moves: 250, minFree, walks: 3, patience: 250, heat: 0.01, penalty: (s) => 1 - turnedHorns(s) / 24 });
    console.log(`at least ${minFree} free: ${turnedHorns(r.state)} horns, ${r.state.freeAxes().length} free, ${r.moves.length} turns`);
  }
}, 60000);
