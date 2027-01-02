/** Void Master Pentultimate (src/voidmasterpent): twelve faces in fifths, a deep layer and the middle slice. */
import { FACES, FACE_NAMES, type Move, invertMove } from '../../../../src/voidmasterpent/geometry';
import { formatMove } from '../../../../src/voidmasterpent/notation';
import { PIECES } from '../../../../src/voidmasterpent/pieces';
import { VoidMasterPentState } from '../../../../src/voidmasterpent/state';
import { polygonCentroid } from '../helpers';
import { plainAdapter } from '../plain';

export const adapter = plainAdapter<VoidMasterPentState, Move>({ id: 'mf8-void-master-pentultimate', title: 'Void Master Pentultimate', app: 'voidmasterpent' }, () => ({
  colours: FACE_NAMES.map((n) => `face ${n}`),
  stickers: PIECES.flatMap((p, piece) => p.stickers.map((s) => ({ piece, colour: s.face, centre: polygonCentroid(s.polygon), normal: FACES[s.face].n, part: p.kind }))),
  solved: () => VoidMasterPentState.solved(),
  clone: (s) => s.clone(),
  play: (s, m) => s.apply(m),
  pose: (s, piece) => s.pose(piece),
  moves: [0, 1].flatMap((layer) => FACES.flatMap((_, face) => [1, -1].map((k): Move => ({ face, k, layer })))),
  name: formatMove,
  invert: invertMove,
}));
