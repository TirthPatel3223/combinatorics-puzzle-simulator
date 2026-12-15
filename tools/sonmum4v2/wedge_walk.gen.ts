import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import type { SliceId } from '../../src/mixup/geometry';
import { isCubeShaped, offCubeCount } from '../../src/mixup/sonmum4Scramble';
import { mulberry32 } from '../../src/puzzle/moves';

/** Random walks: how often is a wedge off its wing, and does any cube-shaped state have one? */
it('wedge split statistics', () => {
  const spec = getMixupSpec('4x4-son-mum-v2');
  const rng = mulberry32(Number(process.env.SEED ?? 5));
  const walks = Number(process.env.WALKS ?? 400);
  const len = Number(process.env.LEN ?? 40);
  const proto = MixupState.solved(spec);
  const idx = new Map<string, number>();
  proto.pieces.forEach((p, i) => idx.set(p.label, i));
  const pairs: [number, number][] = [];
  for (const p of proto.pieces) if (p.kind === 'wedge') pairs.push([idx.get(p.label)!, idx.get(p.label.replace('Wedge', 'Wing'))!]);
  let splitStates = 0, cubicSplit = 0, states = 0;
  const hits: string[] = [];
  const maxSplit = new Map<number, number>();
  for (let w = 0; w < walks; w++) {
    const s = MixupState.solved(spec);
    const path: string[] = [];
    for (let k = 0; k < len; k++) {
      const legal = s.slices.filter((x) => s.checkTurn(x.id, 1).ok);
      const pick = legal[Math.floor(rng() * legal.length)];
      const step = pick.stepOrder === 4 ? [1, -1, 2][Math.floor(rng() * 3)] : [1, -1, 2, -2, 3, -3, 4][Math.floor(rng() * 7)];
      if (!s.tryTurn(pick.id as SliceId, step)) continue;
      path.push(`${pick.id}${step}`);
      states++;
      const split = pairs.filter(([a, b]) => s.getOrientationIndex(a) !== s.getOrientationIndex(b)).length;
      if (split > 0) {
        splitStates++;
        maxSplit.set(split, (maxSplit.get(split) ?? 0) + 1);
        if (isCubeShaped(s)) {
          cubicSplit++;
          if (hits.length < 6) hits.push(`${split} split, ${path.length} moves: ${path.join(' ')}`);
        }
      }
    }
  }
  console.log(`states ${states}, states with a wedge off its wing ${splitStates}, cube-shaped ones ${cubicSplit}`);
  console.log([...maxSplit].sort((a, b) => a[0] - b[0]).map(([k, v]) => `${k}:${v}`).join(' '));
  console.log(hits.join('\n'));
  void offCubeCount;
});
