/**
 * The AJ Bauhinia Dodecahedron II (src/bauhinia2) and the MF8 & Vergo Pentagram (src/pentagram): two engines of one
 * making. Twenty corners turn what lies inside their caps; a corner is stuck while a piece lies across its cut. Besides the
 * thirds of a turn there are stops wherever a neighbour's cut lines up (44.48 and 75.52 degrees from solved), which jumble.
 *
 * Tokens, per corner, as the app writes them (notation.ts):
 *   `A` / `A'`   a third of a turn clockwise / anticlockwise (`thirdTurn`).
 *   `A+` / `A-`  to the next stop clockwise / anticlockwise (`stops(...)[0]`); the angle depends on the state. Where the
 *                next stop is the third itself the token is not legal, since `A` names it.
 *
 * Stickers: one per coloured face of a piece. Its middle is the piece's own mark (`center`, a direction that only the
 * piece's own symmetries keep) carried by the piece's rotation, moved a little towards the sticker's side; its normal is
 * the face's normal carried along. Where the mark and the normal are in line (the five-fold middle of a face) the two
 * cannot tell a turn in place, so that piece also carries a tangent, folded by the piece's own symmetry.
 */
import * as bConfig from '../../../../src/bauhinia2/config';
import * as bGeometry from '../../../../src/bauhinia2/geometry';
import * as bPieces from '../../../../src/bauhinia2/pieces';
import * as bState from '../../../../src/bauhinia2/state';
import * as pConfig from '../../../../src/pentagram/config';
import * as pGeometry from '../../../../src/pentagram/geometry';
import * as pPieces from '../../../../src/pentagram/pieces';
import * as pState from '../../../../src/pentagram/state';
import { type Mat3, type Vec3, add, cross, dot, length, mat3Vec, normalize, scale, sub } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

interface Turn {
  readonly axis: number;
  readonly angle: number;
  readonly rotId: number;
}
interface State {
  clone(): State;
  matrix(piece: number): Mat3;
  center(piece: number): Vec3;
  canTurn(axis: number): boolean;
  stops(axis: number, dir: 1 | -1): ReadonlyArray<{ readonly turn: Turn; readonly angle: number }>;
  apply(turn: Turn, check?: boolean): boolean;
}
/** A sticker in its shape's own frame. */
interface Home {
  readonly face: number;
  /** A direction across the sticker and the order of the piece's symmetry about it, where mark and normal are in line. */
  readonly ref?: Vec3;
  readonly fold: number;
}
interface Kit {
  readonly axes: readonly string[];
  readonly faceNames: readonly string[];
  readonly faceNormal: readonly Vec3[];
  readonly colours: readonly string[];
  /** The pieces with stickers: the first of the engine's pieces. */
  readonly pieces: ReadonlyArray<{ readonly shape: number; readonly colors: readonly number[] }>;
  readonly shapes: ReadonlyArray<{ readonly name: string; readonly homes: readonly Home[] }>;
  solved(): State;
  third(axis: number, dir: 1 | -1): Turn;
}

const THIRD = (2 * Math.PI) / 3;
const planeOf = (n: Vec3): [Vec3, Vec3] => {
  const u = normalize(cross(Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], n));
  return [u, cross(n, u)];
};

function homesOf(seed: Vec3, faces: readonly number[], inside: readonly number[], geometry: { FACE_NORMAL: readonly Vec3[]; AXES: readonly Vec3[]; DODECA_ROTATIONS: readonly Mat3[] }): Home[] {
  return faces.map((face): Home => {
    const n = geometry.FACE_NORMAL[face];
    if (faces.length > 1 || length(cross(seed, n)) > 1e-6) return { face, fold: 0 };
    const fold = geometry.DODECA_ROTATIONS.filter((g) => length(sub(mat3Vec(g, seed), seed)) < 1e-6).length;
    const a = geometry.AXES[inside[0]];
    return { face, ref: normalize(sub(a, scale(n, dot(a, n)))), fold };
  });
}

