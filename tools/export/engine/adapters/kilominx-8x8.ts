/** 8x8 Kilominx (src/kilominx8): twelve faces in fifths, four layers to a face. A sticker's point is where the piece's direction meets its face. */
import { FACES, FACE_NAMES, type Move, invertMove } from '../../../../src/kilominx8/geometry';
import { formatMove } from '../../../../src/kilominx8/notation';
import { PIECES } from '../../../../src/kilominx8/pieces';
import { Kilominx8State } from '../../../../src/kilominx8/state';
import { onFace, plainAdapter } from '../plain';

export const adapter = plainAdapter<Kilominx8State, Move>({ id: 'kilominx-8x8', title: '8x8 Kilominx', app: 'kilominx8' }, () => ({
  colours: FACE_NAMES.map((n) => `face ${n}`),
  stickers: PIECES.flatMap((p, piece) => p.stickers.map((f) => ({ piece, colour: f, centre: onFace(p.dir, FACES[f].n), normal: FACES[f].n, part: p.kind }))),
  solved: () => Kilominx8State.solved(),
  clone: (s) => s.clone(),
  play: (s, m) => s.apply(m),
  pose: (s, piece) => s.pose(piece),
  moves: [0, 1, 2, 3].flatMap((layer) => FACES.flatMap((_, face) => [1, -1].map((k): Move => ({ face, k, layer })))),
  name: formatMove,
  invert: invertMove,
  notes: ['the pieces of the star inside carry no sticker and are not exported'],
}));
