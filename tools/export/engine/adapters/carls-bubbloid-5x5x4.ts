/**
 * Carl's Bubbloid 5×5×4 (src/bubbloid): eight corner turns, each a third of a revolution, never blocked.
 *
 * The engine keeps one placement (pose) per piece, and a turn carries the pieces inside its ball. That pose is the
 * whole state: nothing the app stores is hidden from the export, so no pseudo-sticker is needed. The fixed core (one
 * piece, six stickers, the face centres) is outside every turning ball, so it never moves; it is exported as visible.
 *
 * Frames: a sticker is a region of the box face, bounded by the fixed cut spheres. Each solved region's centroid is
 * sampled with the engine's own pieceAt (a "spot"). A piece carries its region rigidly, so in any state the sticker's
 * transported centroid lies on the spot it now occupies (about 1e-3 away, from the sampling). It is matched to that
 * spot and reported at the spot's exact centre, so equal spots give equal frames. The normal is the transported face
 * normal.
 *
 * No tangent. The box's rectangular faces are not what the eye sees: the visible sticker is the groove-bounded region,
 * and the grooves are fixed in space, so a sticker's region is fixed by its spot. A tangent along the box's long side
 * (x on F/B, z on R/L) was tried and gave 390 positions and over 100,000 shapes; without it the export is 134 positions
 * and one shape, which is what a puzzle that is never blocked should give.
 *
 * Legality is the engine's own (none: turns are never blocked).
 */
import { A, FACE_COLORS, FACE_IDS, H, type FaceId } from '../../../../src/bubbloid/config';
import { CORNERS, FACE_NORMAL, type Move, type Pose } from '../../../../src/bubbloid/geometry';
import { formatMove } from '../../../../src/bubbloid/notation';
import { PIECES, pieceAt } from '../../../../src/bubbloid/pieces';
import { BubbloidState } from '../../../../src/bubbloid/state';
import type { Vec3 } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move, turn } from '../helpers';

const HALF: Vec3 = [H, A, H];
/** Grid cells per box-face side when sampling the solved sticker regions. */
const GRID = 240;
/** A transported centroid must lie this close to a solved spot (the sampling error is about 1e-3). */
const SPOT_TOL = 0.05;

const MOVES: Move[] = CORNERS.flatMap((_, corner) => ([1, -1] as const).map((dir) => ({ corner, dir })));
const BY_TOKEN = new Map(MOVES.map((m) => [formatMove(m), m]));
const TOKENS = [...BY_TOKEN.keys()];

/** Centroid of each (piece, face) region on the solved box, sampled on a grid of cell centres on every box face. */
function solvedCentres(): Map<string, Vec3> {
  const sums = new Map<string, { s: [number, number, number]; n: number }>();
  for (const face of FACE_IDS) {
    const n = FACE_NORMAL[face];
    const axis = n.findIndex((x) => Math.abs(x) > 0.5);
    const others = [0, 1, 2].filter((i) => i !== axis);
    for (let i = 0; i < GRID; i++) {
      for (let j = 0; j < GRID; j++) {
        const p: [number, number, number] = [0, 0, 0];
        p[axis] = n[axis] * HALF[axis];
        p[others[0]] = -HALF[others[0]] + ((i + 0.5) * 2 * HALF[others[0]]) / GRID;
        p[others[1]] = -HALF[others[1]] + ((j + 0.5) * 2 * HALF[others[1]]) / GRID;
        const piece = pieceAt(p);
        if (piece < 0) continue;
        const key = `${piece}:${face}`;
        const acc = sums.get(key) ?? { s: [0, 0, 0] as [number, number, number], n: 0 };
        acc.s = [acc.s[0] + p[0], acc.s[1] + p[1], acc.s[2] + p[2]];
        acc.n++;
        sums.set(key, acc);
      }
    }
  }
  const out = new Map<string, Vec3>();
  for (const [key, acc] of sums) out.set(key, [acc.s[0] / acc.n, acc.s[1] / acc.n, acc.s[2] / acc.n]);
  return out;
}

const SOLVED = solvedCentres();

/** One entry per sticker, in the solved state: its piece, its index on the piece, its own solved centroid and face normal. */
const STICKERS = PIECES.flatMap((piece, p) =>
  piece.colors.map((face, k) => {
    const centre = SOLVED.get(`${p}:${face}`);
    if (!centre) throw new Error(`bubbloid 5x5x4: no solved region for piece ${p} sticker ${k} on ${face}`);
    return {
      key: `${p}:${k}`,
      piece: p,
      local: k,
      colour: FACE_IDS.indexOf(face),
      centre,
      normal: FACE_NORMAL[face] as Vec3,
    };
  }),
);

/** The spots: the solved centre and normal of every sticker region (the same order as STICKERS). */
const SPOTS = STICKERS.map((s) => ({ centre: s.centre, normal: s.normal }));

/** Per (piece, placement): the spot each of its stickers is on. Few placements occur, so this is cached. */
const placementCache = new Map<string, number[]>();

function placement(piece: number, pose: Pose): number[] {
  const k = `${piece}|${pose.m.join(',')}|${pose.t.map((x) => x.toFixed(6)).join(',')}`;
  const hit = placementCache.get(k);
  if (hit) return hit;
  const out: number[] = [];
  for (const s of STICKERS.filter((x) => x.piece === piece)) {
    const c = move(pose.m, s.centre, pose.t);
    const n = turn(pose.m, s.normal);
    let best = -1;
    let bestD = Infinity;
    SPOTS.forEach((sp, j) => {
      if (sp.normal[0] * n[0] + sp.normal[1] * n[1] + sp.normal[2] * n[2] < 0.5) return;
      const d = Math.hypot(c[0] - sp.centre[0], c[1] - sp.centre[1], c[2] - sp.centre[2]);
      if (d < bestD) {
        bestD = d;
        best = j;
      }
    });
    if (best < 0 || bestD > SPOT_TOL) throw new Error(`bubbloid 5x5x4: sticker of piece ${piece} is on no solved spot`);
    out.push(best);
  }
  placementCache.set(k, out);
  return out;
}

export const adapter: EngineAdapter<BubbloidState> = {
  id: 'carls-bubbloid-5x5x4',
  title: "Carl's Bubbloid 5×5×4",
  app: 'bubbloid',
  colours: FACE_IDS.map((f: FaceId) => FACE_COLORS[f]),
  tokens: TOKENS,
  inverse: Object.fromEntries(TOKENS.map((t) => [t, t.endsWith("'") ? t.slice(0, -1) : `${t}'`])),
  solved: () => BubbloidState.solved(),
  apply(state, token) {
    const m = BY_TOKEN.get(token);
    if (!m) return null;
    const next = state.clone();
    next.apply(m);
    return next;
  },
  stickers(state): StickerFrame[] {
    const spots: number[][] = [];
    for (let p = 0; p < PIECES.length; p++) spots.push(placement(p, state.pose(p)));
    return STICKERS.map((s) => ({
      key: s.key,
      colour: s.colour,
      centre: SPOTS[spots[s.piece][s.local]].centre,
      normal: turn(state.pose(s.piece).m, s.normal),
    }));
  },
  notes: [
    'no hidden state: each piece placement is the whole state; turns are never blocked; the core never moves',
    "sticker frames: a sticker is a box-face region with a solved centroid (grid sampled with pieceAt); a moved sticker is matched to the spot it lands on and reported at that spot's centre",
    'no tangent: the visible sticker is the groove-bounded region, fixed by its spot; the box faces are virtual',
    'fixed core (6 face-centre stickers) exported as visible',
  ],
};
