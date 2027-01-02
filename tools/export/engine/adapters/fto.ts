/** Face-Turning Octahedron (src/fto): eight faces in thirds, the outer layer and the slice under it. */
import { FACES, FACE_NAMES, LAYERS, type Move, invertMove } from '../../../../src/fto/geometry';
import { formatMove } from '../../../../src/fto/notation';
import { PIECES } from '../../../../src/fto/pieces';
import { FtoState } from '../../../../src/fto/state';
import { polygonCentroid } from '../helpers';
import { plainAdapter } from '../plain';

export const adapter = plainAdapter<FtoState, Move>({ id: 'fto', title: 'Face-Turning Octahedron', app: 'fto' }, () => ({
  colours: FACE_NAMES.map((n) => `face ${n}`),
  stickers: PIECES.flatMap((p, piece) => p.stickers.map((s) => ({ piece, colour: s.face, centre: polygonCentroid(s.polygon), normal: FACES[s.face].n, part: p.kind }))),
  solved: () => FtoState.solved(),
  clone: (s) => s.clone(),
  play: (s, m) => s.apply(m),
  pose: (s, piece) => s.pose(piece),
  moves: Array.from({ length: LAYERS }, (_, l) => FACES.flatMap((_, face) => ([1, -1] as const).map((k): Move => ({ face, from: l + 1, to: l + 1, k })))).flat(),
  name: (m) => (m.from <= 2 ? formatMove(m) : `${m.from}${FACE_NAMES[m.face]}${m.k === 1 ? '' : "'"}`),
  invert: invertMove,
}));
