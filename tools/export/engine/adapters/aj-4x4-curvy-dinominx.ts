/**
 * AJ 4x4 Curvy Dinominx (src/curvydino4): twenty corners in thirds, an outer and an inner layer each. The engine keeps a
 * piece by the corners that hold it, so a sticker's point is where the piece's direction meets its face.
 */
import { AXES, AXIS_NAMES, FACE_NAMES, FACE_NORMAL, type Move, invertMove } from '../../../../src/curvydino4/geometry';
import { formatMove } from '../../../../src/curvydino4/notation';
import { PIECES } from '../../../../src/curvydino4/pieces';
import { DinominxState } from '../../../../src/curvydino4/state';
import { type Vec3, add, normalize, scale } from '../../../../src/puzzle/vec';
import { onFace, plainAdapter } from '../plain';

export const adapter = plainAdapter<DinominxState, Move>({ id: 'aj-4x4-curvy-dinominx', title: 'AJ 4x4 Curvy Dinominx', app: 'curvydino4' }, () => ({
  colours: FACE_NAMES.map((n) => `face ${n}`),
  stickers: PIECES.flatMap((p, piece) => {
    // the core never moves: its stickers are the middles of the faces
    if (p.kind === 'core') return p.faces.map((f) => ({ piece, colour: f, centre: FACE_NORMAL[f], normal: FACE_NORMAL[f], part: p.kind }));
    const dir = normalize([...p.outer.map((a) => AXES[a]), ...p.inner.map((a) => scale(AXES[a], 0.5))].reduce<Vec3>((s, v) => add(s, v), [0, 0, 0]));
    // a star lies under its corner, towards the middles of the same three faces
    const lean = p.kind === 'star' ? 0.8 : 0;
    return p.faces.map((f) => ({ piece, colour: f, centre: onFace(normalize(add(dir, scale(FACE_NORMAL[f], lean))), FACE_NORMAL[f]), normal: FACE_NORMAL[f], part: p.kind }));
  }),
  solved: () => DinominxState.solved(),
  clone: (s) => s.clone(),
  play: (s, m) => s.apply(m),
  pose: (s, piece) => s.pose(piece),
  moves: AXES.flatMap((_, axis) => (['outer', 'inner'] as const).flatMap((layer) => ([1, -1] as const).map((k): Move => ({ axis, layer, k })))),
  name: formatMove,
  invert: invertMove,
  notes: [`corners: ${AXIS_NAMES.join(' ')}; the core never moves and carries the middle of every face`],
}));
