/**
 * What describes one puzzle whose parts turn about axes that do not meet in one point. A piece is moved by a rotation and a
 * shift. On most of them every turn takes whole places to whole places, so no layer is ever blocked. On the others (`blocks`) a
 * circle turns only while no piece lies across its rim. +y is up, +z towards the viewer.
 */
import type { Vec3 } from '../puzzle/vec';
import type { RoundId } from './ids';
import type { Model, State } from './state';

export interface Grip {
  readonly name: string;
  /** What it is called on buttons and in messages. */
  readonly label: string;
  /** The heading its button stands under. */
  readonly group: string;
  /** A plain turn is clockwise seen from the end of the axis, which runs through `at`. */
  readonly axis: Vec3;
  readonly at: Vec3;
  readonly degrees: number;
  /** Radius of its rim, on a puzzle that `blocks`: it is stuck while a piece lies across. */
  readonly rim?: number;
  /** On a thread: how far a plain clockwise turn lifts everything along the axis. */
  readonly rise?: number;
  /** Whether a piece whose middle is here turns along. */
  readonly holds: (p: Vec3) => boolean;
  /** Where its name floats; none if it shares that of another. */
  readonly label3?: Vec3;
}

export interface Part {
  readonly kind: string;
  /** Where its middle is when solved. */
  readonly center: Vec3;
  /** Points round its outline when solved, on a puzzle that `blocks`. */
  readonly outline?: readonly Vec3[];
  /** On a thread: how far it may sink and rise from home before it comes out. */
  readonly travel?: readonly [low: number, high: number];
  /** Moves no matter how it is asked: a housing. */
  readonly housing?: boolean;
}

export interface LookFrom {
  readonly dir: Vec3;
  readonly up: Vec3;
}

export interface Spec {
  readonly id: RoundId;
  readonly name: string;
  readonly kind: string;
  readonly meta: string;
  readonly about: string;
  readonly colors: readonly string[];
  readonly plastic: string;
  /** What stands still is a core that shows in the grooves only: a click there counts for the nearest piece. */
  readonly core?: boolean;
  /** Its circles may be stuck, and one turn goes on until a circle beside it comes free. */
  readonly blocks?: boolean;
  /** How many plain turns a click makes, on a puzzle that `blocks` but mostly turns by more than one: a switch in the panel, the first as a start. With 1 it goes on to where another circle comes free. */
  readonly strides?: readonly [number, 1];
  /** See-through plastic: how much of the light the pieces keep back, and each of the parts that never move. */
  readonly clear?: { readonly pieces: number; readonly fixed: readonly number[] };
  /** What the panel says about the notation, if the usual words do not do. */
  readonly legend?: string;
  /** Whether the groups of buttons take turns behind a switch. */
  readonly switched?: boolean;
  readonly parts: readonly Part[];
  readonly grips: readonly Grip[];
  /** Everything lies within this of the origin. */
  readonly radius: number;
  readonly views: Readonly<Record<'corner' | 'face' | 'edge', LookFrom>>;
  readonly solved: (state: State) => boolean;
  /** The turn a click on a piece means, at a point of it; `free` tells whether a grip can turn. */
  readonly click: (part: Part, now: Vec3, point: Vec3, free: (name: string) => boolean) => string;
  /** Names of a scramble's turns. */
  readonly scramble: (random: () => number, model: Model) => string[];
  readonly example: string;
}
