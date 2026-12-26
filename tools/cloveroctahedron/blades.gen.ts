/**
 * What a blade can do: it lies in one disc only, so its angle there says everything. Prints which overlapping
 * discs it leaves clear at each angle; bound.py turns that into the most blades that can be out at once.
 * Then how low jumbling walks bring the share of petals still beside their blade.
 */
import { it } from 'vitest';
import { AXES, AXIS_NAMES, NEIGHBOURS, OCTA_ROTATIONS } from '../../src/cloveroctahedron/geometry';
import { PIECES, SHAPES } from '../../src/cloveroctahedron/pieces';
import { joinedShares, placedShare, scramble, seededRng } from '../../src/cloveroctahedron/scramble';
import { CloverOctModel, CloverOctState, type Turn } from '../../src/cloveroctahedron/state';
import { rotation } from '../../src/curvy/orient';
import { jumbleWalk, stopRules } from '../../src/puzzle/jumble';

it('blades', () => {
  const model = new CloverOctModel();
  const solved = CloverOctState.solved(model);
  const mine = PIECES.findIndex((p) => SHAPES[p.shape].name === 'blade');
  const disc = AXES.findIndex((_, k) => solved.members(k).includes(mine));
  let elsewhere = 0;
  const rows: string[] = [];
  for (let d = 0; d < 3600; d++) {
    const t = (d * Math.PI) / 1800;
    const turned = model.table.mul(model.table.intern(rotation(AXES[disc], Math.cos(t), Math.sin(t))), model.solvedOrientIds[mine]);
    const r = model.relation(PIECES[mine].shape, turned);
    if (r.inside & ~(1 << disc)) elsewhere++;
    const clear = NEIGHBOURS[disc].flatMap((j) => (r.straddle & (1 << j) ? [] : [AXIS_NAMES[j]])).join(' ') || 'none';
    if (rows.at(-1)?.split(': ')[1] !== clear) rows.push(`${(d / 10).toFixed(1)}: ${clear}`);
  }
  console.log(`blade of ${AXIS_NAMES[disc]}: inside another disc at ${elsewhere} of 3600 angles; discs left clear, from angle\n${rows.join('\n')}`);
});

it('walks', () => {
  const model = new CloverOctModel();
  const rules = stopRules<Turn, CloverOctState>(OCTA_ROTATIONS, PIECES.map((_, i) => i), (s) => s.freeAxes());
  const seen = new Map<string, number>();
  let home = 1;
  const t0 = performance.now();
  for (let seed = 0; performance.now() - t0 < 40_000; seed++) {
    const start = CloverOctState.solved(model);
    const { turns, mixed } = scramble(model, seededRng(seed));
    turns.slice(0, mixed).forEach((t) => start.apply(t));
    for (let w = 0; w < 10; w++) {
      const { state } = jumbleWalk(start, rules, seededRng(100 * seed + w), { moves: 100, minMoves: 40, minFree: 4, patience: 100 });
      const share = joinedShares(state)['petal and blade'].toFixed(2);
      seen.set(share, (seen.get(share) ?? 0) + 1);
      home = Math.min(home, placedShare(state, ['blade']));
    }
  }
  console.log('petal and blade together, share: walks', [...seen].sort(), '; least blades at home', home);
}, 100_000);
