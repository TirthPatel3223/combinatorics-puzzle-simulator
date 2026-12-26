import { type Mat3, mat3Mul } from '../puzzle/vec';
import { carry } from './geometry';
import type { Move } from './notation';
import { PIECES } from './pieces';
import type { TimurGearSkewbState } from './state';
import type { PartKind } from './render/solids';

/** A rigid part of the puzzle: a piece's carrier or its gear. Tall corners have only the first. */
export interface Body {
  readonly piece: number;
  readonly part: PartKind;
  readonly gear: boolean;
  /** Takes the part from where it is drawn to its home. */
  readonly home: Mat3;
}
export const BODIES: readonly Body[] = PIECES.flatMap((p): Body[] => {
  if (p.kind === 'tall') return [{ piece: p.id, part: 'tall', gear: false, home: carry([-1, 1, 1], p.home) }];
  const home = carry(p.kind === 'pronged' ? [1, 1, 1] : [0, 0, 1], p.home);
  return [
    { piece: p.id, part: p.kind === 'pronged' ? 'prongedCarrier' : 'centreCarrier', gear: false, home },
    { piece: p.id, part: p.kind === 'pronged' ? 'prongedGear' : 'sun', gear: true, home },
  ];
});
/** Rotation of a body from where its part is drawn, `t` of the way through a move. */
export const bodyMatrix = (s: TimurGearSkewbState, b: Body, m: Move | null = null, t = 0): Mat3 => mat3Mul(b.gear ? s.gear(b.piece, m, t) : s.carrier(b.piece, m, t), b.home);
