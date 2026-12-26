/**
 * LanLan Master Clover Cube (src/masterclover): a jumbling edge-turner. 12 edge axes, each with an outer (shallow) and a wide (deep)
 * spherical cut; a turn rotates everything inside one cut sphere and is possible only when no piece straddles that sphere
 * (`MasterCloverState.canTurn`). A turn stops at the 180 degree half turn or at a jumble stop, an angle where the turned part lines up
 * with a neighbouring cut again; the engine lists the stops from the state (`MasterCloverState.stops`).
 *
 * Tokens (per cut, 24 cuts: `UF`..`DL`, `UFw`..`DLw`):
 *   `UF`            the half turn (its own inverse)
 *   `UF+`  `UF2+`.. the 1st, 2nd.. jumble stop clockwise (the engine's own `dir = -1`, as in the app's notation) turning less than 180
 *   `UF-`  `UF2-`.. the same anticlockwise
 * A stop beyond 180 degrees clockwise is the same rotation as a stop below 180 anticlockwise, so it is not a separate token.
 * The k-th stop one way and the k-th the other way are each other's inverse whenever the engine offers the way back; it does not
 * always (see apply), and then the jump is left out.
 */
import { ALIGN_TOL, FACE_COLORS, LOOK, MM } from '../../../../src/masterclover/config';
import { CUT_COUNT, CUT_SPHERES, FACE_NAMES, FACE_NORMAL as CUBE_FACE_NORMAL } from '../../../../src/masterclover/geometry';
import { type Move, formatMove } from '../../../../src/masterclover/notation';
import { PIECES, SHAPES } from '../../../../src/masterclover/pieces';
import { MasterCloverState, type Stop, type Turn, type TurnDir, invertTurn } from '../../../../src/masterclover/state';
import { type Vec3, mat3Vec } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

/** Most jumble stops (below 180 degrees, one direction) offered by any cut in any state seen; checked by the scratch test. */
export const MAX_JUMBLE_INDEX = 6;

type Tok = { readonly cut: number; readonly kind: 'half' } | { readonly cut: number; readonly kind: 'jumble'; readonly index: number; readonly dir: TurnDir };
const BY_TOKEN = new Map<string, Tok>();
const INVERSE: Record<string, string> = {};
for (let cut = 0; cut < CUT_COUNT; cut++) {
  const half: Move = { kind: 'half', cut };
  const hn = formatMove(half);
  BY_TOKEN.set(hn, { cut, kind: 'half' });
  INVERSE[hn] = hn;
  for (let index = 1; index <= MAX_JUMBLE_INDEX; index++) {
    const cw = formatMove({ kind: 'jumble', cut, index, dir: -1 });
    const ccw = formatMove({ kind: 'jumble', cut, index, dir: 1 });
    BY_TOKEN.set(cw, { cut, kind: 'jumble', index, dir: -1 });
    BY_TOKEN.set(ccw, { cut, kind: 'jumble', index, dir: 1 });
    INVERSE[cw] = ccw;
    INVERSE[ccw] = cw;
  }
}
const TOKENS = [...BY_TOKEN.keys()];

/** The engine's stop list per (state, cut, direction), kept while a state is expanded (the harness tries every token on one state). */
const STOP_CACHE = new WeakMap<MasterCloverState, Map<number, Stop[]>>();
function stopsOf(state: MasterCloverState, cut: number, dir: TurnDir): Stop[] {
  let byCut = STOP_CACHE.get(state);
  if (!byCut) STOP_CACHE.set(state, (byCut = new Map()));
  const key = cut * 2 + (dir > 0 ? 1 : 0);
  let hit = byCut.get(key);
  if (!hit) byCut.set(key, (hit = state.stops(cut, dir)));
  return hit;
}

/** The turn a token means in `state` (the engine's own stop list), or null when the cut is blocked or that stop does not exist there. */
export function turnFor(state: MasterCloverState, tok: Tok): Turn | null {
  if (!state.canTurn(tok.cut)) return null;
  if (tok.kind === 'half') return stopsOf(state, tok.cut, -1).find((s) => s.isHalf)?.turn ?? null;
  const jumbles = stopsOf(state, tok.cut, tok.dir).filter((s) => !s.isHalf && s.angle < Math.PI - ALIGN_TOL);
  return jumbles[tok.index - 1]?.turn ?? null;
}

// -- stickers -----------------------------------------------------------------------------------------------------------
/**
 * Sticker centres in each canonical shape's frame: the centroid of each connected region of the piece's cell on its cube face
 * (a grid over the face, eroded by the sticker inset, kept where the point is inside every cut sphere the shape is inside and outside every one it is outside,
 * exactly the shape definition in pieces.ts). A centre piece has two regions on its face (corner square and diamond), every other
 * stickered shape one per face.
 */
