/**
 * The 53 pieces: 8 corners, 28 wings, 16 inner pieces and the fixed core (which carries the face
 * centres). 116 stickers.
 *
 * A piece is the set of points that no sequence of turns can pull apart. Every piece is the box cut by
 * at most four balls of the one cut radius, but unlike the 5×5×4 the balls are not all centred on box
 * vertices: the four corners of a face share one S-cube, so a turn also carries the cut spheres that
 * pass through it, and the interior corners of that cube (at y = ±(H - S)) become cut centres too.
 * The shapes below are found exactly from the turns by tools/bubbloid445 (model.py follows every point
 * through every placement the turns can give it; minimal.py finds the fewest balls that describe each
 * piece; gen_pieces.py writes pieceData.ts). tests/bubbloid4x4x5/engine.test.ts re-derives the same
 * partition independently.
 *
 * Only four shapes, because pieces that trade slots are the same solid (a turn carries a wing of a
 * horizontal edge into a vertical edge, say):
 *
 *  - corner: 3 stickers, 8 of them, each fixed in its place (they only twist);
 *  - wing:   2 stickers, 28. On a 4-edge (top or bottom face) two sit between the corners; on a 5-edge
 *            (vertical) three do. The middle one of those is a wing like the rest;
 *  - inner:  2 stickers, 16. Each sits behind the point where two pieces of an edge meet and touches
 *            the edge line only there: one per 4-edge and two per 5-edge;
 *  - core:   outside every vertex ball. Its stickers are the diamonds in the middle of the four 4×5
 *            faces; on the 4×4 faces it only touches at one point.
 */

import { type Mat3, type Vec3, add, mat3Vec } from '../puzzle/vec';
import { CUT_RADIUS, type FaceId } from './config';
import { FACE_NORMAL, faceOfNormal } from './geometry';
import { PIECE_DATA, PIECE_KINDS, type PieceKind, SHAPE_DATA } from './pieceData';

export { PIECE_KINDS, type PieceKind };

export interface Ball {
  readonly centre: Vec3;
  /** The shape is inside this ball (true) or outside it. */
  readonly inside: boolean;
}

export interface Shape {
  readonly kind: PieceKind;
  /** Cuts of the shape in its own frame, all of radius CUT_RADIUS; it is also clipped by the box. */
  readonly balls: readonly Ball[];
  /** Box faces (own frame) that carry a sticker. */
  readonly faces: readonly FaceId[];
}

export const SHAPES: Readonly<Record<PieceKind, Shape>> = Object.fromEntries(
  PIECE_KINDS.map((kind) => [kind, { kind, ...SHAPE_DATA[kind] }]),
) as Record<PieceKind, Shape>;

export interface Piece {
  readonly kind: PieceKind;
  /** Solved placement of the shape: x -> rot x + offset. */
  readonly rot: Mat3;
  readonly offset: Vec3;
  /** A point well inside the piece that stands for it in turns. */
  readonly rep: Vec3;
  /** Faces its stickers are on when solved, in the order of its shape's `faces`. */
  readonly colors: readonly FaceId[];
}

export const PIECES: readonly Piece[] = PIECE_DATA.map((p) => ({
  kind: p.kind,
  rot: p.rot,
  offset: p.offset,
  rep: p.rep,
  colors: SHAPES[p.kind].faces.map((f) => faceOfNormal(mat3Vec(p.rot, FACE_NORMAL[f]))),
}));
export const PIECE_COUNT = PIECES.length;
export const CORE_PIECE = PIECES.findIndex((p) => p.kind === 'core');
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.colors.length, 0);

/** The piece's cuts in the puzzle frame, in its solved place. */
export function pieceBalls(p: Piece): readonly Ball[] {
  return SHAPES[p.kind].balls.map((b) => ({ centre: add(mat3Vec(p.rot, b.centre), p.offset), inside: b.inside }));
}

const SOLVED_BALLS = PIECES.map(pieceBalls);

/** Which solved piece holds the point (inside the box), or -1 on a cut. */
export function pieceAt(point: Vec3): number {
  return SOLVED_BALLS.findIndex((balls) =>
    balls.every((b) => {
      const d = Math.hypot(point[0] - b.centre[0], point[1] - b.centre[1], point[2] - b.centre[2]);
      return b.inside ? d < CUT_RADIUS : d > CUT_RADIUS;
    }),
  );
}
