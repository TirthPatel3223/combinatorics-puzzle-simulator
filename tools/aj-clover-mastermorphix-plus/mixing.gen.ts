/** Scramble numbers for the docs: how mixed the tetrahedron is after the algorithms, and how broken up at the end. */
import { it } from 'vitest';
import { TETRA_ROTATIONS } from '../../src/ajmorphix/geometry';
import { FRAME, PIECES } from '../../src/ajmorphix/pieces';
import { mixing, scramble, seededRng } from '../../src/ajmorphix/scramble';
import { AjMorphixModel, AjMorphixState } from '../../src/ajmorphix/state';
import { ChunkMeter, largestChunk } from '../../src/puzzle/jumble';

it('measures scrambles', () => {
  const model = new AjMorphixModel();
  const meter = new ChunkMeter(TETRA_ROTATIONS);
  for (let seed = 0; seed < 12; seed++) {
    const t0 = performance.now();
    const s = scramble(model, seededRng(100 + seed));
    const ms = performance.now() - t0;
    const st = AjMorphixState.solved(model);
    s.turns.slice(0, s.mixed).forEach((t) => st.apply(t));
    const m = mixing(st);
    const tetra = st.isTetraShape();
    s.turns.slice(s.mixed).forEach((t) => st.apply(t));
    const pieces = PIECES.flatMap((_, i) => (i === FRAME ? [] : [i]));
    const chunk = largestChunk(pieces.map((i) => meter.label(st.matrix(i))));
    console.log(
      `${s.mixed} + ${s.turns.length - s.mixed} turns, ${ms.toFixed(0)} ms | tetra ${tetra} home ${(100 * m.home).toFixed(0)}% apart ${m.joined.map((j) => Math.round(12 * (1 - j))).join('/')} of 12 | largest chunk ${(100 * chunk).toFixed(0)}% out of shape ${st.outOfShapeCount()} free ${st.freeAxes().length}`,
    );
  }
});
