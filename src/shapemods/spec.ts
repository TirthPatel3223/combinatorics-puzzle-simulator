/** What describes one puzzle: its body, its cuts, what turns, and its looks. The mechanism's centre is the origin; +y is up, +z the front. */

import type { Vec3 } from '../puzzle/vec';
import type { Surf } from './surface';

/** Beyond a cut (1, outside the surface) or before it (-1). */
export type Side = 1 | -1;

export interface Face {
  readonly s: Surf;
  /** Index into the spec's colours. */
  readonly color: number;
}

/** A cut. It exists only where every `within` holds: on that side of the cut with that index. */
export interface Cut {
  readonly s: Surf;
  readonly within?: ReadonlyArray<readonly [cut: number, side: Side]>;
}

/** One way to turn a part. */
export interface Grip {
  readonly name: string;
  /** What the part is called on buttons and in messages. */
  readonly label: string;
  /** The heading its button stands under. */
  readonly group: string;
  /** Points outwards; a plain turn is clockwise seen from its end. */
  readonly axis: Vec3;
  /** The part of space that turns. */
  readonly region: ReadonlyArray<readonly [s: Surf, side: Side]>;
  readonly degrees: number;
  /** Turns by the odd angle between the cuts of two parts of the solved shape: no multiples, and a click prefers other turns. */
  readonly odd?: boolean;
  /** A click on a piece in several parts turns the one with the highest rank. */
  readonly rank?: number;
}

export interface Look {
  readonly plastic: string;
  /** From a groove or an edge to the sticker. */
  readonly border: number;
  /** Radius of the stickers' corners. */
  readonly corner: number;
  /** Radius of the rounded edges, outside and between pieces. */
  readonly round: number;
  /** Radius of the ridges between two faces of the body, if it is not `round`. */
  readonly ridge?: number;
  /** Stickers of brushed metal foil. */
  readonly metal?: boolean;
  /** No stickers: the outsides of the pieces are plastic in the face's colour ('paint', black only `border` wide along the grooves), or in the body's own ('none'). */
  readonly skin?: 'paint' | 'none';
  /** With `skin: 'paint'`: the walls between the pieces have the colours of the outsides next to them too, so nothing black shows when it changes shape. */
  readonly through?: boolean;
}

export interface LookFrom {
  readonly dir: Vec3;
  readonly up: Vec3;
}

export interface Spec {
  readonly id: string;
  readonly name: string;
  readonly kind: string;
  readonly meta: string;
  readonly about: string;
  readonly body: readonly Face[];
  readonly colors: readonly string[];
  readonly cuts: readonly Cut[];
  readonly grips: readonly Grip[];
  /** The middle of the body, which is not the mechanism's on the shifted puzzles. */
  readonly middle?: Vec3;
  readonly look: Look;
  readonly views: Readonly<Record<'corner' | 'face' | 'edge', LookFrom>>;
  /** Square-1 notation: (top, bottom) and / . */
  readonly square?: boolean;
  /** Turns that line the cuts of the solved shape up, before anything else can move freely. */
  readonly lead: readonly string[];
  /** Turns of a scramble, or slices on a Square-1. */
  readonly scramble: number;
  /** An example for the algorithm field. */
  readonly example: string;
}
