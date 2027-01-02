/** Corner-Turning Octahedron (src/cto): six corners in quarters, every layer of every axis. */
import { FACES, FACE_NAMES, LAYERS, type Move, VERTEX_NAMES, VERTICES, invertMove } from '../../../../src/cto/geometry';
import { PIECES } from '../../../../src/cto/pieces';
import { CtoState } from '../../../../src/cto/state';
import { polygonCentroid } from '../helpers';
import { plainAdapter } from '../plain';

export const adapter = plainAdapter<CtoState, Move>({ id: 'cto', title: 'Corner-Turning Octahedron', app: 'cto' }, () => ({
  colours: FACE_NAMES.map((n) => `face ${n}`),
  stickers: PIECES.flatMap((p, piece) => p.stickers.map((s) => ({ piece, colour: s.face, centre: polygonCentroid(s.polygon), normal: FACES[s.face].n, part: p.kind }))),
  solved: () => CtoState.solved(),
  clone: (s) => s.clone(),
  play: (s, m) => s.apply(m),
  pose: (s, piece) => s.pose(piece),
  moves: Array.from({ length: LAYERS }, (_, l) => VERTICES.flatMap((_, v) => ([1, -1] as const).map((k): Move => ({ v, from: l + 1, to: l + 1, k })))).flat(),
  name: (m) => `${m.from > 1 ? m.from : ''}${VERTEX_NAMES[m.v]}${m.k === 1 ? '' : "'"}`,
  invert: invertMove,
}));
