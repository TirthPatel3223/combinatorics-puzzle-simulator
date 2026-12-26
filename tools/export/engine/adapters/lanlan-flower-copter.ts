/**
 * LanLan Flower Copter (src/flowercopter): a jumbling puzzle with 20 spherical cuts (12 edge axes, 8 corner axes). A turn rotates
 * everything inside one cut sphere and is possible only when no piece straddles that sphere (`FlowerCopterState.canTurn`). A turn
 * stops at an angle where the turned part lines up with a neighbouring cut again; the engine lists those stops from the state
 * (`FlowerCopterState.stops`), so the angle a token means can differ between shapes (the harness splits it into several moves).
 *
 * Tokens (per axis, 20 axes: `UF`..`DL` edges, `UFR`..`DBL` corners):
 *   edge   `UF`        the half turn (stop at 180 degrees, its own inverse)
 *   corner `UFR180`    the 180 degree stop, when the engine offers one (its own inverse)
 *   `UF+` `UF2+` ..    the 1st, 2nd .. stop turning clockwise (the engine's own dir = -1) by less than 180 degrees, any kind
 *                      (cube-aligning 120 degree turn, 60 degree vertex-midway stop, 70.53 degree edge jumble ...)
 *   `UF-` `UF2-` ..    the same anticlockwise
 * A stop beyond 180 degrees one way is the same rotation as a stop below 180 the other way, so it is not a separate token.
 * Where the engine offers no k-th stop back at the new state (its stops are not always symmetric), the jump is left out (rule 2).
 */
import { ALIGN_TOL } from '../../../../src/flowercopter/config';
import { FACE_COLORS, LOOK, MM } from '../../../../src/flowercopter/config';
import { AXIS_COUNT, AXIS_NAMES, CUT_SPHERES, FACE_NAMES, FACE_NORMAL, axisKind } from '../../../../src/flowercopter/geometry';
import { PIECES, SHAPES } from '../../../../src/flowercopter/pieces';
import { FlowerCopterState, type Stop, type Turn, type TurnDir, invertTurn } from '../../../../src/flowercopter/state';
import { type Vec3, mat3Vec } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

/** Most stops (below 180 degrees, one direction) taken as separate tokens; checked by the scratch test. */
export const MAX_STOP_INDEX = 4;

type Tok = { readonly axis: number; readonly kind: 'half' } | { readonly axis: number; readonly kind: 'stop'; readonly index: number; readonly dir: TurnDir };
const BY_TOKEN = new Map<string, Tok>();
const INVERSE: Record<string, string> = {};
for (let axis = 0; axis < AXIS_COUNT; axis++) {
  const half = axisKind(axis) === 'E' ? AXIS_NAMES[axis] : `${AXIS_NAMES[axis]}180`;
  BY_TOKEN.set(half, { axis, kind: 'half' });
  INVERSE[half] = half;
  for (let index = 1; index <= MAX_STOP_INDEX; index++) {
    const idx = index > 1 ? String(index) : '';
    const cw = `${AXIS_NAMES[axis]}${idx}+`;
    const ccw = `${AXIS_NAMES[axis]}${idx}-`;
    BY_TOKEN.set(cw, { axis, kind: 'stop', index, dir: -1 });
    BY_TOKEN.set(ccw, { axis, kind: 'stop', index, dir: 1 });
    INVERSE[cw] = ccw;
    INVERSE[ccw] = cw;
  }
}
const TOKENS = [...BY_TOKEN.keys()];

/** The engine's stop list per (state, axis, direction), kept while a state is expanded (the harness tries every token on one state). */
const STOP_CACHE = new WeakMap<FlowerCopterState, Map<number, Stop[]>>();
function stopsOf(state: FlowerCopterState, axis: number, dir: TurnDir): Stop[] {
  let byAxis = STOP_CACHE.get(state);
  if (!byAxis) STOP_CACHE.set(state, (byAxis = new Map()));
  const key = axis * 2 + (dir > 0 ? 1 : 0);
  let hit = byAxis.get(key);
  if (!hit) byAxis.set(key, (hit = state.stops(axis, dir)));
  return hit;
}

