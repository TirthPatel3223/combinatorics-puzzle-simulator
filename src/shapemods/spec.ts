/** What describes one puzzle: its body, its cuts, what turns, and its looks. The mechanism's centre is the origin; +y is up, +z the front. */

import type { Vec3 } from '../puzzle/vec';
import type { Stretch } from './mixing';
import type { Surf } from './surface';

/** Beyond a cut (1, outside the surface) or before it (-1). */
export type Side = 1 | -1;

export interface Face {
  readonly s: Surf;
  /** Index into the spec's colours. */
  readonly color: number;
  /** A face in several colours: areas that meet without a line of plastic between them. A point belongs to the first that holds it. */
  readonly parts?: readonly Part[];
}

export interface Part {
  readonly color: number;
  readonly on: ReadonlyArray<readonly [s: Surf, side: Side]>;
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
  /** Radius of the edges between two cuts, which shows where they meet the outside. */
  readonly inner?: number;
  /** Stickers of brushed metal foil, or metallic plastic if there are none. */
  readonly metal?: boolean;
  /** No stickers: the pieces are plastic in the colours of their outsides, all the way through ('paint'; with a `border`, only outside and black that wide along the grooves), or in the body's own ('none'). */
  readonly skin?: 'paint' | 'none';
  /** Black with silver stickers cut to the plastic of each piece: the look of every mirror and ghost (src/render/silver.ts). */
  readonly silver?: true;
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
  /** Steps of a layer to one unit of the notation: 2 where (1,0) is 30° but half of that can be turned as well. */
  readonly unit?: number;
  /**
   * Radius of the circle cut into both outer layers: the grips u and d turn it by itself, while no corner that is fused to it
   * lies in that layer. Such a puzzle is only solved when every wedge lies where one of its kind belongs.
   */
  readonly circle?: number;
  /** The circle turns freely: no corner is fused to it. */
  readonly loose?: boolean;
  /** How far the circle's top lies below the ring round it. */
  readonly sunk?: number;
  /** A scramble of its own (mixing.ts), in place of random slices. */
  readonly mix?: (rng: () => number) => readonly Stretch[];
  /** What the scramble card says about it. */
  readonly mixName?: string;
  /** Radius of the round hole down the middle of the outer layers (a Square-1's first two cuts are the level ones). */
  readonly hole?: number;
  /** How many pieces show a speck of a face that is too small for a sticker. */
  readonly bare?: number;
  /** Round holes along other axes than the upright one, each only in the pieces on these sides of these cuts. */
  readonly bores?: ReadonlyArray<{ readonly s: Surf; readonly within: ReadonlyArray<readonly [cut: number, side: Side]> }>;
  /**
   * Layer buttons in rows, as on the Square-1: a pair for one step, and a pair for `more` steps, or with 'cut' to the next
   * place where the layer leaves the slice free.
   */
  readonly rows?: { readonly more: number | 'cut' | null };
  /** Turns that line the cuts of the solved shape up, before anything else can move freely. */
  readonly lead: readonly string[];
  /** Turns of a scramble, or slices on a Square-1. */
  readonly scramble: number;
  /** An example for the algorithm field. */
  readonly example: string;
}
