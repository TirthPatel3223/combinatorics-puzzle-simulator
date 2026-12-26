/**
 * Megaminx, face turns only: the 12 layers' fifth turns, clockwise and anticlockwise (24 tokens). The WCA bulk moves
 * (R++ R-- D++ D--) of the full adapter are left out, so the centres never move and the solved state is unique.
 */
import { adapter as full } from './megaminx';

const FACE_TOKENS = full.tokens.filter((t) => !t.endsWith('++') && !t.endsWith('--'));

export const adapter: typeof full = {
  ...full,
  id: 'megaminx-faces',
  title: 'Megaminx (face turns)',
  tokens: FACE_TOKENS,
  inverse: Object.fromEntries(FACE_TOKENS.map((t) => [t, full.inverse[t]])),
  notes: [
    'tokens: layer fifth turns of the 12 faces (clockwise and anticlockwise) only; the WCA bulk moves R++ R-- D++ D-- are not exported',
    'face turns never move the centres, so the puzzle orientation is fixed and the solved state is unique',
    ...(full.notes ?? []).slice(2),
  ],
};
