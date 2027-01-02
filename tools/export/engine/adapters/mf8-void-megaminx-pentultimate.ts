/**
 * Void Megaminx Pentultimate (src/voidpent): twelve faces in fifths, each turning half of the puzzle. Twelve centres, each a
 * ring with a dot on the wall towards every neighbour, and twenty corners. The engine keeps the stickers by name, so a ring
 * is put in the middle of its face, a dot a little towards its neighbour, and a corner's tip where the corner meets the face.
 */
import { FACES, FACE_NAMES, type Move, invertMove } from '../../../../src/voidpent/geometry';
import { formatMove } from '../../../../src/voidpent/notation';
import { PIECES } from '../../../../src/voidpent/pieces';
import { VoidState } from '../../../../src/voidpent/state';
import { type Vec3, add, dot, scale, sub } from '../../../../src/puzzle/vec';
import { onFace, plainAdapter } from '../plain';

export const adapter = plainAdapter<VoidState, Move>({ id: 'mf8-void-megaminx-pentultimate', title: 'Void Megaminx Pentultimate', app: 'voidpent' }, () => ({
  colours: [...FACE_NAMES.map((n) => `face ${n}`), ...FACE_NAMES.map((n) => `dot ${n}`)],
  stickers: PIECES.flatMap((p, piece) =>
    p.stickers.map((s) => {
      const own = FACES[p.kind === 'centre' ? p.faces[0] : s.home].n;
      if (s.kind === 'ring') return { piece, colour: s.home, centre: own, normal: own, part: 'ring' };
      if (s.kind === 'tip') return { piece, colour: s.home, centre: onFace(p.rep, own), normal: own, part: 'tip' };
      const to: Vec3 = sub(FACES[s.home].n, scale(own, dot(FACES[s.home].n, own)));
      return { piece, colour: FACE_NAMES.length + s.home, centre: add(own, scale(to, 0.3)), normal: own, part: 'dot' };
    }),
  ),
  solved: () => VoidState.solved(),
  clone: (s) => s.clone(),
  play: (s, m) => s.apply(m),
  pose: (s, piece) => s.pose(piece),
  moves: FACES.flatMap((_, face) => [1, -1].map((k) => ({ face, k, bulk: false }) as Move)),
  name: formatMove,
  invert: invertMove,
  notes: ['the dots on the walls of a centre show how it is turned; they are stickers of their own colours (the app can count them or not)'],
}));
