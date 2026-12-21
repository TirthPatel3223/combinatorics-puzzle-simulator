/**
 * MF8 Grilles II (src/grilles2): 6 face turns and 8 corner turns at two depths (tip, deep), each clockwise and
 * anticlockwise. Every turn is legal from every position (cells.ts: the cuts never block), so one shape.
 *
 * Frames: each visible piece is a cell of the arrangement (pieces.ts) carried by a rotation about the origin, so a
 * sticker's centre is the piece's pose applied to the centroid of its outer-layer grid points on its solved face, and
 * its normal is the pose applied to the solved face normal. A sticker whose outline is not symmetric under a half
 * turn about its normal (a tall piece, a wedge) also carries a tangent: the pose applied to the direction from the
 * sticker's centre to its farthest outline point. Symmetric outlines (diamonds, squares) carry none.
 *
 * Hidden pieces (inside the cube, no sticker) are not frames: no sticker sees them, and they never block a turn.
 */
import { FACE_COLORS, FACE_IDS, type FaceId } from '../../../../src/grilles2/config';
import { GRID, gridPoint } from '../../../../src/grilles2/cells';
import { ALL_MOVES, FACE_NORMAL, type Move } from '../../../../src/grilles2/geometry';
import { formatMove } from '../../../../src/grilles2/notation';
import { ARRANGEMENT, PIECES, SHAPES } from '../../../../src/grilles2/pieces';
import { GrillesState } from '../../../../src/grilles2/state';
import { type Vec3, dot, distance, mat3Vec, normalize } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

const H = 2 / GRID;
const KEY_DECIMALS = 4;
const keyOf = (p: Vec3): string => p.map((x) => Math.round(x * 10 ** KEY_DECIMALS) + 0).join(',');

const BY_TOKEN = new Map<string, Move>(ALL_MOVES.map((m) => [formatMove(m), m]));
const TOKENS = [...BY_TOKEN.keys()];

interface StickerHome {
  readonly piece: number;
  readonly k: number;
  readonly colour: number;
  readonly centre: Vec3;
  readonly normal: Vec3;
  readonly tangent?: Vec3;
}

/** Centroid, normal and (when needed) tangent of one sticker, in the solved frame. */
function stickerHome(piece: number, k: number, face: FaceId): StickerHome {
  const normal = FACE_NORMAL[face];
  const cell = ARRANGEMENT.cells[PIECES[piece].cell];
  const outer = [...cell.points].map(gridPoint).filter((p) => dot(normal, p) > 1 - H);
  if (outer.length === 0) throw new Error(`piece ${piece} sticker ${k}: no outer-layer points on ${face}`);
  const sum = outer.reduce((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]] as Vec3, [0, 0, 0] as Vec3);
  const mean: Vec3 = [sum[0] / outer.length, sum[1] / outer.length, sum[2] / outer.length];
  // Half turn about the sticker's own centre: an outline that maps onto itself needs no tangent.
  const rel = outer.map((p): Vec3 => [p[0] - mean[0], p[1] - mean[1], p[2] - mean[2]]);
  const symmetric = rel.every((q) =>
    rel.some((r) => distance(r, [-q[0], -q[1], -q[2]]) < 1e-3),
  );
  if (symmetric) return { piece, k, colour: FACE_IDS.indexOf(face), centre: mean, normal };
  // Otherwise the first moment of the outline about the centre (weighted by distance squared): it turns with the
  // outline and has no ties, unlike a farthest point.
  let v: Vec3 = [0, 0, 0];
  for (const q of rel) {
    const w = dot(q, q);
    v = [v[0] + q[0] * w, v[1] + q[1] * w, v[2] + q[2] * w];
  }
  const tangent = normalize(v);
  return { piece, k, colour: FACE_IDS.indexOf(face), centre: mean, normal, tangent };
}

const STICKERS: StickerHome[] = PIECES.flatMap((p, piece) =>
  SHAPES[p.shape].faces.length === 0
    ? []
    : p.colors.map((face, k) => stickerHome(piece, k, face)),
);

export const adapter: EngineAdapter<GrillesState> = {
  id: 'mf8-grilles-2',
  title: 'MF8 Grilles II',
  app: 'grilles2',
  colours: FACE_IDS.map((f) => FACE_COLORS[f]),
  tokens: TOKENS,
  inverse: Object.fromEntries(TOKENS.map((t) => [t, t.endsWith("'") ? t.slice(0, -1) : `${t}'`])),
  solved: () => GrillesState.solved(),
  apply(state, token) {
    const move = BY_TOKEN.get(token);
    if (!move) throw new Error(`unknown token ${token}`);
    const next = state.clone();
    next.apply(move);
    return next;
  },
  stickers(state): StickerFrame[] {
    return STICKERS.map((s) => {
      const r = state.pose(s.piece);
      const frame: StickerFrame = {
        key: `${s.piece}:${s.k}`,
        colour: s.colour,
        centre: mat3Vec(r, s.centre),
        normal: mat3Vec(r, s.normal),
        ...(s.tangent ? { tangent: mat3Vec(r, s.tangent) } : {}),
      };
      return frame;
    });
  },
  notes: [
    'no fixed core: the centre is part of the state (a face turn carries the layer beyond its face plane)',
    'every turn is legal from every position (no blocking, no jumbling): one shape',
    'hidden pieces (inside the cube, bare plastic) are not exported: no sticker sees them',
    'tip turns (lower case) carry only what is inside the tip sphere; deep turns carry what is inside the deep sphere',
  ],
};
