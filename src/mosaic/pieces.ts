/**
 * The pieces: 8 corner tips, 24 petals, 12 edge diamonds, 8 corner shells and the fixed core.
 * 96 stickers, 16 on every face.
 *
 * Each piece is the cube cut by spheres around its vertices, a shallow one (radius 1) and a deep one
 * (radius √2) per vertex. There are only five shapes:
 *
 *  - corner: inside its shallow sphere, outside the three neighbouring deep ones (3 stickers);
 *  - petal:  inside one vertex's shallow sphere and the next vertex's deep sphere (2 stickers);
 *  - edge:   inside both deep spheres of an edge, outside both shallow ones (2 stickers);
 *  - shell:  between a corner's two spheres, outside the neighbouring deep ones. It shows as bare
 *            black plastic and only a deep turn of its own corner moves it;
 *  - core:   outside all eight deep spheres.
 */

import { type Mat3, type Vec3, mat3Vec, scale } from '../puzzle/vec';
import { DEEP_RADIUS, FACE_IDS, type FaceId, TIP_RADIUS } from './config';
import { CORNERS, FACE_NORMAL, faceOfNormal } from './geometry';

export type PieceKind = 'corner' | 'petal' | 'edge' | 'shell' | 'core';
export const PIECE_KINDS: readonly PieceKind[] = ['corner', 'petal', 'edge', 'shell', 'core'];

export interface Ball {
  readonly centre: Vec3;
  readonly radius: number;
  /** The shape is inside this ball (true) or outside it. */
  readonly inside: boolean;
}

export interface Shape {
  readonly kind: PieceKind;
  /** Cuts of the shape in its own frame; it is also clipped by the cube. */
  readonly balls: readonly Ball[];
  /** Cube faces (own frame) that carry a sticker. */
  readonly faces: readonly FaceId[];
}

const tip = (centre: Vec3, inside: boolean): Ball => ({ centre, radius: TIP_RADIUS, inside });
const deep = (centre: Vec3, inside: boolean): Ball => ({ centre, radius: DEEP_RADIUS, inside });

/** Own frames: corner and shell are UFR; petal and edge lie along x where U meets F. */
const UFR: Vec3 = [1, 1, 1];
const UFL: Vec3 = [-1, 1, 1];
const NEIGHBOURS: readonly Vec3[] = [UFL, [1, -1, 1], [1, 1, -1]];

export const SHAPES: Readonly<Record<PieceKind, Shape>> = {
  corner: { kind: 'corner', balls: [tip(UFR, true), ...NEIGHBOURS.map((v) => deep(v, false))], faces: ['U', 'F', 'R'] },
  petal: { kind: 'petal', balls: [tip(UFL, true), deep(UFR, true)], faces: ['U', 'F'] },
  edge: {
    kind: 'edge',
    balls: [deep(UFL, true), deep(UFR, true), tip(UFL, false), tip(UFR, false)],
    faces: ['U', 'F'],
  },
  shell: {
    kind: 'shell',
    balls: [deep(UFR, true), tip(UFR, false), ...NEIGHBOURS.map((v) => deep(v, false))],
    faces: [],
  },
  core: { kind: 'core', balls: CORNERS.map((c) => deep(c.vertex, false)), faces: [] },
};

export interface Piece {
  readonly kind: PieceKind;
  /** Solved placement of the shape: x -> rot x. */
  readonly rot: Mat3;
  /** A point well inside the piece that stands for it in turns. */
  readonly rep: Vec3;
  /** Faces its stickers are on when solved, in the order of its shape's `faces`. */
  readonly colors: readonly FaceId[];
}

const matFromColumns = (a: Vec3, b: Vec3, c: Vec3): Mat3 => [
  a[0], b[0], c[0],
  a[1], b[1], c[1],
  a[2], b[2], c[2],
];

/** The 24 rotations of the cube. */
export const CUBE_ROTATIONS: readonly Mat3[] = (() => {
  const units: Vec3[] = FACE_IDS.map((f) => FACE_NORMAL[f]);
  const out: Mat3[] = [];
  for (const x of units) {
    for (const y of units) {
      if (x[0] * y[0] + x[1] * y[1] + x[2] * y[2] !== 0) continue;
      const z: Vec3 = [x[1] * y[2] - x[2] * y[1] + 0, x[2] * y[0] - x[0] * y[2] + 0, x[0] * y[1] - x[1] * y[0] + 0];
      out.push(matFromColumns(x, y, z));
    }
  }
  return out;
})();

/** Where each shape's representative point is, in its own frame. */
const REP: Readonly<Record<PieceKind, Vec3>> = {
  corner: [0.85, 0.85, 0.85],
  petal: [-0.2, 0.88, 0.88],
  edge: [0, 0.75, 0.75],
  shell: scale(UFR, 0.3),
  core: [0, 0, 0],
};

/** How many pieces of each kind there are. */
export const COUNT: Readonly<Record<PieceKind, number>> = { corner: 8, petal: 24, edge: 12, shell: 8, core: 1 };

function placed(kind: PieceKind, rot: Mat3): Piece {
  return {
    kind,
    rot,
    rep: mat3Vec(rot, REP[kind]),
    colors: SHAPES[kind].faces.map((f) => faceOfNormal(mat3Vec(rot, FACE_NORMAL[f]))),
  };
}

/** One piece of the kind in every place the cube's rotations can carry the shape. */
function piecesOf(kind: PieceKind): Piece[] {
  const seen = new Set<string>();
  const out: Piece[] = [];
  for (const rot of CUBE_ROTATIONS) {
    const p = mat3Vec(rot, REP[kind]);
    const key = p.map((v) => Math.round(v * 1000) + 0).join();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(placed(kind, rot));
  }
  return out;
}

export const PIECES: readonly Piece[] = PIECE_KINDS.flatMap(piecesOf);
export const PIECE_COUNT = PIECES.length;
export const CORE_PIECE = PIECE_COUNT - 1;
export const STICKER_COUNT = PIECES.reduce((n, p) => n + p.colors.length, 0);

/** The piece's cuts in the puzzle frame, in its solved place. */
export function pieceBalls(p: Piece): readonly Ball[] {
  return SHAPES[p.kind].balls.map((b) => ({ ...b, centre: mat3Vec(p.rot, b.centre) }));
}

const SOLVED_BALLS = PIECES.map(pieceBalls);

/** Which solved piece holds the point (inside the cube), or -1 on a cut. */
export function pieceAt(point: Vec3): number {
  return SOLVED_BALLS.findIndex((balls) =>
    balls.every((b) => {
      const d = Math.hypot(point[0] - b.centre[0], point[1] - b.centre[1], point[2] - b.centre[2]);
      return b.inside ? d < b.radius : d > b.radius;
    }),
  );
}
