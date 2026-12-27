/** What describes one puzzle: its body, its cuts, what turns, and its looks. The mechanism's centre is the origin; +y is up, +z the front. */

import type { Mat3, Vec3 } from '../puzzle/vec';
import type { PrismId } from './ids';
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

/** One layer and the way it turns. */
export interface Grip {
  readonly name: string;
  /** What the layer is called on buttons and in messages. */
  readonly label: string;
  /** The heading its button stands under. */
  readonly group: string;
  /** Points outwards; a plain turn is clockwise seen from its end. */
  readonly axis: Vec3;
  /** The part of space that turns. */
  readonly region: ReadonlyArray<readonly [s: Surf, side: Side]>;
  /** A plain turn; 0 where a layer only has stops. */
  readonly degrees: number;
  /** A click on a piece in several layers turns the one with the highest rank. */
  readonly rank: number;
}

export interface Look {
  readonly plastic: string;
  /** From a groove or an edge to the sticker; on a stickerless puzzle 0. */
  readonly border: number;
  /** Radius of the stickers' corners. */
  readonly corner: number;
  /** Radius of the rounded edges, outside and between pieces. */
  readonly round: number;
  /** Radius of the ridges between two faces of the body, if it is not `round`. */
  readonly ridge?: number;
  /** Radius of the edges that run inwards. */
  readonly inner?: number;
  /** No stickers: the outsides of the pieces are plastic in the face's colour. */
  readonly skin?: 'paint';
}

export interface LookFrom {
  readonly dir: Vec3;
  readonly up: Vec3;
}

/** A part of a face with a colour of its own, where lines that are no cuts part the stickers. */
export interface InkCell {
  readonly face: number;
  /** Index into the spec's colours. */
  readonly color: number;
  readonly sides: ReadonlyArray<readonly [s: Surf, side: Side]>;
}

export interface Spec {
  readonly id: PrismId;
  readonly name: string;
  readonly kind: string;
  readonly meta: string;
  readonly about: string;
  readonly body: readonly Face[];
  readonly colors: readonly string[];
  readonly cuts: readonly Cut[];
  readonly grips: readonly Grip[];
  /** Rotations that take the uncoloured solid and its cuts to themselves. */
  readonly group: readonly Mat3[];
  readonly look: Look;
  readonly views: Readonly<Record<'corner' | 'face' | 'edge', LookFrom>>;
  readonly ink?: readonly InkCell[];
  /** Cuts of which a part inside all is no piece but the mechanism, seen through the slits: `depth` below the surface, in its own colour. */
  readonly star?: { readonly cuts: readonly number[]; readonly depth: number; readonly color: string };
  /** Layers stop where cuts line up, not at fixed angles. */
  readonly jumbles?: boolean;
  /** Some plain turns leave the solid's shape and block other layers. */
  readonly shifts?: boolean;
  /** Pieces that show no face when solved are drawn and turn as well, not only the one in the middle. */
  readonly hidden?: boolean;
  /** A piece may reach this far over a layer's edge and not block it: its rounded corners do. */
  readonly slack?: number;
  /** Turns of a scramble; on a jumbling puzzle of its last stage. */
  readonly scramble: number;
  /** Sequences that keep the shape and move pieces about: the first stage of a jumbling scramble, and how many of them. */
  readonly algorithms?: readonly string[];
  readonly rounds?: number;
  /** Most turns of the jumbling walk at the end. */
  readonly walk?: number;
  /** An example for the algorithm field. */
  readonly example: string;
}
