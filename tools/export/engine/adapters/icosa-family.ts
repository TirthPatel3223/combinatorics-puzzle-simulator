/**
 * The icosahedra and larger balls of src/icosa (specs.ts, balls.ts, stingrays.ts): 38 puzzles, one adapter each, all on the one
 * engine (model.ts finds the pieces from the cuts, state.ts turns them). Nothing of the engine is re-implemented here: a token is a
 * `Move` of the app's own notation (notation.ts), resolved by `resolveMove` and played by `State.apply`, exactly as a click does.
 *
 * Tokens (names are the app's own, `formatMove`):
 *   `U` / `U'`     one whole step of the axis' own symmetry, clockwise / anticlockwise seen from outside (72 deg at a five-fold
 *                  axis, 120 at a three-fold one, 180 at an edge; 90 and 60 where a family says so). A half turn is one token.
 *                  The engine allows it whenever the layer's cut is clear (`canTurn`).
 *   `2U` / `2U'`   the same for the second layer (Evgeniy: the deep layer, which takes the tips along; the two-layer balls: the band).
 *   `gU` / `gU'`   the flower on that face alone, one sector (Wandering Tuttminx).
 *   `U+` / `U-`    only where the puzzle jumbles (`spec.jumbles`): to the NEXT STOP clockwise / anticlockwise, the first angle at
 *                  which the engine says a neighbour's cut comes clear of the turned pieces (`State.stops(...)[0]`). This is the
 *                  panel's "Next stop" click. Further stops are reached by playing it again. Its angle depends on the state, so
 *                  the harness splits such a token into several moves.
 *
 * Frames: a sticker is one colour field of one piece, as the engine keeps it (`Shape.middles`, one point per shown face, the mean of
 * the piece's surface points there), carried by the piece's current orientation matrix (`State.matrix`, an interned matrix: the same
 * orientation always gives the same numbers). On a flat-faced solid the normal is the face's. On a ball the sticker's point is
 * brought out to the ball and the normal is radial.
 *
 * Tangents, only in jumbling puzzles (elsewhere a piece always sits in a slot of its own form, so a turn in place is a symmetry of
 * its outline and shows nothing):
 *   - a piece with one sticker in the middle of its face (its point is put exactly on the axis) gets the direction to one of the cuts
 *     that bound it, folded by the order of the outline's own symmetry about that axis (angle times m, as in mixup-catalog.ts), so a
 *     turn in place that a person cannot see gives the same frame and any other gives another;
 *   - on a ball every other piece with a single sticker gets the direction of its colour field's middle, because the radial normal
 *     alone does not say how the piece is turned about its own point.
 *   Pieces with two or more stickers are fixed by their stickers' points.
 *
 * Hidden state, exposed as pseudo-stickers in a colour of their own (`hidden`): the sixty small pieces under the caps of Oskar's
 * Icosaix, which never show but lie across cuts and block turns. Visible but not part of any piece: the flowers of the Wandering
 * Tuttminx (a sticker on each petal and one on the knob), which the engine keeps as sectors turned.
 *
 * Left out because nothing of them shows and nothing depends on them: the middles that a void puzzle does not have, the bare square
 * middles of the Void Truncated Icosidodecahedron, everything but the corners of the Lovebird, and the plain balls on the corners of
 * the Petal and Helicopter icosahedra (outside every cut: they never move).
 */
import { rotationByAngle } from '../../../../src/curvy/orient';
import { E, F, V } from '../../../../src/icosa/frame';
import { ICOSA_PUZZLES } from '../../../../src/icosa/ids';
import { type Model, type Shape, modelOf } from '../../../../src/icosa/model';
import { type Move, formatMove, resolveMove } from '../../../../src/icosa/notation';
import type { Surface } from '../../../../src/icosa/solid';
import type { PuzzleSpec } from '../../../../src/icosa/spec';
import { specOf } from '../../../../src/icosa/specs';
import { State, stepsIn } from '../../../../src/icosa/state';
import { type Mat3, type Vec3, add, cross, dot, length, mat3Mul, mat3Transpose, mat3Vec, normalize, scale, sub } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

