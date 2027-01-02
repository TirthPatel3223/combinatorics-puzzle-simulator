/** Master CTO (src/mastercto): six corners in quarters, seven layers to an axis. */
import { FACES, FACE_NAMES, LAYERS, type Move, VERTEX_NAMES, VERTICES, invertMove } from '../../../../src/mastercto/geometry';
import { PIECES } from '../../../../src/mastercto/pieces';
import { MasterCtoState } from '../../../../src/mastercto/state';
import { polygonCentroid } from '../helpers';
import { plainAdapter } from '../plain';

export const adapter = plainAdapter<MasterCtoState, Move>({ id: 'master-cto', title: 'Master CTO', app: 'mastercto' }, () => ({
  colours: FACE_NAMES.map((n) => `face ${n}`),
  stickers: PIECES.flatMap((p, piece) => p.stickers.map((s) => ({ piece, colour: s.face, centre: polygonCentroid(s.polygon), normal: FACES[s.face].n, part: p.kind }))),
  solved: () => MasterCtoState.solved(),
  clone: (s) => s.clone(),
  play: (s, m) => s.apply(m),
  pose: (s, piece) => s.pose(piece),
  moves: Array.from({ length: LAYERS }, (_, l) => VERTICES.flatMap((_, v) => ([1, -1] as const).map((k): Move => ({ v, from: l + 1, to: l + 1, k })))).flat(),
  name: (m) => `${m.from > 1 ? m.from : ''}${VERTEX_NAMES[m.v]}${m.k === 1 ? '' : "'"}`,
  invert: invertMove,
}));
