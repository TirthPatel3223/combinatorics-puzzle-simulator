/**
 * LanLan Sunflower Cube (src/sunflower): a cornerless 24-axis jumbling edge-turner. A turn rotates everything inside one cut sphere and
 * is possible only when no moving piece straddles that sphere (`SunflowerState.canTurn`). A turn stops at an angle where the turned
 * part lines up with a neighbouring cut again; the engine lists those stops from the state (`SunflowerState.stops`).
 *
 * Tokens (24 axes, `UFR`..`DLB`):
 *   `UFR+`  `UFR2+`..  the 1st, 2nd.. stop clockwise (the engine's `dir = -1`, as in the app's notation) turning less than 180 degrees
 *   `UFR-`  `UFR2-`..  the same anticlockwise
 * A stop beyond 180 degrees one way is the same rotation as a stop below 180 the other way, so it is not a separate token.
 * 180 degrees is never a stop (it straddles neighbouring spheres).
 */
import { ALIGN_TOL, FACE_COLORS, LOOK, MM } from '../../../../src/sunflower/config';
import { AXIS_COUNT, AXIS_NAMES, CUT_SPHERES, FACE_NAMES, FACE_NORMAL as CUBE_FACE_NORMAL } from '../../../../src/sunflower/geometry';
import { PIECES, SHAPES } from '../../../../src/sunflower/pieces';
import { SunflowerState, type Stop, type Turn, type TurnDir, invertTurn } from '../../../../src/sunflower/state';
import { type Vec3, mat3Vec } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

/** Most stops (below 180 degrees, one direction) offered by any axis in any state seen; checked by the scratch test. */
export const MAX_STOP_INDEX = 4;

interface Tok {
  readonly axis: number;
  readonly index: number;
  readonly dir: TurnDir;
}
const BY_TOKEN = new Map<string, Tok>();
const INVERSE: Record<string, string> = {};
for (let axis = 0; axis < AXIS_COUNT; axis++) {
  for (let index = 1; index <= MAX_STOP_INDEX; index++) {
    const base = AXIS_NAMES[axis] + (index > 1 ? String(index) : '');
    const cw = `${base}+`;
    const ccw = `${base}-`;
    BY_TOKEN.set(cw, { axis, index, dir: -1 });
    BY_TOKEN.set(ccw, { axis, index, dir: 1 });
    INVERSE[cw] = ccw;
    INVERSE[ccw] = cw;
  }
}
const TOKENS = [...BY_TOKEN.keys()];

/** The engine's stop list per (state, axis, direction), kept while a state is expanded (the harness tries every token on one state). */
const STOP_CACHE = new WeakMap<SunflowerState, Map<number, Stop[]>>();
function stopsOf(state: SunflowerState, axis: number, dir: TurnDir): Stop[] {
  let byAxis = STOP_CACHE.get(state);
  if (!byAxis) STOP_CACHE.set(state, (byAxis = new Map()));
  const key = axis * 2 + (dir > 0 ? 1 : 0);
  let hit = byAxis.get(key);
  if (!hit) byAxis.set(key, (hit = state.stops(axis, dir)));
  return hit;
}

/** The turn a token means in `state` (the engine's own stop list), or null when the axis is blocked or that stop does not exist there. */
export function turnFor(state: SunflowerState, tok: Tok): Turn | null {
  if (!state.canTurn(tok.axis)) return null;
  const stops = stopsOf(state, tok.axis, tok.dir).filter((s) => s.angle < Math.PI - ALIGN_TOL);
  return stops[tok.index - 1]?.turn ?? null;
}

// -- stickers -----------------------------------------------------------------------------------------------------------
/**
 * Sticker centres in each canonical shape's frame: the centroid of each connected region of the piece's cell on its cube face
 * (a grid over the face, eroded by the sticker inset, kept where the point is inside every cut sphere the shape is inside and outside
 * every one it is outside, exactly the shape definition in pieces.ts).
 */
