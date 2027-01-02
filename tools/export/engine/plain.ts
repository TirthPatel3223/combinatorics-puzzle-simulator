/**
 * A shared shape for the adapters of engines that are never blocked and keep one rotation per piece: the state gives a
 * rotation about the puzzle's middle for every piece (`pose`), and a move turns whichever pieces lie in its layer.
 *
 * The adapter lists every layer of every axis by one step each way, and this helper keeps one token for every different
 * turn: two of the listed moves that do the same to the solved puzzle (the middle slice named from either end) are one
 * token, and a move that does nothing is none. Undoing is found the same way, by what the undone move does.
 */
import { type Mat3, type Vec3, dot, mat3Vec, scale } from '../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from './adapter';

/** A sticker in its piece's home pose. */
export interface PlainSticker {
  readonly piece: number;
  readonly colour: number;
  readonly centre: Vec3;
  readonly normal: Vec3;
  /** A direction in the sticker that its piece carries, where a turn in place shows. */
  readonly tangent?: Vec3;
  readonly part?: string;
}

export interface PlainSpec<S, M> {
  readonly colours: readonly string[];
  readonly stickers: readonly PlainSticker[];
  solved(): S;
  clone(state: S): S;
  play(state: S, move: M): void;
  pose(state: S, piece: number): Mat3;
  readonly moves: readonly M[];
  name(move: M): string;
  invert(move: M): M;
  readonly notes?: readonly string[];
}

/** Where the ray from the middle along `dir` meets the plane of the face with normal n, one unit out. */
export const onFace = (dir: Vec3, n: Vec3): Vec3 => scale(dir, 1 / dot(dir, n));

export function plainAdapter<S, M>(head: { id: string; title: string; app: string }, make: () => PlainSpec<S, M>): EngineAdapter<S> {
  let built: Built<S, M> | null = null;
  const get = (): Built<S, M> => (built ??= build(head.id, make()));
  return {
    ...head,
    get colours() {
      return [...get().spec.colours];
    },
    get tokens() {
      return get().tokens;
    },
    get inverse() {
      return get().inverse;
    },
    get notes() {
      return get().notes;
    },
    solved: () => get().spec.solved(),
    apply(state, token) {
      const { spec, byToken } = get();
      const next = spec.clone(state);
      spec.play(next, byToken.get(token)!);
      return next;
    },
    stickers: (state) => get().frames(state),
  };
}

interface Built<S, M> {
  readonly spec: PlainSpec<S, M>;
  readonly tokens: string[];
  readonly inverse: Record<string, string>;
  readonly byToken: Map<string, M>;
  readonly frames: (state: S) => StickerFrame[];
  readonly notes: string[];
}

const lookOf = (f: StickerFrame): string => [...f.centre, ...f.normal, ...(f.tangent ?? [])].map((x) => Math.round(x * 1e4) + 0).join();

function build<S, M>(id: string, spec: PlainSpec<S, M>): Built<S, M> {
  const keys = spec.stickers.map((s, i) => `${s.piece}:${i}`);
  const frames = (state: S): StickerFrame[] => {
    const poses = new Map<number, Mat3>();
    return spec.stickers.map((s, i) => {
      let r = poses.get(s.piece);
      if (!r) poses.set(s.piece, (r = spec.pose(state, s.piece)));
      return { key: keys[i], colour: s.colour, centre: mat3Vec(r, s.centre), normal: mat3Vec(r, s.normal), ...(s.tangent ? { tangent: mat3Vec(r, s.tangent) } : {}), ...(s.part ? { part: s.part } : {}) };
    });
  };
  const after = (m: M): string => {
    const state = spec.solved();
    spec.play(state, m);
    return frames(state).map(lookOf).join(';');
  };
  const still = frames(spec.solved()).map(lookOf).join(';');
  const byLook = new Map<string, string>();
  const byToken = new Map<string, M>();
  let same = 0;
  for (const m of spec.moves) {
    const look = after(m);
    if (look === still || byLook.has(look)) {
      same++;
      continue;
    }
    let name = spec.name(m);
    if (byToken.has(name)) name = `${name}~${byToken.size}`;
    byLook.set(look, name);
    byToken.set(name, m);
  }
  const inverse: Record<string, string> = {};
  for (const [name, m] of byToken) {
    const back = byLook.get(after(spec.invert(m)));
    if (!back) throw new Error(`${id}: the move that undoes ${name} is not among the tokens`);
    inverse[name] = back;
  }
  const notes = [
    `tokens: ${byToken.size} turns, every layer of every axis by one step each way; ${same} of the ${spec.moves.length} listed name a turn that another already names`,
    'never blocked in the engine; a piece is carried by a rotation about the middle of the puzzle',
    ...(spec.notes ?? []),
    'no fixed core is assumed: stickers are reported as the engine stores them',
  ];
  return { spec, tokens: [...byToken.keys()], inverse, byToken, frames, notes };
}
