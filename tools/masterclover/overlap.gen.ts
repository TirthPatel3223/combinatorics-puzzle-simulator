/**
 * The legality check on the real meshes: a long random walk with many jumbling turns, intersecting
 * every moving piece with every nearby still piece in the middle and at the end of each turn.
 * A blocked turn the sample points failed to catch would show up as overlap.
 *
 *   npx vitest run -c tools/masterclover/vitest.config.ts overlap --disableConsoleIntercept
 */

import type { Manifold, Mat4 } from 'manifold-3d';
import { expect, it } from 'vitest';
import { rotation } from '../../src/curvy/orient';
import { type Mat3, mat3Mul } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';
import { MM } from '../../src/masterclover/config';
import { AXES, cutAxis } from '../../src/masterclover/geometry';
import { PIECES, SHAPES } from '../../src/masterclover/pieces';
import { buildShapeSolid } from '../../src/masterclover/render/csg';
import { scramble, seededRng } from '../../src/masterclover/scramble';
import { MasterCloverModel, MasterCloverState, type Turn } from '../../src/masterclover/state';

const LIMIT_MM3 = 0.01;
const mat4 = (m: Mat3): Mat4 => [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1];
const MOVES = Number(process.env.OVERLAP_MOVES ?? 250);

it('never overlaps a moving piece with a still one', async () => {
  const wasm = await loadManifoldKernel();
  const shapes = SHAPES.map((_, i) => buildShapeSolid(wasm, i));
  const model = new MasterCloverModel();
  const rng = seededRng(7);
  let state = MasterCloverState.solved(model);
  let worst = 0;
  let checked = 0;
  let jumbles = 0;
  let minFree = 24;

  /** Largest overlap (mm³) between the pieces moved by `turn`, at `fraction` of it, and the rest. */
  const overlapAt = (turn: Turn, fraction: number): number => {
    const axis = AXES[cutAxis(turn.cut)];
    const a = turn.angle * fraction;
    const r = rotation(axis, Math.cos(a), Math.sin(a));
    const moving = new Set(state.members(turn.cut));
    const still: { s: Manifold; box: ReturnType<Manifold['boundingBox']> }[] = [];
    const moved: typeof still = [];
    for (let i = 0; i < PIECES.length; i++) {
      const m = moving.has(i) ? mat3Mul(r, state.matrix(i)) : state.matrix(i);
      const s = shapes[PIECES[i].shape].transform(mat4(m));
      (moving.has(i) ? moved : still).push({ s, box: s.boundingBox() });
    }
    let max = 0;
    for (const p of moved) {
      for (const q of still) {
        if ([0, 1, 2].some((k) => p.box.min[k] > q.box.max[k] || q.box.min[k] > p.box.max[k])) continue;
        const both = p.s.intersect(q.s);
        max = Math.max(max, both.volume() / MM ** 3);
        both.delete();
        checked++;
      }
    }
    for (const p of [...moved, ...still]) p.s.delete();
    return max;
  };

  const step = (turn: Turn) => {
    worst = Math.max(worst, overlapAt(turn, 0.5), overlapAt(turn, 1));
    state.apply(turn);
    minFree = Math.min(minFree, state.freeCuts().length);
  };

  // Control: forcing a blocked turn must show up, or the check below proves nothing.
  state.apply(state.stops(12, 1)[0].turn);
  const blockedCut = Array.from({ length: 24 }, (_, k) => k).find((k) => !state.canTurn(k))!;
  const quarter = { cut: blockedCut, angle: Math.PI, rotId: 0 };
  const control = overlapAt(quarter, 0.5);
  console.log(`control: forced blocked turn overlaps ${control.toFixed(3)} mm³`);
  expect(control).toBeGreaterThan(LIMIT_MM3);
  state = MasterCloverState.solved(model);

  // A free walk, heavy on jumbling. It goes back to solved when it gets nearly stuck.
  for (let n = 0; n < MOVES; n++) {
    const options = state.freeCuts().flatMap((c) => state.stops(c, 1));
    const jumbling = options.filter((s) => !s.isHalf);
    const pool = jumbling.length && rng() < 0.7 ? jumbling : options;
    const stop = pool[Math.floor(rng() * pool.length)];
    if (!stop.isHalf) jumbles++;
    step(stop.turn);
    if (state.freeCuts().length < 5) state = MasterCloverState.solved(model);
  }
  console.log(`walk: ${MOVES} turns (${jumbles} jumbling), fewest free layers ${minFree}, worst ${worst.toFixed(5)} mm³`);

  // And one whole scramble, exactly as the Scramble button plays it.
  const s = scramble(model, seededRng(11));
  state = MasterCloverState.solved(model);
  for (const t of s.turns) step(t);
  console.log(`scramble: ${s.turns.length} turns, worst overall ${worst.toFixed(5)} mm³, ${checked} pair checks`);

  expect(worst).toBeLessThan(LIMIT_MM3);
}, 600_000);
