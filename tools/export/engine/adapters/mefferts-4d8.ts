/** Meffert's 4D8 (src/mefferts4d8): six faces in quarters and eight tips in thirds. */
import { CORNERS, CORNER_NAMES, FACES, type Move, invertMove } from '../../../../src/mefferts4d8/geometry';
import { formatMove } from '../../../../src/mefferts4d8/notation';
import { PIECES } from '../../../../src/mefferts4d8/pieces';
import { State } from '../../../../src/mefferts4d8/state';
import { polygonCentroid } from '../helpers';
import { plainAdapter } from '../plain';

export const adapter = plainAdapter<State, Move>({ id: 'mefferts-4d8', title: "Meffert's 4D8", app: 'mefferts4d8' }, () => {
  const colours = [...new Set(PIECES.flatMap((p) => p.stickers.map((s) => s.color)))].sort((a, b) => a - b);
  return {
    colours: colours.map((c) => `colour ${c}`),
    stickers: PIECES.flatMap((p, piece) => p.stickers.map((s) => ({ piece, colour: colours.indexOf(s.color), centre: polygonCentroid(s.polygon), normal: s.normal, part: p.tip ? 'tip' : 'body' }))),
    solved: () => State.solved(),
    clone: (s) => s.clone(),
    play: (s, m) => s.apply(m),
    pose: (s, piece) => s.pose(piece),
    moves: [
      ...FACES.flatMap((_, i) => ([1, -1] as const).map((k): Move => ({ tip: false, i, k }))),
      ...CORNERS.flatMap((_, i) => ([1, -1] as const).map((k): Move => ({ tip: true, i, k }))),
    ],
    name: formatMove,
    invert: invertMove,
    notes: [`tips: ${CORNER_NAMES.join(' ')}`],
  };
});