const TAU = 2 * Math.PI;
/** Every rotation axis of the icosahedron, both ends of each. */
const AXES: readonly Vec3[] = [...V, ...F, ...E].map((x) => x.a);
/** A single sticker whose point is this near the axis of its face (in units, or radians on a ball) is in the middle of it. */
const ON_AXIS = 0.02;
/** Half the width of the plastic between the two stickers of one colour on a middle of the Icosahedron Chaotic, and a little more. */
const HALVES = 0.07;

/** One sticker of a shape, in the shape's own frame. */
export interface ShapeSticker {
  readonly face: number;
  readonly centre: Vec3;
  readonly normal: Vec3;
  /** A direction in the sticker's plane, when the pose is not fixed without it. */
  readonly ref?: Vec3;
  /** The order of the outline's symmetry about the normal: the tangent is the angle times this. */
  readonly fold: number;
  /** How far the engine's own point was from the axis it was put on; -1 if it was left where it was. */
  readonly snapped: number;
}

interface Home extends Omit<ShapeSticker, 'face' | 'snapped'> {
  readonly piece: number;
  readonly key: string;
  readonly colour: number;
  readonly part: string;
}

interface Flower {
  readonly axis: number;
  readonly sides: number;
  /** Its stickers' frames, per sector turned. */
  readonly frames: readonly (readonly StickerFrame[])[];
}

export interface Context {
  readonly spec: PuzzleSpec;
  readonly model: Model;
  readonly tokens: readonly string[];
  readonly inverse: Readonly<Record<string, string>>;
  readonly moves: ReadonlyMap<string, Move>;
  readonly shapeStickers: readonly (readonly ShapeSticker[])[];
  /** Per shape, the first shape of the same form. */
  readonly alike: readonly number[];
  readonly homes: readonly Home[];
  readonly flowers: readonly Flower[];
  readonly hidden: number;
  readonly notes: readonly string[];
}

const sameSurface = (a: Surface, b: Surface): boolean => {
  if (a === b) return true;
  if (a.kind !== b.kind) return false;
  const [x, y] = [a as unknown as Record<string, number>, b as unknown as Record<string, number>];
  return Object.keys(x).every((k) => k === 'kind' || Math.abs(x[k] - y[k]) < 1e-12);
};

/** The cuts that bound a shape and do not run round `axis` itself, each with the side the shape is on. */
function boundsAbout(model: Model, shape: Shape, axis: Vec3) {
  return shape.bounds
    .map((i) => ({ a: model.walls[i].a, surface: model.walls[i].surface, isIn: shape.inside.includes(i) }))
    .filter((q) => 1 - Math.abs(dot(q.a, axis)) > 1e-9);
}

/**
 * How often the outline of a shape repeats round `axis`: the largest k for which a turn by 1/k takes the cuts that bound it into
 * themselves (and, on a flat face, the face into itself). Infinity for a round piece, 1 for one without symmetry.
 */
export function symmetryOrder(model: Model, shape: Shape, axis: Vec3): number {
  const walls = boundsAbout(model, shape, axis);
  const { solid } = model.spec;
  const corners = solid.ball ? [] : solid.faces[shape.faces[0]].corners;
  if (!walls.length && !corners.length) return Infinity;
  for (let k = 14; k >= 2; k--) {
    const r = rotationByAngle(axis, TAU / k);
    const keeps =
      walls.every((q) => walls.some((p) => p.isIn === q.isIn && sameSurface(p.surface, q.surface) && dot(mat3Vec(r, q.a), p.a) > 1 - 1e-7)) &&
      corners.every((c) => corners.some((d) => length(sub(mat3Vec(r, c), d)) < 1e-6));
    if (keeps) return k;
  }
  return 1;
}

/** A unit vector square to `axis` towards b; null if b lies along it. */
function across(axis: Vec3, b: Vec3): Vec3 | null {
  const v = sub(b, scale(axis, dot(axis, b)));
  return length(v) < 0.05 ? null : normalize(v);
}

