/**
 * DaYan ShuangFeiYan Cube (src/shuangfeiyan): a 16-axis jumbling cube (4 hexagonal corner axes, 12 pentagonal axes) built from spherical
 * cuts. A turn rotates everything inside one cut sphere and is possible only when no piece straddles that sphere
 * (`ShuangFeiYanState.canTurn`). A turn may only stop at an angle where the turned part lines up with a neighbouring cut again; the engine
 * lists those stops from the state (`ShuangFeiYanState.stops`).
 *
 * Tokens (rotation about the axis, `+` = anticlockwise seen from outside = the engine's dir 1, `-` = clockwise = dir -1):
 *   hexagonal axes `Ufr+`, `Ufr-`      one 60 degree step (120, 180 ... are sequences of it; an H axis is never blocked, so every
 *                                      intermediate stop exists)
 *   pentagonal axes `Uf1+` .. `Uf4-`   the four stop angles below 180 degrees seen in any state: 1 = 67.115, 2 = 79.328, 3 = 134.229,
 *                                      4 = 146.443 degrees (a stop above 180 degrees is the same rotation as a stop below 180 the other way)
 * A token means the same rotation in every state it is legal in; whether it is legal is decided by the engine's own `canTurn` / `stops`.
 */
import { FACE_COLORS, LOOK, MM } from '../../../../src/shuangfeiyan/config';
import { AXES, AXIS_COUNT, AXIS_NAMES, CUT_SPHERES, FACE_NAMES, FACE_NORMAL, TD_ROTATIONS } from '../../../../src/shuangfeiyan/geometry';
import { PIECES, SHAPES, faceOfNormal } from '../../../../src/shuangfeiyan/pieces';
import { ShuangFeiYanState, type Stop, type Turn, type TurnDir, invertTurn } from '../../../../src/shuangfeiyan/state';
import { type Mat3, type Vec3, mat3Vec } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

const DEG = Math.PI / 180;
/** Stop angles (radians, unsigned, below 180 degrees) of the pentagonal axes; the scratch test checks no other one ever appears. */
export const P_ANGLES = [67.1146, 79.3281, 134.2292, 146.4427].map((d) => d * DEG);
const H_ANGLE = 60 * DEG;
const ANGLE_TOL = 2e-5;

interface Tok {
  readonly axis: number;
  readonly angle: number;
  readonly dir: TurnDir;
}
const BY_TOKEN = new Map<string, Tok>();
const INVERSE: Record<string, string> = {};
for (let axis = 0; axis < AXIS_COUNT; axis++) {
  const angles = axis < 4 ? [H_ANGLE] : P_ANGLES;
  angles.forEach((angle, i) => {
    const base = AXIS_NAMES[axis] + (axis < 4 ? '' : String(i + 1));
    BY_TOKEN.set(`${base}+`, { axis, angle, dir: 1 });
    BY_TOKEN.set(`${base}-`, { axis, angle, dir: -1 });
    INVERSE[`${base}+`] = `${base}-`;
    INVERSE[`${base}-`] = `${base}+`;
  });
}
const TOKENS = [...BY_TOKEN.keys()];

/** The engine's stop list per (state, axis, direction), kept while a state is expanded (the harness tries every token on one state). */
const STOP_CACHE = new WeakMap<ShuangFeiYanState, Map<number, Stop[]>>();
function stopsOf(state: ShuangFeiYanState, axis: number, dir: TurnDir): Stop[] {
  let byAxis = STOP_CACHE.get(state);
  if (!byAxis) STOP_CACHE.set(state, (byAxis = new Map()));
  const key = axis * 2 + (dir > 0 ? 1 : 0);
  let hit = byAxis.get(key);
  if (!hit) byAxis.set(key, (hit = state.stops(axis, dir)));
  return hit;
}

/** The turn a token means in `state` (the engine's own stop list), or null when the axis is blocked or that stop does not exist there. */
export function turnFor(state: ShuangFeiYanState, tok: Tok): Turn | null {
  if (!state.canTurn(tok.axis)) return null;
  const hit = stopsOf(state, tok.axis, tok.dir).find((s) => Math.abs(s.angle - tok.angle) < ANGLE_TOL);
  return hit?.turn ?? null;
}