function adapterOf(head: { id: string; title: string; app: string }, make: () => Kit): EngineAdapter<State> {
  let kit: Kit | null = null;
  const get = () => (kit ??= make());
  let moves: Map<string, (s: State) => Turn | null> | null = null;
  let inverse: Record<string, string> = {};
  const build = () => {
    if (moves) return moves;
    const k = get();
    moves = new Map();
    inverse = {};
    const partial = (axis: number, dir: 1 | -1) => (s: State): Turn | null => {
      const stop = s.stops(axis, dir)[0];
      return stop && Math.abs(stop.angle - THIRD) > 1e-5 ? stop.turn : null;
    };
    k.axes.forEach((name, axis) => {
      // notation.ts: the plain name and + are clockwise seen from outside, which is the engine's direction -1
      moves!.set(name, (s) => (s.canTurn(axis) ? k.third(axis, -1) : null));
      moves!.set(`${name}'`, (s) => (s.canTurn(axis) ? k.third(axis, 1) : null));
      moves!.set(`${name}+`, partial(axis, -1));
      moves!.set(`${name}-`, partial(axis, 1));
      inverse[name] = `${name}'`;
      inverse[`${name}'`] = name;
      inverse[`${name}+`] = `${name}-`;
      inverse[`${name}-`] = `${name}+`;
    });
    return moves;
  };
  return {
    ...head,
    get colours() {
      return [...get().colours];
    },
    get tokens() {
      return [...build().keys()];
    },
    get inverse() {
      build();
      return inverse;
    },
    get notes() {
      const k = get();
      const tangents = k.pieces.filter((p) => k.shapes[p.shape].homes.some((h) => h.fold)).length;
      return [
        `${k.pieces.length} pieces with stickers, ${k.pieces.reduce((n, p) => n + p.colors.length, 0)} stickers, ${k.axes.length} corners`,
        'tokens: a third of a turn of every corner each way, and + / - to the next stop clockwise / anticlockwise (the angle depends on the state); a corner is stuck while a piece lies across its cut',
        `a sticker is the piece's own mark and the normal of its face, both carried by the piece; ${tangents} pieces whose mark is in line with the normal also carry a tangent, folded by their symmetry`,
        'no fixed core is assumed: the engine calls the puzzle solved whichever way round it is',
      ];
    },
    solved: () => get().solved(),
    apply(state, token) {
      const turn = build().get(token)?.(state);
      if (!turn) return null;
      const next = state.clone();
      return next.apply(turn) ? next : null;
    },
    stickers(state) {
      const k = get();
      const out: StickerFrame[] = [];
      k.pieces.forEach((p, i) => {
        const m = state.matrix(i);
        const at = state.center(i);
        const shape = k.shapes[p.shape];
        shape.homes.forEach((h, j) => {
          const normal = mat3Vec(m, k.faceNormal[h.face]);
          let tangent: Vec3 | undefined;
          if (h.ref) {
            const [u, w] = planeOf(normal);
            const t = mat3Vec(m, h.ref);
            const phi = h.fold * Math.atan2(dot(t, w), dot(t, u));
            tangent = add(scale(u, Math.cos(phi)), scale(w, Math.sin(phi)));
          }
          out.push({ key: `${i}:${j}`, colour: p.colors[j], centre: add(at, scale(normal, 0.1)), normal, ...(tangent ? { tangent } : {}), part: shape.name });
        });
      });
      return out;
    },
  };
}

const hex = (c: number | string): string => (typeof c === 'number' ? `#${c.toString(16).padStart(6, '0')}` : c);
const BAUHINIA = { id: 'aj-bauhinia-dodecahedron-ii', title: 'AJ Bauhinia Dodecahedron II', app: 'bauhinia2' };
const PENTAGRAM = { id: 'mf8-vergo-pentagram', title: 'MF8 & Vergo Pentagram', app: 'pentagram' };

export const adapters: EngineAdapter<State>[] = [
  adapterOf(BAUHINIA, () => {
    const model = new bState.BauhiniaModel();
    return {
      axes: bGeometry.AXIS_NAMES,
      faceNames: bGeometry.FACE_NAMES,
      faceNormal: bGeometry.FACE_NORMAL,
      colours: bGeometry.FACE_NAMES.map((n, f) => `${n} ${hex(bConfig.FACE_COLORS[f])}`),
      pieces: bPieces.PIECES,
      shapes: bPieces.SHAPES.map((s) => ({ name: s.name, homes: homesOf(s.seed, s.faces, s.inside, bGeometry) })),
      solved: () => bState.BauhiniaState.solved(model) as unknown as State,
      third: (axis, dir) => bState.thirdTurn(model, axis, dir),
    };
  }),
  adapterOf(PENTAGRAM, () => {
    const model = new pState.PentagramModel();
    return {
      axes: pGeometry.AXIS_NAMES,
      faceNames: pGeometry.FACE_NAMES,
      faceNormal: pGeometry.FACE_NORMAL,
      colours: pGeometry.FACE_NAMES.map((n, f) => `${n} ${hex(pConfig.FACE_COLORS[f])}`),
      pieces: pPieces.PIECES,
      shapes: pPieces.SHAPES.map((s) => ({ name: s.name, homes: homesOf(s.seed, s.stickers.map((k) => k.face), s.inside, pGeometry) })),
      solved: () => pState.PentagramState.solved(model) as unknown as State,
      third: (axis, dir) => pState.thirdTurn(model, axis, dir),
    };
  }),
];