/** The direction to one of the cuts that bound a shape: of the cuts of the first kind, the first. */
function wallReference(model: Model, shape: Shape, axis: Vec3): Vec3 | null {
  const key = (q: { surface: Surface; a: Vec3; isIn: boolean }) =>
    `${q.surface.kind},${Object.entries(q.surface).filter(([k]) => k !== 'kind').map(([, v]) => (v as number).toFixed(9)).join()},${dot(q.a, axis).toFixed(6)},${q.isIn}`;
  const walls = boundsAbout(model, shape, axis).filter((q) => across(axis, q.a)).sort((p, q) => (key(p) < key(q) ? -1 : key(p) > key(q) ? 1 : 0));
  return walls.length ? across(axis, walls[0].a) : null;
}

/** The stickers of a shape. `tangents`: whether this puzzle needs any. */
export function stickersOfShape(model: Model, shape: Shape, tangents: boolean): ShapeSticker[] {
  const { solid, frames } = model.spec;
  const ball = !!solid.ball;
  const plain = shape.middles.map((m, k): ShapeSticker => {
    const n = solid.faces[shape.faces[k]].n;
    return ball ? { face: k, centre: scale(normalize(m), solid.radius), normal: normalize(m), fold: 0, snapped: -1 } : { face: k, centre: m, normal: n, fold: 0, snapped: -1 };
  });
  if (shape.faces.length > 1) {
    // The Icosahedron Chaotic's middles carry two stickers to a colour, parted along the line from the piece's middle to the field's.
    const layers = model.spec.families.flatMap((f, family) => f.cuts.map((_, layer) => [family, layer]));
    const within = layers.map(([family, layer]) => shape.inside.filter((i) => model.walls[i].family === family && model.walls[i].layer === layer).length);
    return plain.flatMap((s, k) => {
      if (!ball || frames?.on(within, shape.faces[k]) !== 'halves') return [s];
      const side = normalize(cross(normalize(shape.center), solid.faces[shape.faces[k]].n));
      return [1, -1].map((sign): ShapeSticker => {
        const at = normalize(add(s.normal, scale(side, sign * HALVES)));
        return { ...s, centre: scale(at, solid.radius), normal: at };
      });
    });
  }
  const [s] = plain;
  const fieldNormal = solid.faces[shape.faces[0]].n;
  // In the middle of its face or field?
  const axis = ball ? AXES.reduce((a, b) => (dot(b, s.normal) > dot(a, s.normal) ? b : a)) : fieldNormal;
  const off = ball ? Math.acos(Math.min(1, dot(axis, s.normal))) : length(sub(s.centre, scale(axis, dot(s.centre, axis))));
  if (off < ON_AXIS) {
    const centre = ball ? scale(axis, solid.radius) : scale(axis, dot(s.centre, axis));
    const fold = symmetryOrder(model, shape, axis);
    const ref = tangents && shape.inside.length && Number.isFinite(fold) ? wallReference(model, shape, axis) : null;
    return [{ face: 0, centre, normal: axis, fold: ref ? fold : 0, snapped: off, ...(ref ? { ref } : {}) }];
  }
  if (!ball || !tangents || !shape.inside.length) return [s];
  // On a ball the point alone does not say how the piece is turned about it.
  const ref = across(s.normal, fieldNormal) ?? wallReference(model, shape, s.normal);
  return ref ? [{ ...s, ref, fold: 1 }] : [s];
}

/** A right-handed frame on two directions that are not parallel, as the columns of a matrix. */
function frameOn(a: Vec3, b: Vec3): Mat3 {
  const u = normalize(sub(b, scale(a, dot(a, b))));
  const w = cross(a, u);
  return [a[0], u[0], w[0], a[1], u[1], w[1], a[2], u[2], w[2]];
}

/**
 * The rotation that lays shape `from` onto shape `to`, if they are the same form: it takes the cuts that bound the one into those
 * that bound the other, side for side, and the faces it shows into the other's. The engine keeps two such shapes apart whenever no
 * rotation of the icosahedron does this (a sixth of a turn about a hexagon, a quarter about an edge, a ring that is not in line),
 * and samples each on its own, so their middles differ in the fourth decimal although the pieces are alike.
 */
