/**
 * What describes one puzzle whose parts turn about axes that do not meet in one point. A piece is moved by a rotation and a
 * shift; every turn takes whole places to whole places, so no layer is ever blocked. +y is up, +z towards the viewer.
 */
import type { Vec3 } from '../puzzle/vec';
import type { RoundId } from './ids';
import type { State } from './state';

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
  /** Whether a piece whose middle is here turns along. */
  readonly holds: (p: Vec3) => boolean;
  /** Where its name floats; none if it shares that of another. */
  readonly label3?: Vec3;
}

export interface Part {
  readonly kind: string;
  /** Where its middle is when solved. */
  readonly center: Vec3;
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
  readonly parts: readonly Part[];
  readonly grips: readonly Grip[];
  /** Everything lies within this of the origin. */
  readonly radius: number;
  readonly views: Readonly<Record<'corner' | 'face' | 'edge', LookFrom>>;
  readonly solved: (state: State) => boolean;
  /** The turn a click on a piece means, at a point of it. */
  readonly click: (part: Part, now: Vec3, point: Vec3) => string;
  /** Names of a scramble's turns. */
  readonly scramble: (random: () => number) => string[];
  readonly example: string;
}
