/**
 * The VeryPuzzle Clover Octahedron (src/cloveroctahedron) and the Clover Octahedron Fragmentation (src/cloveroct): two
 * engines of one making. 24 discs turn what lies inside their cones, by any angle at which a neighbouring disc comes free;
 * a disc is stuck while a piece lies across its cone. Every turn but a full one changes the shape.
 *
 * Tokens, per disc, as the app writes them (notation.ts):
 *   `UF`          half a turn, the one angle that is always a stop (either way round ends the same).
 *   `UF+` / `UF-` to the next stop clockwise / anticlockwise (`stops(...)[0]`); the angle depends on the state. Where the
 *                 next stop is the half turn itself the token is not legal, since `UF` names it.
 *
 * Stickers: one per coloured face of a piece. Its middle is the piece's own mark (`center`, a direction that only the
 * piece's own symmetries keep) carried by the piece's rotation, moved a little towards the sticker's side; its normal is
 * the normal of the face the sticker lay on, carried along. Mark and normal are never in line on a piece that moves, so the
 * two tell how the piece lies and no tangent is needed. The eight face centres never move.
 */
import * as fragConfig from '../../../../src/cloveroct/config';
import * as fragGeometry from '../../../../src/cloveroct/geometry';
import * as fragPieces from '../../../../src/cloveroct/pieces';
import * as fragState from '../../../../src/cloveroct/state';
import * as plainConfig from '../../../../src/cloveroctahedron/config';
import * as plainGeometry from '../../../../src/cloveroctahedron/geometry';
import * as plainPieces from '../../../../src/cloveroctahedron/pieces';
import * as plainState from '../../../../src/cloveroctahedron/state';
import { type Mat3, type Vec3, add, mat3Vec, scale } from '../../../../src/puzzle/vec';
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
interface Kit {
  readonly id: string;
  readonly title: string;
  readonly app: string;
  readonly axes: readonly string[];
  readonly faceNames: readonly string[];
  readonly faceNormal: readonly Vec3[];
  readonly faceColors: readonly number[];
  readonly pieces: ReadonlyArray<{ readonly shape: number; readonly colors: readonly number[] }>;
  readonly shapes: ReadonlyArray<{ readonly name: string; readonly faces: readonly number[] }>;
  solved(): State;
  half(axis: number): Turn;
}

function kitOf(
  head: { id: string; title: string; app: string },
  config: { FACE_COLORS: readonly number[] },
  geometry: typeof fragGeometry,
  pieces: { PIECES: Kit['pieces']; SHAPES: Kit['shapes'] },
  state: { CloverOctModel: new () => unknown; CloverOctState: { solved(model?: never): unknown }; halfTurn(model: never, axis: number, dir: 1 | -1): Turn },
): () => Kit {
  let kit: Kit | null = null;
  return () => {
    if (kit) return kit;
    const model = new state.CloverOctModel();
    return (kit = {
      ...head,
      axes: geometry.AXIS_NAMES,
      faceNames: geometry.FACE_NAMES,
      faceNormal: geometry.FACE_NORMAL,
      faceColors: config.FACE_COLORS,
      pieces: pieces.PIECES,
      shapes: pieces.SHAPES,
      solved: () => state.CloverOctState.solved(model as never) as State,
      half: (axis) => state.halfTurn(model as never, axis, 1),
    });
  };
}

const HALF = Math.PI;

function adapterOf(head: { id: string; title: string; app: string }, kit: () => Kit): EngineAdapter<State> {
  const partial = (axis: number, dir: 1 | -1) => (s: State): Turn | null => {
    const stop = s.stops(axis, dir)[0];
    return stop && Math.abs(stop.angle - HALF) > 1e-5 ? stop.turn : null;
  };
  let moves: Map<string, (s: State) => Turn | null> | null = null;
  let inverse: Record<string, string> = {};
  const build = () => {
    if (moves) return moves;
    const k = kit();
    moves = new Map();
    inverse = {};
    k.axes.forEach((name, axis) => {
      moves!.set(name, (s) => (s.canTurn(axis) ? k.half(axis) : null));
      inverse[name] = name;
      // notation.ts: + is clockwise seen from outside, which is the engine's direction -1
      moves!.set(`${name}+`, partial(axis, -1));
      moves!.set(`${name}-`, partial(axis, 1));
      inverse[`${name}+`] = `${name}-`;
      inverse[`${name}-`] = `${name}+`;
    });
    return moves;
  };
  return {
    ...head,
    get colours() {
      const k = kit();
      return k.faceNames.map((n, f) => `${n} #${k.faceColors[f].toString(16).padStart(6, '0')}`);
    },
    get tokens() {
      return [...build().keys()];
    },
    get inverse() {
      build();
      return inverse;
    },
    get notes() {
      const k = kit();
      return [
        `${k.pieces.length} pieces, ${k.pieces.reduce((n, p) => n + p.colors.length, 0)} stickers, ${k.axes.length} discs`,
        'tokens: half a turn of every disc, and + / - to the next stop clockwise / anticlockwise (the angle depends on the state); a disc is stuck while a piece lies across its cone',
        'a sticker is the piece\'s own mark and the normal of its face, both carried by the piece: together they tell how the piece lies',
        'the eight face centres never move, so the puzzle is held one way',
      ];
    },
    solved: () => kit().solved(),
    apply(state, token) {
      const turn = build().get(token)?.(state);
      if (!turn) return null;
      const next = state.clone();
      return next.apply(turn) ? next : null;
    },
    stickers(state) {
      const k = kit();
      const out: StickerFrame[] = [];
      k.pieces.forEach((p, i) => {
        const m = state.matrix(i);
        const at = state.center(i);
        const shape = k.shapes[p.shape];
        shape.faces.forEach((f, j) => {
          const normal = mat3Vec(m, k.faceNormal[f]);
          out.push({ key: `${i}:${j}`, colour: p.colors[j], centre: add(at, scale(normal, 0.1)), normal, part: shape.name });
        });
      });
      return out;
    },
  };
}

const PLAIN = { id: 'verypuzzle-clover-octahedron', title: 'VeryPuzzle Clover Octahedron', app: 'cloveroctahedron' };
const FRAG = { id: 'clover-octahedron-fragmentation', title: 'Clover Octahedron Fragmentation', app: 'cloveroct' };

export const adapters: EngineAdapter<State>[] = [
  adapterOf(PLAIN, kitOf(PLAIN, plainConfig, plainGeometry as unknown as typeof fragGeometry, plainPieces, plainState as never)),
  adapterOf(FRAG, kitOf(FRAG, fragConfig, fragGeometry, fragPieces, fragState as never)),
];