export function congruence(model: Model, from: Shape, to: Shape): Mat3 | null {
  const { solid } = model.spec;
  if (from.faces.length !== to.faces.length || from.bounds.length !== to.bounds.length) return null;
  if (from.bare !== to.bare || from.buried !== to.buried || !!from.knob !== !!to.knob || !!from.cap !== !!to.cap) return null;
  const walls = (s: Shape) => s.bounds.map((i) => ({ a: model.walls[i].a, surface: model.walls[i].surface, isIn: s.inside.includes(i) }));
  const [A, B] = [walls(from), walls(to)];
  const like = (p: (typeof A)[number], q: (typeof A)[number]) => p.isIn === q.isIn && sameSurface(p.surface, q.surface);
  const a1 = A[0];
  const a2 = A.find((q) => Math.abs(dot(q.a, a1?.a ?? [0, 0, 1])) < 1 - 1e-6);
  if (!a1 || !a2) return null;
  const back = mat3Transpose(frameOn(a1.a, a2.a));
  const needFaces = from.faces.length > 1 || !solid.ball;
  for (const b1 of B) {
    if (!like(a1, b1)) continue;
    for (const b2 of B) {
      if (!like(a2, b2) || Math.abs(dot(b1.a, b2.a) - dot(a1.a, a2.a)) > 1e-9) continue;
      const r = mat3Mul(frameOn(b1.a, b2.a), back);
      if (!A.every((q) => B.some((p) => like(p, q) && dot(mat3Vec(r, q.a), p.a) > 1 - 1e-7))) continue;
      if (needFaces && !from.faces.every((f) => to.faces.some((g) => Math.abs(solid.faces[f].d - solid.faces[g].d) < 1e-9 && dot(mat3Vec(r, solid.faces[f].n), solid.faces[g].n) > 1 - 1e-7))) continue;
      if (dot(mat3Vec(r, normalize(from.center)), normalize(to.center)) < Math.cos(0.03)) continue;
      return r;
    }
  }
  return null;
}

/** A function of the normal alone: two unit vectors that span the sticker's plane. */
function planeOf(n: Vec3): [Vec3, Vec3] {
  const u = normalize(cross(Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], n));
  return [u, cross(n, u)];
}

/** The tangent of a sticker whose outline repeats m times round its normal: the direction t at m times its angle. */
function foldTangent(n: Vec3, t: Vec3, m: number): Vec3 {
  if (m === 1) return t;
  const [u, w] = planeOf(n);
  const phi = m * Math.atan2(dot(t, w), dot(t, u));
  return add(scale(u, Math.cos(phi)), scale(w, Math.sin(phi)));
}

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

