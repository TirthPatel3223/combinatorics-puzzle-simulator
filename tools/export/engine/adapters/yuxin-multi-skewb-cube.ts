/**
 * YuXin Multi-Skewb Cube (src/multiskewb): eight corner turns, each a third of a revolution, never blocked.
 *
 * Tokens: the eight corners by name, clockwise (e.g. UFR) and anticlockwise (UFR'). A turn has order 3, so the
 * inverse of a clockwise turn is the anticlockwise one and no token is its own inverse.
 *
 * Frames: a piece's group sits at pose ∘ solved placement (groupPlacement in render/meshes.ts), so a sticker's world
 * frame is pose · rot · (local frame), with rot the piece's solved placement and the local frame in the shape's own
 * frame (the one SHAPES uses):
 *   - shell stickers: centre = centroid of the piece's region on its face (the face square clipped by the cut planes,
 *     s·p > CUT for the piece's carrying corners and s·p < CUT for the rest; exact clipping, so frames are exact rotations
 *     of each other), normal = the face normal;
 *   - ball stickers: centre = the app's own seed for the sticker (ballStickerRegion, a closed-form point inside its
 *     patch) at BALL_RADIUS; normal = that direction (the patch is on the sphere); tangent = the face normal projected
 *     into the tangent plane, where that projection is large enough to fix the sticker's orientation.
 *
 * Sticker keys are `${piece}:${k}` over the 59 placements: 132 stickers (shell 78, ball 54), the same count as the app's
 * STICKER_COUNT. Every state occupies the same 132 frames, so the colour-blind export has one shape.
 *
 * Checked: the adapter reproduces the app's piece caps from its poses (the caps are a function of the pose, so the frames
 * determine the carried corners), and the export's own consistency checks pass except walk_left_the_export, which the
 * harness currently raises on every complete export (see harness_change_needed in the report).
 */
import { BALL_RADIUS, CUT, FACE_COLORS, FACE_IDS, type FaceId } from '../../../../src/multiskewb/config';
import { CORNERS, FACE_NORMAL, type Move } from '../../../../src/multiskewb/geometry';
import { formatMove } from '../../../../src/multiskewb/notation';
import { PIECE_KINDS, PIECES, SHAPES, type PieceKind, type Shape } from '../../../../src/multiskewb/pieces';
import { ballStickerRegion } from '../../../../src/multiskewb/render/csg';
import { MultiSkewbState } from '../../../../src/multiskewb/state';
import { type Vec3, add, dot, length, mat3Mul, mat3Vec, normalize, scale } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { polygonCentroid } from '../helpers';

const MOVES: Move[] = CORNERS.flatMap((_, corner) => ([1, -1] as const).map((dir) => ({ corner, dir })));
const BY_TOKEN = new Map(MOVES.map((m) => [formatMove(m), m]));
const TOKENS = [...BY_TOKEN.keys()];

interface LocalFrame {
  readonly centre: Vec3;
  readonly normal: Vec3;
  readonly tangent?: Vec3;
}

/**
 * Centroid of a shell sticker in the shape's own frame: the face square clipped by the cut planes (the points beyond
 * exactly the shape's carrying corners' cuts, s·p > CUT). Clipping is exact, so a piece's frames are exact rotations
 * of one another in every state.
 */
function shellFrame(shape: Shape, face: FaceId): LocalFrame {
  const n = FACE_NORMAL[face];
  const axis = n.findIndex((x) => x !== 0);
  const [b, c] = [0, 1, 2].filter((i) => i !== axis);
  const corner = (u: number, v: number): Vec3 => {
    const p: [number, number, number] = [0, 0, 0];
    p[axis] = n[axis];
    p[b] = u;
    p[c] = v;
    return p;
  };
  let poly: Vec3[] = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
  CORNERS.forEach((k, i) => {
    const inCaps = shape.caps.includes(i);
    const g = (p: Vec3): number => (inCaps ? dot(k.vertex, p) - CUT : CUT - dot(k.vertex, p));
    poly = clip(poly, g);
  });
  if (poly.length < 3) throw new Error(`no shell region for ${shape.kind} on ${face}`);
  return { centre: polygonCentroid(poly), normal: n };
}