const GRID = 400;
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
    if (count >= 20) out.push([sum[0] / count, sum[1] / count, sum[2] / count]);
    else out.push([NaN, NaN, NaN]);
  }
  return out.filter((c) => !Number.isNaN(c[0]));
}

interface ShapeSticker {
  readonly face: number; // canonical face index (FACE_NAMES), -1 for the hidden pseudo-sticker
  readonly centre: Vec3;
  readonly normal: Vec3;
}
const D = 1 / Math.sqrt(3);

function shapeStickers(shapeIndex: number): ShapeSticker[] {
  const shape = SHAPES[shapeIndex];
  if (shape.name === 'corner-hidden') {
    // No visible sticker, but its position decides what is blocked and what moves (rule 4): one frame on the wedge's own
    // threefold axis (the wedge is symmetric under turning about it, so a single frame is exactly the information it carries).
    return [{ face: -1, centre: [0.74, 0.74, 0.74], normal: [D, D, D] }];
  }
  const out: ShapeSticker[] = [];
  for (const f of shape.faces) {
    const regions = regionCentroids(shapeIndex, f);
    if (regions.length !== 1) throw new Error(`${shape.name}: ${regions.length} regions on face ${FACE_NAMES[f]}, expected 1`);
    out.push({ face: f, centre: regions[0], normal: CUBE_FACE_NORMAL[f] });
  }
  return out;
}
const SHAPE_STICKERS = SHAPES.map((_, i) => shapeStickers(i));

const HIDDEN = FACE_NAMES.length; // colour index of the hidden corner-wedge frames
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

export const adapter: EngineAdapter<SunflowerState> = {
  id: 'lanlan-sunflower-cube',
  title: 'LanLan Sunflower Cube',
  app: 'sunflower',
  colours: COLOURS,
  tokens: TOKENS,
  inverse: INVERSE,
  solved: () => SunflowerState.solved(),
  apply(state, token) {
    const tok = BY_TOKEN.get(token)!;
    const turn = turnFor(state, tok);
    if (!turn) return null;
    const next = state.clone();
    next.apply(turn);
    // The engine's stops are not symmetric: a state that is not itself lined up with a neighbouring cut can jump to a lined-up
    // one that then offers no stop back. Keep a turn only when the inverse token turns it back exactly, so every move has an
    // inverse move (rule 2).
    const back = turnFor(next, BY_TOKEN.get(INVERSE[token])!);
    if (!back || back.rotId !== invertTurn(state.model, turn).rotId) return null;
    return next;
  },
  stickers(state): StickerFrame[] {
    return STICKERS.map((s) => {
      const m = state.matrix(s.piece);
      return { key: s.key, colour: s.colour, centre: mat3Vec(m, s.centre), normal: mat3Vec(m, s.normal) };
    });
  },
  notes: [
    '24 axes (12 cube edges x 2); tokens: the k-th stop below 180 degrees clockwise (+) / anticlockwise (-), k = 1..' + MAX_STOP_INDEX +
      "; the stop list is the engine's own (SunflowerState.stops) so a token is a different angle in a shape-shifted state (the harness splits it into several moves)",
    'a turn is blocked exactly when SunflowerState.canTurn is false (some piece straddles the cut sphere); nothing re-implemented',
    'a stop is kept only if the inverse token undoes it exactly (the engine can offer a stop with no stop back)',
    '68 moving pieces: 24 wings (2 stickers), 12 edges (2), 24 leaves (1), 8 hidden corner wedges; plus the fixed core with 6 centre stickers = 102 visible stickers; sticker centre = centroid of the piece cell on its cube face, carried by the piece matrix, normal = face normal; no tangents',
    'hidden state (rule 4): each corner wedge shows no sticker but its position decides blocking, so it exports 1 pseudo-sticker (colour #16181c) on its own threefold axis; the wedge is invariant under turning about that axis',
    'the core is fixed in the engine, so the whole-cube rotation is not part of the state',
  ],
};