function build(id: string): Context {
  const spec = specOf(id);
  const model = modelOf(spec);
  const { solid } = spec;
  const tangents = spec.jumbles || !!process.env.ICOSA_TANGENTS;

  // ---- tokens: the clicks of the panel, in the app's own notation
  const moves = new Map<string, Move>();
  const inverse: Record<string, string> = {};
  const pair = (a: Move, b: Move) => {
    const [x, y] = [formatMove(model, a), formatMove(model, b)];
    if (moves.has(x) || (y !== x && moves.has(y))) throw new Error(`${id}: two turns are called ${moves.has(x) ? x : y}`);
    moves.set(x, a);
    moves.set(y, b);
    inverse[x] = y;
    inverse[y] = x;
  };
  model.axes.forEach((_, axis) => {
    for (let layer = 0; layer < model.layersOf(axis); layer++) {
      const step = (dir: 1 | -1): Move => ({ axis, layer, steps: 1, stop: 0, dir });
      // A half turn is the same both ways round, and has one name.
      pair(step(-1), stepsIn(model, axis, layer) > 2 ? step(1) : step(-1));
      if (spec.jumbles && !model.isFlower(axis, layer)) pair({ axis, layer, steps: 0, stop: 1, dir: -1 }, { axis, layer, steps: 0, stop: 1, dir: 1 });
    }
  });

  // ---- stickers
  const hidden = spec.colors.length;
  const alike = model.shapes.map((_, i) => i);
  const shapeStickers: ShapeSticker[][] = [];
  model.shapes.forEach((shape, i) => {
    if (shape.absent) return void shapeStickers.push([]);
    for (let j = 0; j < i; j++) {
      if (alike[j] !== j || model.shapes[j].absent) continue;
      const r = congruence(model, model.shapes[j], shape);
      if (!r) continue;
      // The same form as an earlier shape: its stickers are that one's, laid over.
      alike[i] = j;
      const faceAt = (k: number) => (shape.faces.length === 1 ? 0 : shape.faces.findIndex((g) => dot(mat3Vec(r, solid.faces[model.shapes[j].faces[k]].n), solid.faces[g].n) > 1 - 1e-7));
      return void shapeStickers.push(shapeStickers[j].map((s) => ({ ...s, face: faceAt(s.face), centre: mat3Vec(r, s.centre), normal: mat3Vec(r, s.normal), ...(s.ref ? { ref: mat3Vec(r, s.ref) } : {}) })));
    }
    shapeStickers.push(stickersOfShape(model, shape, tangents));
  });
  const homes: Home[] = [];
  const left: string[] = [];
  model.shapes.forEach((shape, index) => {
    if (!shape.bare || shape.buried) return;
    // Bare and not under a cap: not there at all, or plain plastic that never leaves its place.
    const turnsInPlace = shape.middleOf >= 0 && shape.inside.length === 1 && !spec.jumbles;
    if (!shape.absent && shape.inside.length && !turnsInPlace) throw new Error(`${id}: shape ${index} (${shape.name}) shows no sticker but moves`);
    if (shape.absent && spec.jumbles) throw new Error(`${id}: shape ${index} (${shape.name}) is missing in a puzzle that jumbles`);
    left.push(`${shape.count} x ${shape.name}${shape.absent ? ' (not there)' : shape.knob ? ' (plain ball on a corner, outside every cut)' : ' (bare, turns in place)'}`);
  });
  model.pieces.forEach((p, piece) => {
    const shape = model.shapes[p.shape];
    if (shape.absent || (shape.bare && !shape.buried)) return;
    const family = shape.middleOf < 0 ? '' : `, middle of a ${spec.families[model.axes[shape.middleOf].family].label}`;
    const part = `${shape.name} (shape ${p.shape}${family}${shape.cap ? ', with a cap' : ''}${shape.buried ? ', under a cap' : ''})`;
    shapeStickers[p.shape].forEach((s, k) => {
      homes.push({ piece, key: `${piece}:${k}`, colour: shape.buried ? hidden : p.colors[s.face], centre: s.centre, normal: s.normal, fold: s.fold, part, ...(s.ref ? { ref: s.ref } : {}) });
    });
  });

  // ---- the flowers of the Wandering Tuttminx: a sticker on each petal, in the colour of the face it points at, and one on the knob
  const flowers: Flower[] = [];
  if (model.flowers && spec.flowers) {
    const { sides, near } = model.flowers;
    model.axes.forEach((x, axis) => {
      const own = solid.faces.findIndex((f) => dot(f.n, x.a) > 1 - 1e-6);
      const size = spec.flowers!.sizes[x.family];
      const up = solid.faces[own].d;
      const piece = model.pieces.length + axis;
      const petals = near[axis].map((other, j) => {
        const to = model.axes[other].a;
        const dir = normalize(sub(to, scale(x.a, dot(x.a, to))));
        return { key: `${piece}:${j}`, colour: solid.faces.findIndex((f) => dot(f.n, to) > 1 - 1e-6), at: add(scale(x.a, up + 0.047), scale(dir, size.tip - size.label / 2)) };
      });
      const knob: StickerFrame = { key: `${piece}:${petals.length}`, colour: own, centre: scale(x.a, up + size.height + 0.003), normal: x.a, part: 'flower knob' };
      const frames = Array.from({ length: sides[axis] }, (_, k) => {
        const r = rotationByAngle(x.a, (TAU * k) / sides[axis]);
        return [...petals.map((p): StickerFrame => ({ key: p.key, colour: p.colour, centre: mat3Vec(r, p.at), normal: x.a, part: 'flower petal' })), knob];
      });
      flowers.push({ axis, sides: sides[axis], frames });
    });
  }

  const count = (f: (name: string) => boolean) => [...moves.keys()].filter(f).length;
  const notes = [
    `${spec.kind}; ${spec.families.map((f) => `${f.axes.length} ${f.plural} (${f.cuts.length > 1 ? `${f.cuts.length} layers, the inner one ${f.inner === 'deep' ? 'takes the outer one along' : 'turns alone'}, ` : ''}one step = ${Math.round(3600 / Math.max(2, f.order)) / 10} deg)`).join(', ')}`,
    `tokens: ${moves.size}, the app's own names (notation.ts formatMove); ${count((n) => !/[+-]$/.test(n))} whole steps (legal whenever State.canTurn)` +
      (spec.jumbles ? `, ${count((n) => /[+-]$/.test(n))} next-stop turns (+ clockwise, - anticlockwise: State.stops(axis, dir, layer)[0], the angle depends on the state)` : ''),
    spec.jumbles
      ? 'a next-stop turn is undone by the opposite next-stop turn only if the place it started from is itself a stop (some neighbour free); after a whole step in a jumbled shape it need not be'
      : 'never blocked in the engine (State.stops lists whole steps only)',
    `sorts of piece (Model.shapes): ${model.shapes.map((s, i) => `${i}: ${s.count} x ${s.name}${s.absent ? ' absent' : s.buried ? ' buried' : s.knob ? ' knob' : s.bare ? ' bare' : ''}`).join('; ')}`,
    solid.ball ? 'a ball: sticker point on the ball, normal radial' : 'sticker point = the engine\'s middle of the piece on that face (Shape.middles), normal = the face\'s',
    ...(homes.some((h) => h.ref) ? [`tangents: ${homes.filter((h) => h.ref).length} stickers (single-sticker pieces in the middle of a face, folded by the outline's symmetry${solid.ball ? ', and every other single-sticker piece of the ball' : ''})`] : ['no tangents']),
    ...(homes.some((h) => h.colour === hidden) ? [`hidden state: ${homes.filter((h) => h.colour === hidden).length} pseudo-stickers (colour "hidden") on the pieces under the caps, which block turns without showing`] : []),
    ...(flowers.length ? [`flowers: ${flowers.reduce((n, f) => n + f.frames[0].length, 0)} stickers (petals and knobs), turned by State.flowerAngle; a face turn carries its own flower and rolls its neighbours' the other way`] : []),
    ...(left.length ? [`not exported: ${left.join('; ')}`] : []),
    'no fixed core in the engine: pieces are reported as the app stores them',
  ];
  return { spec, model, tokens: [...moves.keys()], inverse, moves, shapeStickers, alike, homes, flowers, hidden, notes };
}

