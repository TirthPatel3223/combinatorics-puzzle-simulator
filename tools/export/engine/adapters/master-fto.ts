/** Master FTO (src/masterfto): eight faces in thirds, four layers to an axis. */
import { FACES, FACE_NAMES, LAYERS, type Move, invertMove } from '../../../../src/masterfto/geometry';
import { PIECES } from '../../../../src/masterfto/pieces';
import { MasterFtoState } from '../../../../src/masterfto/state';
import { polygonCentroid } from '../helpers';
import { plainAdapter } from '../plain';

export const adapter = plainAdapter<MasterFtoState, Move>({ id: 'master-fto', title: 'Master FTO', app: 'masterfto' }, () => ({
  colours: FACE_NAMES.map((n) => `face ${n}`),
  stickers: PIECES.flatMap((p, piece) => p.stickers.map((s) => ({ piece, colour: s.face, centre: polygonCentroid(s.polygon), normal: FACES[s.face].n, part: p.kind }))),
  solved: () => MasterFtoState.solved(),
  clone: (s) => s.clone(),
  play: (s, m) => s.apply(m),
  pose: (s, piece) => s.pose(piece),
  moves: Array.from({ length: LAYERS }, (_, l) => FACES.flatMap((_, face) => ([1, -1] as const).map((k): Move => ({ face, from: l + 1, to: l + 1, k })))).flat(),
  name: (m) => `${m.from > 1 ? m.from : ''}${FACE_NAMES[m.face]}${m.k === 1 ? '' : "'"}`,
  invert: invertMove,
}));