/** Sutherland-Hodgman: the part of a convex polygon where g >= 0. */
function clip(poly: readonly Vec3[], g: (p: Vec3) => number): Vec3[] {
  const out: Vec3[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const ga = g(a);
    const gb = g(b);
    if (ga >= 0) out.push(a);
    if ((ga >= 0) !== (gb >= 0)) {
      const t = ga / (ga - gb);
      out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])]);
    }
  });
  return out;
}

/**
 * Ball sticker in the shape's own frame. Its centre is the app's own seed direction for the sticker (a point well inside
 * its patch, in closed form, so the frame is an exact rotation of the local frame in every state), at BALL_RADIUS; its
 * normal is that direction, and its tangent the face normal projected into the tangent plane (the sticker's orientation),
 * where that projection is large enough to fix it.
 */
function ballFrame(shape: Shape, face: FaceId): LocalFrame {
  const { seed } = ballStickerRegion(shape, face);
  const dir = normalize(seed);
  const f = FACE_NORMAL[face];
  const proj = add(f, scale(dir, -dot(f, dir)));
  const tangent = length(proj) > 0.3 ? normalize(proj) : undefined;
  return { centre: scale(dir, BALL_RADIUS), normal: dir, ...(tangent ? { tangent } : {}) };
}

/** Local frame of every shape sticker, by kind and sticker index (the order of PIECES[i].colors). */
const LOCAL: Record<PieceKind, LocalFrame[]> = Object.fromEntries(
  PIECE_KINDS.map((kind) => {
    const shape = SHAPES[kind];
    return [kind, shape.stickers.map((s) => (s.layer === 'shell' ? shellFrame(shape, s.face) : ballFrame(shape, s.face)))];
  }),
) as Record<PieceKind, LocalFrame[]>;

const STICKERS = PIECES.flatMap((piece, i) =>
  piece.colors.map((colour, k) => ({
    i,
    key: `${i}:${k}`,
    colour: FACE_IDS.indexOf(colour),
    local: LOCAL[piece.kind][k],
  })),
);

export const adapter: EngineAdapter<MultiSkewbState> = {
  id: 'yuxin-multi-skewb-cube',
  title: 'YuXin Multi-Skewb Cube',
  app: 'multiskewb',
  colours: FACE_IDS.map((f) => FACE_COLORS[f]),
  tokens: TOKENS,
  inverse: Object.fromEntries(TOKENS.map((t) => [t, t.endsWith("'") ? t.slice(0, -1) : `${t}'`])),
  solved: () => MultiSkewbState.solved(),
  apply(state, token) {
    // The engine never blocks a turn: every corner turn applies to every state.
    const next = state.clone();
    next.apply(BY_TOKEN.get(token)!);
    return next;
  },
  stickers(state): StickerFrame[] {
    return STICKERS.map((s) => {
      const place = mat3Mul(state.pose(s.i), PIECES[s.i].rot);
      const { local } = s;
      return {
        key: s.key,
        colour: s.colour,
        centre: mat3Vec(place, local.centre),
        normal: mat3Vec(place, local.normal),
        ...(local.tangent ? { tangent: mat3Vec(place, local.tangent) } : {}),
      };
    });
  },
  notes: [
    'no fixed core: the core piece never moves, the rest of the puzzle is carried by the eight corner turns',
    'shell stickers: centroid of the piece\'s region on its face, normal = face normal',
    'ball stickers: the app\'s seed point of the patch at BALL_RADIUS, normal radial, tangent = face orientation where it is defined',
    'hidden state (which corners carry each piece) is a function of the piece poses, so the sticker frames determine it',
  ],
};
