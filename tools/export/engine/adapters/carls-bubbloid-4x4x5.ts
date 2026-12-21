/**
 * Carl's Bubbloid 4×4×5 (src/bubbloid4x4x5): eight corner turns, each a third of a revolution, never blocked.
 *
 * The engine keeps one placement (pose) per piece, and a turn carries the pieces inside its ball. That pose is the
 * whole state: nothing hidden is left out, so no pseudo-sticker is needed. The fixed core (one piece, four stickers)
 * never moves, but its stickers are visible, so it is exported like the rest.
 *
 * Frames: a sticker's centre is the centroid of its region on its box face in the solved puzzle (sampled on a grid
 * with the engine's own pieceAt, so no sticker geometry is re-derived here). Its normal is the solved face normal.
 * Both move with the piece's pose. No tangent: a sticker is a plain square-ish region and turning it about its own
 * normal is not visible on the puzzle's own sticker set. Legality is the engine's (none: turns are never blocked).
 */
import { FACE_COLORS, FACE_IDS, A, H } from '../../../../src/bubbloid4x4x5/config';
import { CORNERS, FACE_NORMAL, type FaceId, type Move } from '../../../../src/bubbloid4x4x5/geometry';
import { formatMove } from '../../../../src/bubbloid4x4x5/notation';
import { BubbloidState } from '../../../../src/bubbloid4x4x5/state';
import { PIECES, pieceAt } from '../../../../src/bubbloid4x4x5/pieces';
import { type Vec3, distance } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move, turn } from '../helpers';

const HALF: Vec3 = [A, H, A];
const GRID = 96;

const MOVES: Move[] = CORNERS.flatMap((_, corner) => ([1, -1] as const).map((dir) => ({ corner, dir })));
const BY_TOKEN = new Map(MOVES.map((m) => [formatMove(m), m]));
const TOKENS = [...BY_TOKEN.keys()];

/**
 * Centroid of each (piece, face) region on the solved box, sampled on a grid of cell centres on every box face.
 * A piece's sticker on a face is exactly the set of face points that pieceAt assigns to that piece.
 */
function stickerCentres(): Map<string, Vec3> {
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
  // Rounded to 3 decimals so every rigid copy of a centre rounds identically at the harness's 4 decimals (an
  // unrounded centroid sitting near a rounding boundary made one sticker look like two frames).
  for (const [key, acc] of sums) {
    const c = [acc.s[0] / acc.n, acc.s[1] / acc.n, acc.s[2] / acc.n].map((x) => Math.round(x * 1000) / 1000);
    out.set(key, [c[0], c[1], c[2]]);
  }
  return out;
}

const CENTRES = stickerCentres();

const STICKERS = PIECES.flatMap((piece, p) =>
  piece.colors.map((face, k) => {
    const centre = CENTRES.get(`${p}:${face}`);
    if (!centre) throw new Error(`bubbloid: no solved centre for piece ${p} sticker ${k} on ${face}`);
    return { key: `${p}:${k}`, face, colour: FACE_IDS.indexOf(face), centre, normal: FACE_NORMAL[face] as Vec3 };
  }),
);

interface StickerCell {
  readonly centre: Vec3;
  readonly normal: Vec3;
}

/** The solved cells: one centre and outward normal per sticker. */
const CELLS: readonly StickerCell[] = STICKERS.map((s) => ({ centre: s.centre, normal: s.normal }));

export const adapter: EngineAdapter<BubbloidState> = {
  id: 'carls-bubbloid-4x4x5',
  title: "Carl's Bubbloid 4×4×5",
  app: 'bubbloid4x4x5',
  colours: FACE_IDS.map((f: FaceId) => FACE_COLORS[f]),
  tokens: TOKENS,
  // centres sit on a 0.001 grid (see stickerCentres); 6 decimals keeps distinct stickers apart in the harness's keys
  decimals: 6,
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
    return STICKERS.map((s) => {
      const pose = state.pose(Number(s.key.split(':')[0]));
      const normal = turn(pose.m, s.normal);
      // The sticker's rigid image lands on the solved centre of the cell it now covers, up to the grid sampling error
      // of the centroid (the 120° corner turn is not a symmetry of that grid). Snap to that cell's centre, so every
      // state has the same occupied positions; a sticker that is not near any cell is a real error and throws.
      const image = move(pose.m, s.centre, pose.t);
      let best: StickerCell | undefined;
      let bestD = Infinity;
      for (const cell of CELLS) {
        if (distance(cell.normal, normal) > 1e-6) continue;
        const d = distance(cell.centre, image);
        if (d < bestD) [best, bestD] = [cell, d];
      }
      if (!best || bestD > 0.02) throw new Error(`bubbloid: ${s.key} is ${bestD.toFixed(4)} from its nearest cell`);
      return { key: s.key, colour: s.colour, centre: best.centre, normal };
    });
  },
  notes: [
    'no hidden state: each piece placement is the whole state; turns are never blocked',
    'the fixed core (4 stickers) never moves; its stickers are exported as visible',
    'sticker centres: centroids of each sticker region on the solved box, sampled with the engine pieceAt',
  ],
};
