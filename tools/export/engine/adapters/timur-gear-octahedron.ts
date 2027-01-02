/**
 * Timur's Gear Octahedron (src/gearocta): six corner gears that never leave their place, twelve edge gears and eight face
 * pieces. A corner turns by quarter turns with its four edges and four faces; gears run in steps of one tooth of eight.
 * Never blocked.
 *
 * Tokens: the quarter turns of the six corners, both ways.
 *
 * Stickers are given in the frame of a slot (z outwards) and carried by `state.matrix(piece)`: one per piece on its axis.
 * A gear carries a tangent, since the engine's solved test wants every gear at its own tooth; a face piece carries none
 * (it looks the same turned in place). Every piece has a colour of its own, as that test tells them all apart.
 */
import { CORNERS } from '../../../../src/gearocta/geometry';
import { type Move, formatMove, invertMove } from '../../../../src/gearocta/notation';
import { PIECES } from '../../../../src/gearocta/pieces';
import { GearOctaState } from '../../../../src/gearocta/state';
import type { EngineAdapter } from '../adapter';
import { type PlainSticker, plainAdapter } from '../plain';

export const adapter: EngineAdapter<GearOctaState> = plainAdapter<GearOctaState, Move>({ id: 'timur-gear-octahedron', title: 'Timur Gear Octahedron', app: 'gearocta' }, () => {
  const stickers: PlainSticker[] = PIECES.map((p) => ({ piece: p.id, colour: p.id, centre: [0, 0, 1], normal: [0, 0, 1], ...(p.kind === 'face' ? {} : { tangent: [1, 0, 0] as const }), part: p.kind }));
  return {
    colours: PIECES.map((p) => `${p.kind} ${p.name}`),
    stickers,
    solved: () => GearOctaState.solved(),
    clone: (s) => s.clone(),
    play: (s, m) => s.apply(m),
    pose: (s, piece) => s.matrix(piece),
    moves: CORNERS.flatMap((corner) => [1, -1].map((amount): Move => ({ corner, amount }))),
    name: formatMove,
    invert: invertMove,
    notes: [
      '6 corner gears (they stay in place), 12 edge gears, 8 face pieces; one sticker per piece, a tangent on every gear',
      'every piece in a colour of its own, as the engine\'s solved test tells them all apart: the count is that of the states that test can tell apart',
    ],
  };
});
