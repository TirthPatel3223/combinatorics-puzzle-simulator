import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';

it('explores the 4x4 V2 legality', () => {
  const spec = getMixupSpec('4x4-son-mum-v2');
  const s = MixupState.solved(spec);
  const kinds = new Map<string, number>();
  for (const p of s.pieces) kinds.set(p.kind, (kinds.get(p.kind) ?? 0) + 1);
  console.log('pieces', s.pieces.length, [...kinds], 'stickers', s.pieces.reduce((n, p) => n + p.stickers.length, 0));
  console.log('slices', s.slices.length, 'legal', s.legalSlices().length);
  for (const id of ['E', 'Eu', 'Ed'] as const) {
    const a = MixupState.solved(spec);
    a.turn(id, 1);
    console.log(id, '45:', a.legalSlices().map((x) => x.id).join(' '));
  }
});
