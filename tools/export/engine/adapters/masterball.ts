/**
 * The Masterball (src/masterball): a ball of 8 segments in 4 layers, 32 pieces. A layer turns by 45 degrees, half the ball
 * flips over by 180 about one of eight axes on the equator. Layers stop only where the seams line up, so nothing ever blocks.
 *
 * Tokens: N N' n n' s s' S S' (the four layers, one step each way) and A to H (the flips, each its own undoing).
 *
 * Stickers: one per piece, at the middle of its slot on the ball, its normal pointing outwards, in the colour of its
 * segment. The slot of a piece tells how it lies there (geometry.ts), so no tangent is needed. The two cap pieces of a
 * colour are alike, and so are its two band pieces.
 */
import { GRIPS, LAYERS, PIECES, SEGMENTS, State, type Turn, layerOf, segmentOf } from '../../../../src/masterball/geometry';
import type { Vec3 } from '../../../../src/puzzle/vec';
import type { EngineAdapter } from '../adapter';
import { type PlainSticker, plainAdapter } from '../plain';

const STEP = (2 * Math.PI) / SEGMENTS;
const LATITUDE = [60, 20, -20, -60].map((d) => (d * Math.PI) / 180);
const middle = (slot: number): Vec3 => {
  const [lat, az] = [LATITUDE[layerOf(slot)], (segmentOf(slot) + 0.5) * STEP];
  return [Math.cos(lat) * Math.sin(az), Math.sin(lat), Math.cos(lat) * Math.cos(az)];
};

export const adapter: EngineAdapter<State> = plainAdapter<State, Turn>({ id: 'masterball', title: 'Masterball', app: 'masterball' }, () => {
  const stickers: PlainSticker[] = Array.from({ length: PIECES }, (_, piece) => {
    const at = middle(piece);
    return { piece, colour: segmentOf(piece), centre: at, normal: at, part: layerOf(piece) === 0 || layerOf(piece) === LAYERS - 1 ? 'cap' : 'band' };
  });
  return {
    colours: Array.from({ length: SEGMENTS }, (_, s) => `segment ${s + 1}`),
    stickers,
    solved: () => State.solved(),
    clone: (s) => s.clone(),
    play: (s, t) => s.apply(t),
    pose: (s, piece) => s.pose(piece),
    moves: GRIPS.flatMap((g, grip) => (g.degrees === 180 ? [{ grip, steps: 1 }] : [{ grip, steps: 1 }, { grip, steps: -1 }])),
    name: (t) => `${GRIPS[t.grip].name}${t.steps < 0 ? "'" : ''}`,
    invert: (t) => ({ grip: t.grip, steps: -t.steps }),
    notes: ['32 pieces, one sticker each at the middle of its slot; 8 colours, four pieces of each (two caps alike, two bands alike)', 'the ball may be held 16 ways: the engine calls all of them solved'],
  };
});