const contexts = new Map<string, Context>();
/** Everything worked out for a puzzle, on first use. */
export function contextOf(id: string): Context {
  let c = contexts.get(id);
  if (!c) contexts.set(id, (c = build(id)));
  return c;
}

function icosaAdapter(id: string, title: string): EngineAdapter<State> {
  const ctx = () => contextOf(id);
  return {
    id,
    title,
    app: 'icosa',
    get colours() {
      const { colors, overhang } = specOf(id);
      return overhang ? [...colors.map(hex), 'hidden'] : colors.map(hex);
    },
    get tokens() {
      return ctx().tokens;
    },
    get inverse() {
      return ctx().inverse;
    },
    get notes() {
      return ctx().notes;
    },
    solved: () => State.solved(ctx().model),
    apply(state, token) {
      const turn = resolveMove(state, ctx().moves.get(token)!);
      if (!turn) return null;
      const next = state.clone();
      next.apply(turn, false);
      return next;
    },
    stickers(state): StickerFrame[] {
      const { homes, flowers } = ctx();
      const out: StickerFrame[] = homes.map((h) => {
        const m = state.matrix(h.piece);
        const normal = mat3Vec(m, h.normal);
        const frame = { key: h.key, colour: h.colour, centre: mat3Vec(m, h.centre), normal, part: h.part };
        return h.ref ? { ...frame, tangent: foldTangent(normal, mat3Vec(m, h.ref), h.fold) } : frame;
      });
      for (const f of flowers) {
        const k = Math.round((state.flowerAngle(f.axis) * f.sides) / TAU);
        out.push(...f.frames[((k % f.sides) + f.sides) % f.sides]);
      }
      return out;
    },
  };
}

export const adapters: EngineAdapter<State>[] = ICOSA_PUZZLES.map((p) => icosaAdapter(p.id, p.title));
