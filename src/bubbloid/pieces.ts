/**
 * The 61 pieces: 8 corners, 32 edge wings, 20 inner edge pieces and the fixed core (which carries the
 * six face centres). 134 stickers.
 *
 * A piece is the set of points that no sequence of turns can pull apart. Every piece turns out to be
 * the box cut by a few balls of the one cut radius, and there are only four different shapes:
 *
 *  - corner: inside its vertex ball, outside the balls S away along the three edges;
 *  - wing:   inside two balls whose centres lie on an edge line, S+1 apart;
 *  - inner:  inside two balls S apart on an edge line, outside the two balls 2 further apart;
 *  - core:   outside all eight vertex balls.
 *
 * On a long edge you see corner, wing, wing, wing, corner (the "5"), on a short edge corner, wing,
 * wing, corner (the "4"). An inner edge piece sits behind each point where two wings meet: it touches
 * the edge line only at that point.
 */

import { type Mat3, type Vec3, add, dot, mat3Vec, scale, sub } from '../puzzle/vec';
import { A, CUT_RADIUS, FACE_IDS, type FaceId, H, S } from './config';
import { CORNERS, FACE_NORMAL, HALF, faceOfNormal } from './geometry';

export type PieceKind = 'corner' | 'wing' | 'inner' | 'core';
export const PIECE_KINDS: readonly PieceKind[] = ['corner', 'wing', 'inner', 'core'];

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

const inside = (centre: Vec3): Ball => ({ centre, inside: true });
const outside = (centre: Vec3): Ball => ({ centre, inside: false });

/** Own frames: the corner is UFR; wing and inner lie along x on the edge where U meets F. */
export const SHAPES: Readonly<Record<PieceKind, Shape>> = {
  corner: {
    kind: 'corner',
    balls: [inside([H, A, H]), outside([H - S, A, H]), outside([H, A - S, H]), outside([H, A, H - S])],
    faces: ['U', 'F', 'R'],
  },
  wing: { kind: 'wing', balls: [inside([-H, A, H]), inside([H, A, H])], faces: ['U', 'F'] },
  inner: {
    kind: 'inner',
    balls: [inside([-A, A, H]), inside([A, A, H]), outside([-A - 1, A, H]), outside([A + 1, A, H])],
    faces: ['U', 'F'],
  },
  core: { kind: 'core', balls: CORNERS.map((c) => outside(c.vertex)), faces: FACE_IDS },
};

export interface Piece {
  readonly kind: PieceKind;
  /** Solved placement of the shape: x -> rot x + offset. */
  readonly rot: Mat3;
  readonly offset: Vec3;
  /** A point well inside the piece, placed symmetrically, that stands for it in turns. */
  readonly rep: Vec3;
  /** Faces its stickers are on when solved, in the order of its shape's `faces`. */
  readonly colors: readonly FaceId[];
}

const matFromColumns = (a: Vec3, b: Vec3, c: Vec3): Mat3 => [
  a[0], b[0], c[0],
  a[1], b[1], c[1],
  a[2], b[2], c[2],
];

/** The eight rotations that keep the box (a square prism) in place. */
export const BOX_ROTATIONS: readonly Mat3[] = (() => {
  const units: Vec3[] = FACE_IDS.map((f) => FACE_NORMAL[f]);
  const out: Mat3[] = [];
  for (const y of [FACE_NORMAL.U, FACE_NORMAL.D]) {
    for (const x of units) {
      if (x[1] !== 0) continue;
      const z: Vec3 = [x[1] * y[2] - x[2] * y[1] + 0, x[2] * y[0] - x[0] * y[2] + 0, x[0] * y[1] - x[1] * y[0] + 0];
      out.push(matFromColumns(x, y, z));
    }
  }
  return out;
})();

function piece(kind: PieceKind, rot: Mat3, offset: Vec3, rep: Vec3): Piece {
  return {
    kind,
    rot,
    offset,
    rep,
    colors: SHAPES[kind].faces.map((f) => faceOfNormal(mat3Vec(rot, FACE_NORMAL[f]))),
  };
}

function cornerPieces(): Piece[] {
  return CORNERS.map((c) => {
    const rot = BOX_ROTATIONS.find((r) => {
      const v = mat3Vec(r, HALF);
      return Math.hypot(v[0] - c.vertex[0], v[1] - c.vertex[1], v[2] - c.vertex[2]) < 1e-9;
    })!;
    return piece('corner', rot, [0, 0, 0], sub(c.vertex, scale(c.sign, 0.6)));
  });
}

/** One box edge: along `axis`, between the two faces with outward normals n1 and n2. */
interface Edge {
  readonly axis: 0 | 1 | 2;
  readonly n1: Vec3;
  readonly n2: Vec3;
}

const EDGES: readonly Edge[] = FACE_IDS.flatMap((a, i) =>
  FACE_IDS.slice(i + 1).flatMap((b) => {
    const n1 = FACE_NORMAL[a];
    const n2 = FACE_NORMAL[b];
    if (Math.abs(dot(n1, n2)) > 0.5) return [];
    const axis = [0, 1, 2].find((k) => n1[k] === 0 && n2[k] === 0) as 0 | 1 | 2;
    return [{ axis, n1, n2 }];
  }),
);

/** Where the pieces sit along an edge, from its middle. */
const WING_AT = { long: [-1, 0, 1], short: [-0.5, 0.5] };
const INNER_AT = { long: [-0.5, 0.5], short: [0] };
/** Depth of the representative point below both faces of the edge. */
const DEPTH = { wing: 0.6, inner: 1 };

function edgePieces(kind: 'wing' | 'inner'): Piece[] {
  const at = kind === 'wing' ? WING_AT : INNER_AT;
  return EDGES.flatMap((e) => {
    const { n1, n2 } = e;
    const t: Vec3 = [n1[1] * n2[2] - n1[2] * n2[1] + 0, n1[2] * n2[0] - n1[0] * n2[2] + 0, n1[0] * n2[1] - n1[1] * n2[0] + 0];
    const rot = matFromColumns(t, n1, n2);
    const length = e.axis === 1 ? 'short' : 'long';
    return at[length].map((c) => {
      const along: Vec3 = [e.axis === 0 ? c : 0, e.axis === 1 ? c : 0, e.axis === 2 ? c : 0];
      const mid: Vec3 = add(along, [
        (n1[0] + n2[0]) * HALF[0],
        (n1[1] + n2[1]) * HALF[1],
        (n1[2] + n2[2]) * HALF[2],
      ]);
      const offset = sub(mid, mat3Vec(rot, [0, A, H]));
      return piece(kind, rot, offset, sub(mid, scale(add(n1, n2), DEPTH[kind])));
    });
  });
}

export const PIECES: readonly Piece[] = [
  ...cornerPieces(),
  ...edgePieces('wing'),
  ...edgePieces('inner'),
  piece('core', BOX_ROTATIONS[0], [0, 0, 0], [0, 0, 0]),
];
export const PIECE_COUNT = PIECES.length;
export const CORE_PIECE = PIECE_COUNT - 1;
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