// -- stickers -----------------------------------------------------------------------------------------------------------
/**
 * Sticker centres in each canonical shape's frame: the centroid of the piece's cell on its cube face (a grid over the face, eroded by the
 * sticker inset, kept where the point is inside every cut sphere the shape is inside and outside every one it is outside, exactly the
 * shape definition in pieces.ts).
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
    out.push(count >= 20 ? [sum[0] / count, sum[1] / count, sum[2] / count] : [NaN, NaN, NaN]);
  }
  return out.filter((c) => !Number.isNaN(c[0]));
}

interface ShapeSticker {
  readonly face: number; // canonical face index (FACE_NAMES), -1 for a hidden pseudo-sticker
  readonly centre: Vec3;
  readonly normal: Vec3;
}

const SEED: readonly Vec3[] = PIECES.reduce<Vec3[]>((acc, p) => {
  if (acc[p.shape] === undefined) acc[p.shape] = mat3Vec(transpose(p.orientation), p.center);
  return acc;
}, []);
function transpose(m: Mat3): Mat3 {
  return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]] as unknown as Mat3;
}

/** The nontrivial rotation of the group fixing the shape's seed point (a threefold axis), or null for a shape with no symmetry. */
function stabiliser(shapeIndex: number): Mat3 | null {
  const s = SEED[shapeIndex];
  for (const g of TD_ROTATIONS) {
    const w = mat3Vec(g, s);
    const same = Math.hypot(w[0] - s[0], w[1] - s[1], w[2] - s[2]) < 1e-9;
    const id = g[0] === 1 && g[4] === 1 && g[8] === 1;
    if (same && !id) return g;
  }
  return null;
}
const dotv = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function shapeStickers(shapeIndex: number): ShapeSticker[] {
  const shape = SHAPES[shapeIndex];
  const q = stabiliser(shapeIndex);
  const out: ShapeSticker[] = [];
  const centreOf = (f: number): Vec3 => {
    const regions = regionCentroids(shapeIndex, f);
    if (regions.length !== 1) throw new Error(`${shape.name}: ${regions.length} regions on face ${FACE_NAMES[f]}, expected 1`);
    return regions[0];
  };
  if (q && shape.faces.length === 3) {
    // threefold shape: one centroid, the others by the symmetry so that all three are exactly equivalent
    const f0 = shape.faces[0];
    let c = centreOf(f0);
    let n = FACE_NORMAL[f0];
    for (let k = 0; k < 3; k++) {
      out.push({ face: faceOfNormal(n), centre: c, normal: n });
      c = mat3Vec(q, c);
      n = mat3Vec(q, n);
    }
    if (!shape.faces.every((f) => out.some((o) => o.face === f))) throw new Error(`${shape.name}: symmetry does not permute the faces`);
  } else if (q) {
    // twofold diamond: its single sticker sits on the face centre, so turning the piece about its own normal is invisible. Two
    // hidden pseudo-stickers inside the piece, swapped by its own half turn, carry that orientation (rule 4).
    const f = shape.faces[0];
    const n = FACE_NORMAL[f];
    const c: Vec3 = [n[0], n[1], n[2]]; // the face centre (exact: the cell is symmetric about it)
    out.push({ face: f, centre: c, normal: n });
    const d = AXES[shape.inside[0]];
    const e = AXES[shape.inside[1]];
    let l: Vec3 = [d[0] - e[0], d[1] - e[1], d[2] - e[2]];
    const proj = dotv(l, n);
    l = [l[0] - proj * n[0], l[1] - proj * n[1], l[2] - proj * n[2]];
    const len = Math.hypot(...l);
    l = [l[0] / len, l[1] / len, l[2] / len];
    for (const sgn of [1, -1]) {
      out.push({ face: -1, centre: [0.5 * n[0] + sgn * 0.15 * l[0], 0.5 * n[1] + sgn * 0.15 * l[1], 0.5 * n[2] + sgn * 0.15 * l[2]], normal: n });
    }
  } else {
    for (const f of shape.faces) out.push({ face: f, centre: centreOf(f), normal: FACE_NORMAL[f] });
  }
  return out;
}
const SHAPE_STICKERS = SHAPES.map((_, i) => shapeStickers(i));

const HIDDEN = FACE_NAMES.length; // colour index of the hidden pseudo-stickers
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

export const adapter: EngineAdapter<ShuangFeiYanState> = {
  id: 'dayan-shuangfeiyan',
  title: 'DaYan ShuangFeiYan Cube',
  app: 'shuangfeiyan',
  colours: COLOURS,
  tokens: TOKENS,
  inverse: INVERSE,
  solved: () => ShuangFeiYanState.solved(),
  apply(state, token) {
    const tok = BY_TOKEN.get(token)!;
    const turn = turnFor(state, tok);
    if (!turn) return null;
    const next = state.clone();
    next.apply(turn);
    // The engine's stops are not symmetric: a state that is not itself lined up with a neighbouring cut can jump to a lined-up one that
    // then offers no stop back. Keep a turn only when the inverse token turns it back exactly, so every move has an inverse move (rule 2).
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
    '16 axes: 4 hexagonal corner axes (60 degree steps only; larger turns are sequences) and 12 pentagonal axes; tokens `Uf1+`..`Uf4-` are the four stop angles below 180 degrees (67.115, 79.328, 134.229, 146.443) in either direction; the engine lists the stops from the state (ShuangFeiYanState.stops) and a token is legal exactly when that list holds its angle',
    'a turn is blocked exactly when ShuangFeiYanState.canTurn is false (some piece straddles the cut sphere); nothing re-implemented',
    'a stop is kept only if the inverse token undoes it exactly (the engine can offer a stop with no stop back)',
    '86 moving pieces, 126 visible stickers; sticker centre = centroid of the piece cell on its cube face (threefold hex-centre / ppp-corner pieces: one centroid carried round by their own symmetry), carried by the piece matrix, normal = face normal; no tangents',
    'hidden state (rule 4): the 6 pp-diamond centres have one sticker on the face centre, so turning the piece about its own normal is invisible but changes which cuts it lines up with; each exports 2 pseudo-stickers (colour #16181c) inside the piece, swapped by its own half-turn symmetry',
    'no fixed core: the app stores the centre pieces as moving pieces, so whole-cube orientation is part of the state as the app stores it',
  ],
};
