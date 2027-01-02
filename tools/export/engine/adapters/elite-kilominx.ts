/** Elite Kilominx (src/elitekilominx): twelve faces in fifths, three layers to a face. The engine keeps a piece by the faces that hold it, so a sticker's point is where the piece's direction meets its face. */
import { FACES, FACE_NAMES, type Move, invertMove } from '../../../../src/elitekilominx/geometry';
import { formatMove } from '../../../../src/elitekilominx/notation';
import { PIECES } from '../../../../src/elitekilominx/pieces';
import { EliteKilominxState } from '../../../../src/elitekilominx/state';
import { onFace, plainAdapter } from '../plain';

export const adapter = plainAdapter<EliteKilominxState, Move>({ id: 'elite-kilominx', title: 'Elite Kilominx', app: 'elitekilominx' }, () => ({
  colours: FACE_NAMES.map((n) => `face ${n}`),
  stickers: PIECES.flatMap((p, piece) => p.stickers.map((f) => ({ piece, colour: f, centre: onFace(p.dir, FACES[f].n), normal: FACES[f].n, part: p.kind }))),
  solved: () => EliteKilominxState.solved(),
  clone: (s) => s.clone(),
  play: (s, m) => s.apply(m),
  pose: (s, piece) => s.pose(piece),
  moves: [0, 1, 2].flatMap((layer) => FACES.flatMap((_, face) => [1, -1].map((k): Move => ({ face, k, layer })))),
  name: formatMove,
  invert: invertMove,
  notes: ['the pieces of the black star inside carry no sticker and are not exported'],
}));