const GRID = 400;
/** A sticker sits this far inside its piece's face (the app's own sticker inset); it is what splits a centre's face region at its thin neck. */
const INSET = LOOK.stickerInsetMm * MM;
function regionCentroids(shapeIndex: number, face: number): Vec3[] {
  const shape = SHAPES[shapeIndex];
  const n = CUBE_FACE_NORMAL[face];
  const ax = n.findIndex((x) => x !== 0);
  const [u, v] = [0, 1, 2].filter((i) => i !== ax);
  const ok = new Uint8Array(GRID * GRID);
  const point = (a: number, b: number): Vec3 => {
    const p: [number, number, number] = [0, 0, 0];
    p[ax] = n[ax];
    p[u] = -1 + (2 * (a + 0.5)) / GRID;
    p[v] = -1 + (2 * (b + 0.5)) / GRID;
    return p;
  };
  const dist = (p: Vec3, k: number): number => {
    const c = CUT_SPHERES[k].center;
    return Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - CUT_SPHERES[k].radius;
  };
  for (let a = 0; a < GRID; a++) {
    for (let b = 0; b < GRID; b++) {
      const p = point(a, b);
      if (shape.inside.every((k) => dist(p, k) <= 0) && shape.outside.every((k) => dist(p, k) >= 0)) ok[a * GRID + b] = 1;
    }
  }
  // erode by the sticker inset: keep a cell only if every cell within INSET of it (and the face edge) is part of the region
  const reach = Math.ceil(INSET / (2 / GRID));
  const eroded = new Uint8Array(GRID * GRID);
  for (let a = 0; a < GRID; a++) {
    for (let b = 0; b < GRID; b++) {
      if (!ok[a * GRID + b]) continue;
      let keep = 1;
      for (let da = -reach; da <= reach && keep; da++) {
        for (let db = -reach; db <= reach; db++) {
          if (Math.hypot(da, db) * (2 / GRID) > INSET) continue;
          const a2 = a + da;
          const b2 = b + db;
          if (a2 < 0 || b2 < 0 || a2 >= GRID || b2 >= GRID || !ok[a2 * GRID + b2]) {
            keep = 0;
            break;
          }
        }
      }
      eroded[a * GRID + b] = keep;
    }
  }
  ok.set(eroded);
  const label = new Int32Array(GRID * GRID).fill(-1);
  const out: Vec3[] = [];
  for (let s = 0; s < GRID * GRID; s++) {
    if (!ok[s] || label[s] >= 0) continue;
    const id = out.length;
    const stack = [s];
    label[s] = id;
    let sum: Vec3 = [0, 0, 0];
    let count = 0;
    while (stack.length) {
      const t = stack.pop()!;
      const a = Math.floor(t / GRID);
      const b = t % GRID;
      const p = point(a, b);
      sum = [sum[0] + p[0], sum[1] + p[1], sum[2] + p[2]];
      count++;
      for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a2 = a + da;
        const b2 = b + db;
        if (a2 < 0 || b2 < 0 || a2 >= GRID || b2 >= GRID) continue;
        const t2 = a2 * GRID + b2;
        if (ok[t2] && label[t2] < 0) {
          label[t2] = id;
          stack.push(t2);
        }
      }
    }
    if (count >= 20) out.push([sum[0] / count, sum[1] / count, sum[2] / count]); // ignore grid-sized slivers
    else out.push([NaN, NaN, NaN]);
  }
  return out.filter((c) => !Number.isNaN(c[0]));
}

/** The half turn about the tip's own edge axis (x, y, z) -> (-x, z, y) swaps its two faces (UP <-> FRONT). */
const FLIP = (p: Vec3): Vec3 => [-p[0], p[2], p[1]];

interface ShapeSticker {
  readonly face: number; // canonical face index (FACE_NAMES), -1 for the hidden pseudo-stickers
  readonly centre: Vec3;
  readonly normal: Vec3;
}
const FRONT = FACE_NAMES.indexOf('F');
const UP = FACE_NAMES.indexOf('U');
const S = Math.SQRT1_2;

