/** Stops from solved, what each frees, and the pieces a disc carries. npx vitest run --disable-console-intercept -c tools/cloveroctahedron/vitest.config.ts explore */
import { it } from 'vitest';
import { AXIS_NAMES } from '../../src/cloveroctahedron/geometry';
import { PIECES, SHAPES } from '../../src/cloveroctahedron/pieces';
import { SHAPE_SAMPLES } from '../../src/cloveroctahedron/samples';
import { CloverOctModel, CloverOctState } from '../../src/cloveroctahedron/state';

it('explore', () => {
  const t0 = performance.now();
  const model = new CloverOctModel();
  const s = CloverOctState.solved(model);
  console.log('samples', SHAPE_SAMPLES.map((x) => x.count).join(), 'free', s.freeAxes().length, 'members', s.members(0).length, s.members(0).map((i) => SHAPES[PIECES[i].shape].name).sort().join(', '), 'shape', s.isOctahedron(), s.isSolved(), s.outOfShapeCount());
  for (const st of s.stops(0, 1)) {
    const t = s.clone();
    t.apply(st.turn);
    console.log(((st.angle * 180) / Math.PI).toFixed(3), 'free', t.freeAxes().length, 'blocked', [...Array(24).keys()].filter((k) => !t.canTurn(k)).map((k) => AXIS_NAMES[k]).join(' '), t.isOctahedron());
    for (const k of t.freeAxes().filter((a) => a !== 0 && a < 24)) {
      const more = t.stops(k, 1).map((x) => ((x.angle * 180) / Math.PI).toFixed(1)).join(' ');
      if (more !== s.stops(k, 1).map((x) => ((x.angle * 180) / Math.PI).toFixed(1)).join(' ')) console.log('    ', AXIS_NAMES[k], more);
    }
  }
  console.log(performance.now() - t0, 'ms');
});
