/**
 * What describes one puzzle: an NxNxM mechanism (three axes at right angles, each with its cuts) inside a body that need
 * not be a cube. The mechanism's centre is the origin. A block is one piece: a box of the mechanism, cut out of a body.
 */

import type { Vec3 } from '../puzzle/vec';
import type { Plane } from './convex';
import type { Surf } from './surface';

export type Triple = readonly [number, number, number];

export interface Face {
  readonly s: Surf;
  /** Index into the spec's colours; -1 for bare plastic. */
  readonly color: number;
  /** A part of a face with a colour of its own: only where these surfaces are negative. */
  readonly only?: readonly Surf[];
  /** Such parts share one sticker of several colours: no border between them. */
  readonly split?: boolean;
  /** Where such a part looks, by which a turned body knows it again. */
  readonly to?: Vec3;
}

export interface Body {
  readonly faces: readonly Face[];
  /** Overrides the puzzle's look for the pieces of this body. */
  readonly plastic?: string;
  readonly skin?: Skin;
  /** See-through plastic, or how much of it is seen (0 to 1). */
  readonly clear?: boolean | number;
  /** Planes that a wavy body stays inside of. */
  readonly within?: readonly Plane[];
  /** The cube that the feet of ridged balls are cut out of. */
  readonly foot?: readonly Face[];
}

/** A box of the mechanism, in its own axes; open sides are infinite. */
export interface Block {
  readonly lo: Triple;
  readonly hi: Triple;
  readonly body: number;
  /** Its layer stands turned by this many degrees about the main axis in the solved shape, counter-clockwise. */
  readonly turn?: number;
}

/** One way to turn a layer. */
export interface Grip {
  readonly name: string;
  readonly label: string;
  /** The heading its button stands under. */
  readonly group: string;
  /** Which axis of the mechanism, and the layer between two heights on it. */
  readonly k: 0 | 1 | 2;
  readonly lo: number;
  readonly hi: number;
  /** Points outwards; a plain turn is clockwise seen from its end. */
  readonly axis: Vec3;
  readonly degrees: number;
  /** Lines up a layer that stands askew in the solved shape: no multiples, and a click prefers other turns. */
  readonly odd?: boolean;
  /** Turns several layers at once; a click never means it. */
  readonly wide?: boolean;
}

/** Stickers on plastic, or the outsides of the pieces in the face's colour. */
export type Skin = 'stickers' | 'paint';

export interface Look {
  readonly plastic: string;
  /** From the edge of a piece to its sticker. */
  readonly border: number;
  /** Radius of the stickers' corners. */
  readonly corner: number;
  /**
   * Radius of the stickers' corners where two cuts cross; it may be rounder there than at the rim. Such stickers also keep
   * their border from the edge one sees: further in along a sharp edge, of which the rounding takes more away.
   */
  readonly inner?: number;
  /** With `inner`: as much flat plastic shows round a sticker on every side, beside blunt edges too. */
  readonly even?: boolean;
  /** Radius of the corners where two cuts cross, if they are rounder than those at the rim of a face; on painted pieces those of centres, edges and corners may differ. */
  readonly crossing?: number | Triple;
  /** Radius of the rounded edges. */
  readonly round: number;
  /** Large round corners where the cuts cross, as on many stickerless cubes: the radius on centres, edges and corners. */
  readonly cross?: Triple;
  /** Height of a sticker; tiles are higher. */
  readonly lift?: number;
  readonly metal?: boolean;
  /** Wider than the border: along the edges of the body, on curved bodies with broad round edges. */
  readonly rim?: number;
  /** Cut stones instead of stickers: how far their corners are cut off, how much smaller the flat top is than the stone, and how much higher. */
  readonly gem?: { readonly cut: number; readonly top: number; readonly high: number };
  /** Even the smallest corner of a face has its sticker, almost without a border. */
  readonly slivers?: boolean;
  /** Rounder corners where two cuts cross, on the stickers of edges and of centres. */
  readonly bowl?: { readonly edge: number; readonly center: number };
  /** Colour of the see-through ball in the middle of a see-through puzzle. */
  readonly core?: string;
  /** 'paint': no stickers. Without a border the pieces have the colours of their outsides all the way through. */
  readonly skin?: Skin;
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
  /** The mechanism's axes in the body's frame: right, up, front. */
  readonly axes: readonly [Vec3, Vec3, Vec3];
  readonly cuts: readonly [readonly number[], readonly number[], readonly number[]];
  /** The axis whose layers may stand askew. */
  readonly main: 0 | 1 | 2;
  readonly bodies: readonly Body[];
  readonly colors: readonly string[];
  readonly blocks: readonly Block[];
  readonly grips: readonly Grip[];
  /** The middle of the body, which is not the mechanism's on the shifted puzzles. */
  readonly middle: Vec3;
  readonly look: Look;
  readonly views: Readonly<Record<'corner' | 'face' | 'edge', LookFrom>>;
  /** Turns that line the layers up. */
  readonly lead: readonly string[];
  /** Random turns of a scramble. */
  readonly scramble: number;
  /** Sequences that a scramble weaves in where random turns alone would leave pieces together (algorithms.ts). */
  readonly recipe?: Recipe;
  /** A 3×3×3 whose two outer layers on an axis are cut again at this height. Its core, not only its shape, says when they turn. */
  readonly thin?: { readonly k: 0 | 1 | 2; readonly cut: number };
  readonly example: string;
}

export interface Recipe {
  /** Sequences that open the same layers again but move pieces that plain turns keep together. */
  readonly algorithms: readonly string[];
  /** How many rounds of set-up turns and an algorithm. */
  readonly rounds: number;
  /** Then turns, in short runs: of many legal runs the one that parts the most neighbours is played. */
  readonly runs: number;
  /** For a puzzle that rarely opens: runs of this many turns, found by following the best few dozen states at once. */
  readonly deep?: number;
  /** Some pieces only part from the one beside them in the same layer by a rare sequence of turns: scrambles are made until none, or next to none, of these pairs is left whole. */
  readonly parts?: boolean;
  /** Turns about one axis commute: those of one layer that only such turns part are listed as one. */
  readonly tidy?: boolean;
  /** The short runs rather end where at least so many layers are free: a scramble should not end almost shut. */
  readonly open?: number;
}