function shapeStickers(shapeIndex: number): ShapeSticker[] {
  const shape = SHAPES[shapeIndex];
  if (shape.name === 'inner-edge') {
    // no visible sticker, but its pose changes what is blocked later (rule 4): two hidden frames swapped by the piece's own half
    // turn, so the half turn (which leaves the cell unchanged) gives the same occupied positions
    const a: Vec3 = [0.3, 0.4, 0.4];
    const nrm: Vec3 = [0, S, S];
    return [
      { face: -1, centre: a, normal: nrm },
      { face: -1, centre: FLIP(a), normal: nrm },
    ];
  }
  if (shape.name === 'tip') {
    // computed once on FRONT, the UP sticker is its image under the tip's own half turn so the two stay exact mirror images
    const front = regionCentroids(shapeIndex, FRONT);
    if (front.length !== 1) throw new Error(`tip: ${front.length} regions on F`);
    const c: Vec3 = [0, front[0][1], 1]; // x = 0 by symmetry
    return [
      { face: UP, centre: FLIP(c), normal: CUBE_FACE_NORMAL[UP] },
      { face: FRONT, centre: c, normal: CUBE_FACE_NORMAL[FRONT] },
    ].sort((p, q) => shape.faces.indexOf(p.face) - shape.faces.indexOf(q.face));
  }
  const out: ShapeSticker[] = [];
  for (const f of shape.faces) {
    const regions = regionCentroids(shapeIndex, f);
    const want = shape.name === 'centre' ? 2 : 1;
    if (regions.length !== want) throw new Error(`${shape.name}: ${regions.length} regions on face ${FACE_NAMES[f]}, expected ${want}`);
    // fixed order: by distance from the face centre
    regions.sort((p, q) => Math.hypot(...p) - Math.hypot(...q) || p[0] - q[0]);
    for (const centre of regions) out.push({ face: f, centre, normal: CUBE_FACE_NORMAL[f] });
  }
  return out;
}
const SHAPE_STICKERS = SHAPES.map((_, i) => shapeStickers(i));

const HIDDEN = FACE_NAMES.length; // colour index of the hidden inner-edge frames
const COLOURS = [...FACE_NAMES.map((f) => '#' + FACE_COLORS[f].toString(16).padStart(6, '0')), '#16181c'];

const STICKERS = PIECES.flatMap((p, piece) =>
  SHAPE_STICKERS[p.shape].map((s, k) => ({
    piece,
    key: `${piece}:${k}`,
    colour: s.face < 0 ? HIDDEN : p.colors[SHAPES[p.shape].faces.indexOf(s.face)],
    centre: s.centre,
    normal: s.normal,
  })),
);

export const adapter: EngineAdapter<MasterCloverState> = {
  id: 'lanlan-master-clover-cube',
  title: 'LanLan Master Clover Cube',
  app: 'masterclover',
  colours: COLOURS,
  tokens: TOKENS,
  inverse: INVERSE,
  solved: () => MasterCloverState.solved(),
  apply(state, token) {
    const turn = turnFor(state, BY_TOKEN.get(token)!);
    if (!turn) return null;
    const next = state.clone();
    next.apply(turn);
    const tok = BY_TOKEN.get(token)!;
    if (tok.kind === 'jumble') {
      // The engine's stops are not symmetric: a state that is not itself lined up with a neighbouring cut can jump to a lined-up
      // one that then offers no stop back. Keep a jumble only when the inverse token turns it back exactly, so every move has an
      // inverse move (rule 2). Half turns always undo themselves.
      const inverse = BY_TOKEN.get(INVERSE[token])!;
      const back = turnFor(next, inverse);
      if (!back || back.rotId !== invertTurn(state.model, turn).rotId) return null;
    }
    return next;
  },
  stickers(state): StickerFrame[] {
    return STICKERS.map((s) => {
      const m = state.matrix(s.piece);
      return { key: s.key, colour: s.colour, centre: mat3Vec(m, s.centre), normal: mat3Vec(m, s.normal) };
    });
  },
  notes: [
    '24 cuts (12 edge axes x outer/wide); tokens: half turn, and the k-th jumble stop below 180 degrees clockwise (+) / anticlockwise (-), k = 1..' + MAX_JUMBLE_INDEX +
      '; the stop list is the engine\'s own (MasterCloverState.stops) so a token is a different angle in a shape-shifted state (the harness splits it into several moves)',
    'a turn is blocked exactly when MasterCloverState.canTurn is false (some piece straddles the cut sphere); nothing re-implemented',
    '96 moving pieces: 12 tips (2 stickers), 48 petals (1), 24 centres (2 on one face: corner square and diamond) = 120 visible stickers; sticker centre = centroid of the piece cell on its cube face, carried by the piece matrix, normal = face normal; no tangents (two non-parallel frames fix every piece pose)',
    'hidden state (rule 4): the 12 inner edges show no sticker but their pose decides what is blocked, so each exports 2 pseudo-stickers (colour #16181c) that swap under the inner edge\'s own half turn; 24 extra frames, 144 in all',
    'the whole-cube rotation is not a move; there is no fixed core in the engine, pieces are reported as the app stores them',
  ],
};
