import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import { mulberry32 } from '../../src/puzzle/moves';

/** Shortest random sequences that separate a wing from its bar. */
function wingSep(s: MixupState): number {
  const bars = new Map(s.pieces.map((p, i) => [p.label, s.getOrientationIndex(i)]));
  let n = 0;
  s.pieces.forEach((p, i) => {
    if (p.kind === 'sm-wing' && bars.get('Edge-' + p.label.split('-')[1].slice(0, 2)) !== s.getOrientationIndex(i)) n++;
  });
  return n;
}

it('search wing separation', () => {
  for (const tol of [0.05, 0.065, 0.08]) {
    const spec = { ...getMixupSpec('son-mum-v2'), straddleTol: tol };
    const rng = mulberry32(21);
    let best: string[] | null = null;
    let hits = 0;
    for (let w = 0; w < 6000; w++) {
      const s = MixupState.solved(spec);
      const seq: string[] = [];
      for (let k = 0; k < 16; k++) {
        const lg = s.slices.filter((x) => s.checkTurn(x.id, 1).ok);
        const pick = lg[Math.floor(rng() * lg.length)];
        const step = pick.stepOrder === 4 ? [1, -1, 2][Math.floor(rng() * 3)] : [1, -1, 2, -2, 3, -3, 4][Math.floor(rng() * 7)];
        if (!s.tryTurn(pick.id, step)) continue;
        seq.push(pick.id + step);
        if (wingSep(s) > 0) { hits++; if (!best || seq.length < best.length) best = [...seq]; break; }
      }
    }
    console.log(`tol ${tol}: wing-separating walks ${hits}/6000 shortest ${best ? best.length + ' ' + best.join(' ') : 'none'}`);
  }
});
