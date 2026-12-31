/** How a puzzle of this engine is described. */

import type { Vec3 } from '../puzzle/vec';
import type { CornerShare, Mesher, P2, Plane2, Poly } from './geom';
import type { BandagedId } from './ids';
import type { State } from './state';

/** n·p > d */
export type Half = readonly [n: Vec3, d: number];

export interface Grip {
  /** As written in algorithms. */
  readonly name: string;
  /** What it is, for tooltips: "right face". */
  readonly label: string;
  /** Heading of its buttons in the panel. */
  readonly group: string;
  /** Outward axis; one step is `degrees` clockwise seen from its end. */
  readonly axis: Vec3;
  /** A point of the axis. */
  readonly centre?: Vec3;
  readonly degrees: number;
  /**
   * Uneven stops, clockwise from 0 to under 360 and the same both ways round, instead of `degrees`: every way from one stop to
   * another. Where a part stands decides which of them end at a stop (State.canStop).
   */
  readonly angles?: readonly number[];
  /** Steps of a click, 1 unless given. */
  readonly click?: number;
  /** Whatever lies in all of these turns. */
  readonly region: readonly Half[];
  /** Only pieces of this kind count and turn (the halves of a button, one piece that spins in its place). */
  readonly only?: string;
  /** The planes and the axis move with this piece, which itself never counts for the part. */
  readonly frame?: number;
  /** Which of several joined puzzles it turns a layer of. Whatever hangs on that layer comes along. */
  readonly body?: number;
  /** Of two parts under the pointer the higher one turns. */
  readonly rank?: number;
  /** Not in the panel: reached by clicking it on the model or by name. */
  readonly quiet?: boolean;
}

/** A flat coloured plate on a face of the puzzle. */
export interface Tile {
  readonly plane: Plane2;
  /** Convex, anticlockwise, before the border is taken off. */
  readonly outline: readonly P2[];
  /** The rest of a tile that is not convex: more outlines, which overlap the first and each other. */
  readonly more?: readonly (readonly P2[])[];
  readonly color: number;
  /** Already the final shape: no border is taken off, no corner rounded. */
  readonly exact?: boolean;
  /** Border of its own instead of the look's. */
  readonly border?: number;
}

/** A flat drawing on top of a tile. */
export interface Art {
  readonly plane: Plane2;
  readonly outline: readonly P2[];
  readonly holes?: readonly (readonly P2[])[];
  readonly color: number;
  /** Above the tile, in steps; higher ones hide lower ones. */
  readonly layer?: number;
}

export interface Piece {
  readonly kind: string;
  readonly cells: readonly Poly[];
  /** Drawn instead of the cells: solids that overlap, so that together they look like one. */
  readonly body?: readonly Poly[];
  readonly tiles: readonly Tile[];
  readonly arts?: readonly Art[];
  /** The cells only tell the cuts where the piece is; `solid` draws it. */
  readonly ghost?: boolean;
  /** Anything else it is made of. */
  readonly solid?: (out: Mesher, look: Pick<Look, 'gap' | 'radius'>) => void;
  /** Corner points of `solid`, for the cuts and for the size of the puzzle. */
  readonly reach?: readonly Vec3[];
  /** What the cuts go by instead of its corner points: a piece whose outside reaches under another layer. */
  readonly hull?: readonly Vec3[];
  /** Inside the puzzle, never seen in a whole one. */
  readonly hidden?: boolean;
  /** Marks that show how the piece is turned although its colours do not. */
  readonly marks?: readonly Vec3[];
  /** Taken for one with the pieces of the same name when the puzzle is checked for being solved. */
  readonly signature?: string;
  /** In joined puzzles: the ones it is a part of, and its corner points as each of them sees it. */
  readonly parts?: readonly Part[];
}

export interface Part {
  readonly body: number;
  readonly hull: readonly Vec3[];
}

/** One of several puzzles joined into one. */
export interface Body {
  readonly title: string;
  /** The hidden piece in its middle that its layers turn about. */
  readonly core: number;
  readonly centre: Vec3;
  readonly radius: number;
}

export interface Look {
  readonly plastic: string;
  /** Rounding of the plastic, its gap to each side of a cut, and how far it lies under the outside. */
  readonly radius: number;
  readonly gap: number;
  readonly sink?: number;
  /** Border of the tiles to the cut, their corners and thickness above the plastic. */
  readonly border: number;
  readonly corner: number | CornerShare;
  readonly lift: number;
  /** Coloured plastic: the outside itself is painted and there are no tiles. */
  readonly paint?: boolean;
  readonly metal?: boolean;
  /** Black with silver stickers, as all mirror and ghost puzzles are (render/silver.ts). */
  readonly silver?: true;
}

export interface LookFrom {
  readonly dir: Vec3;
  readonly up: Vec3;
}

export interface Spec {
  readonly id: BandagedId;
  readonly name: string;
  readonly kind: string;
  readonly meta: string;
  readonly about: string;
  readonly example: string;
  readonly colors: readonly string[];
  readonly look: Look;
  readonly pieces: readonly Piece[];
  readonly grips: readonly Grip[];
  /** Rules beyond pieces that lie across a cut. Says why a turn cannot be made, or null. */
  readonly rule?: (state: State, grip: number, steps: number) => string | null;
  /** What the rule goes by, as directions fixed to a piece (arrows with their way, signs, dials). For the search of algorithms. */
  readonly trace?: (piece: number) => readonly Vec3[];
  /** Its rule lets some turns go one way only, so a turn is undone by going on round. */
  readonly oneWay?: boolean;
  readonly views: Readonly<Record<'corner' | 'face' | 'edge', LookFrom>>;
  /** The point shown in the middle of the stage. */
  readonly middle?: Vec3;
  /** Joined puzzles: a tree, each joined to the next at pieces they share. */
  readonly bodies?: readonly Body[];
  /** Share of each body's centre in the point that stays in the middle of the stage. */
  readonly balance?: readonly number[];
  /** How far from there anything can get, when that is further than in the solved puzzle. */
  readonly roam?: number;
  readonly scramble: ScramblePlan;
  /** The panel offers a switch between turning layers and pieces of their own. */
  readonly spins?: string;
}

export interface ScramblePlan {
  /** Free turns to play. */
  readonly moves: number;
  /** Sequences found on this engine (or published) that move blocks a random walk seldom reaches. */
  readonly algorithms?: readonly string[];
  /** How many of them are played. */
  readonly rounds?: number;
  /** Walks tried, of which the best mixed is played. */
  readonly walks?: number;
  /** Only this many turns at the end of the walk may stop part-way (uneven stops); the ones before go right round, so that few pieces stand between two places. */
  readonly loose?: number;
  /** Turns that open a part which a walk would hardly ever find free, and then turn it. One of them is played before the walk. */
  readonly openers?: readonly string[];
  /** How much more often the walk takes a single layer than a wide part when both are free: 1 unless given. */
  readonly single?: number;
  /** Grips that a random walk leaves out. */
  readonly skip?: readonly string[];
}
