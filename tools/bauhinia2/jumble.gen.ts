/** Compares options for the jumbling walk that ends a scramble. */
import { it } from 'vitest';
import { ChunkMeter, jumbleWalk, largestChunk, stopRules } from '../../src/puzzle/jumble';
import { DODECA_ROTATIONS } from '../../src/bauhinia2/geometry';
import { PIECES } from '../../src/bauhinia2/pieces';
import { seededRng } from '../../src/bauhinia2/scramble';
import { BauhiniaModel, BauhiniaState, type Turn } from '../../src/bauhinia2/state';

it('options', () => {
  const model = new BauhiniaModel();
  const meter = new ChunkMeter(DODECA_ROTATIONS);
  const rules = stopRules<Turn, BauhiniaState>(DODECA_ROTATIONS, PIECES.map((_, i) => i), (s) => s.freeAxes());
  for (const minFree of [1, 2, 3, 4]) for (const heat of [0.02, 0.06]) for (const [minMoves, patience] of [[20, 12], [30, 25]]) {
    const t0 = performance.now(); const c: number[] = []; const n: number[] = []; const f: number[] = [];
    for (let s = 0; s < 8; s++) {
      const r = jumbleWalk(BauhiniaState.solved(model), rules, seededRng(s + 1), { moves: 70, minMoves, minFree, walks: 2, heat, patience });
      c.push(largestChunk(PIECES.map((_, i) => meter.label(r.state.matrix(i))))); n.push(r.moves.length); f.push(r.state.freeAxes().length);
    }
    const m = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    console.log('minFree', minFree, 'heat', heat, 'min', minMoves, 'pat', patience, 'chunk', (100 * m(c)).toFixed(1), 'moves', m(n).toFixed(0), 'free', m(f).toFixed(1), ((performance.now() - t0) / 8).toFixed(0), 'ms');
  }
}, 100000);
