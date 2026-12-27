import type { Mat3, Vec3 } from '../puzzle/vec';

/** `n` steps of one kind of turn: `name` is a face, a corner or G, the sign is the way (clockwise seen from outside is +). */
export interface Move {
  readonly name: string;
  readonly n: number;
}
export const invertMove = (m: Move): Move => ({ name: m.name, n: -m.n });

/** Every position is a row of small whole numbers; what they mean is up to the machine. */
export type State = number[];

/** Where a body stands: p -> m p + at. */
export interface Pose {
  readonly m: Mat3;
  readonly at?: Vec3;
}

/** One rigid body of the puzzle, drawn from the geometry of `part`. */
export interface Body {
  readonly id: number;
  readonly part: string;
}

/** Buttons under one heading: each row holds one way of turning. */
export interface TurnGroup {
  readonly label: string;
  readonly tag: string;
  readonly rows: readonly (readonly Move[])[];
}

/** The moving parts of a puzzle, without any picture of it. */
export interface Machine {
  readonly bodies: readonly Body[];
  readonly groups: readonly TurnGroup[];
  /** Names of the turns with the place of their label, in the order of the keys 1 to 9. */
  readonly labels: readonly { readonly name: string; readonly at: Vec3 }[];
  solved(): State;
  /** Why the turn is impossible now, or null. */
  blocked(s: State, m: Move): string | null;
  /** Plays a turn on `s` itself. */
  apply(s: State, m: Move): void;
  /** Where a body stands, `t` of the way (0 to 1) through a turn. */
  place(s: State, body: number, m?: Move | null, t?: number): Pose;
  isSolved(s: State): boolean;
  /** One line for the panel while the puzzle is not solved. */
  status(s: State): string;
  format(m: Move): string;
  /** How long a turn takes, in units of the usual one. */
  effort(m: Move): number;
  /** Turns a written name and count into a move, or says what is wrong with it. Null: no such name. */
  read(name: string, count: number): Move | string | null;
  /** The turn for a touch at `at` on a body: clockwise. */
  touch(s: State, body: number, at: Vec3): Move | null;
  scramble(rnd: () => number): Move[];
  readonly scrambleTag: string;
}

export function applyAll(k: Machine, s: State, ms: readonly Move[]): State {
  for (const m of ms) k.apply(s, m);
  return s;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const mod = (a: number, n: number): number => ((a % n) + n) % n;
/** The shortest way round: a number of steps in (-n/2, n/2]. */
export const short = (a: number, n: number): number => {
  const r = mod(a, n);
  return r > n / 2 ? r - n : r;
};
export const way = (n: number): string => (n < 0 ? "'" : '');