/** The turn a token means in `state` (the engine's own stop list), or null when the axis is blocked or that stop does not exist there. */
export function turnFor(state: FlowerCopterState, tok: Tok): Turn | null {
  if (!state.canTurn(tok.axis)) return null;
  if (tok.kind === 'half') return stopsOf(state, tok.axis, -1).find((s) => Math.abs(s.angle - Math.PI) < 1e-3)?.turn ?? null;
  const below = stopsOf(state, tok.axis, tok.dir).filter((s) => s.angle < Math.PI - 1e-3);
  return below[tok.index - 1]?.turn ?? null;
}

// -- stickers -----------------------------------------------------------------------------------------------------------
/**
 * Sticker centres in each canonical shape's frame: the centroid of the connected region of the piece's cell on its cube face
 * (a grid over the face, eroded by the sticker inset, kept where the point is inside every cut sphere the shape is inside and
 * outside every one it is outside, exactly the shape definition in pieces.ts). Each stickered face has one region.
 */
const GRID = 400;
const INSET = LOOK.stickerInsetMm * MM;
function regionCentroids(shapeIndex: number, face: number): Vec3[] {
  const shape = SHAPES[shapeIndex];
  const n = FACE_NORMAL[face];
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

interface ShapeSticker {
  readonly face: number; // canonical face index (FACE_NAMES)
  readonly centre: Vec3;
  readonly normal: Vec3;
}
function shapeStickers(shapeIndex: number): ShapeSticker[] {
  const shape = SHAPES[shapeIndex];
  return shape.faces.map((f) => {
    const regions = regionCentroids(shapeIndex, f);
    if (regions.length !== 1) throw new Error(`${shape.name}: ${regions.length} regions on face ${FACE_NAMES[f]}, expected 1`);
    return { face: f, centre: regions[0], normal: FACE_NORMAL[f] };
  });
}
const SHAPE_STICKERS = SHAPES.map((_, i) => shapeStickers(i));

const STICKERS = PIECES.flatMap((p, piece) =>
  SHAPE_STICKERS[p.shape].map((s, k) => ({
    piece,
    key: `${piece}:${k}`,
    colour: p.colors[SHAPES[p.shape].faces.indexOf(s.face)],
    centre: s.centre,
    normal: s.normal,
  })),
);

export const adapter: EngineAdapter<FlowerCopterState> = {
  id: 'lanlan-flower-copter',
  title: 'LanLan Flower Copter',
  app: 'flowercopter',
  colours: FACE_NAMES.map((f) => '#' + FACE_COLORS[f].toString(16).padStart(6, '0')),
  tokens: TOKENS,
  inverse: INVERSE,
  solved: () => FlowerCopterState.solved(),
  apply(state, token) {
    const tok = BY_TOKEN.get(token)!;
    const turn = turnFor(state, tok);
    if (!turn) return null;
    const next = state.clone();
    next.apply(turn);
    // The engine's stops are not symmetric: a turn can land where the inverse token offers no turn back (or another angle).
    // Keep a move only when the inverse token turns it back exactly, so every token has an inverse token (rule 2).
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
    '20 turning axes (12 edge E + 8 corner C spheres); tokens: per axis the 180 degree stop (edge `UF`, corner `UFR180`), and the k-th engine stop below 180 degrees clockwise (+) / anticlockwise (-), k = 1..' + MAX_STOP_INDEX +
      ' (any stop kind: 120 degree cube-aligning, 60 degree vertex-midway, 70.53/109.47 edge jumbles); the stop list is the engine\'s own (FlowerCopterState.stops), so a token is a different angle in a shape-shifted state (the harness splits it into several moves)',
    'a turn is blocked exactly when FlowerCopterState.canTurn is false (some piece straddles the cut sphere); nothing re-implemented',
    'a jump is kept only if the inverse token turns it back exactly (engine stops are not always symmetric)',
    '92 moving pieces: 8 corners (3 stickers), 12 edges (2), 24 tornados (1), 24 petal-R (1), 24 petal-L (1) = 120 visible stickers; sticker centre = centroid of the piece cell on its cube face, carried by the piece matrix, normal = face normal; no tangents (two non-parallel frames, or the one off-axis sticker centre plus its normal, fix every piece pose)',
    'no hidden state: pieces are 92 rigid bodies fixed by their sticker frames; the central core is not a piece',
    'the whole-cube rotation is not a move; there is no fixed core in the engine, pieces are reported as the app stores them',
  ],
};
