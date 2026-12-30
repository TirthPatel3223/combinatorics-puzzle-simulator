/** What describes one puzzle: its body, its cuts, what turns, and its looks. The mechanism's centre is the origin. */

import type { Mat3, Vec3 } from '../puzzle/vec';
import type { State } from './state';
import type { Surf } from './surface';

/** Beyond a cut (1, outside the surface, on the side of the layer) or before it (-1). */
export type Side = 1 | -1;

/** The colour of a face that has no sticker. */
export const BARE = -1;

export interface Face {
  readonly s: Surf;
  /** Index into the spec's colours, or BARE for plastic without a sticker. */
  readonly color: number;
  /** One of several faces on the same surface: only where it is on these sides of planes through the axis. */
  readonly only?: ReadonlyArray<readonly [s: Surf, side: Side]>;
}

/** A turn that was made before the body was given its shape, so that it is part of the solved puzzle. */
export interface PreTurn {
  readonly axis: Vec3;
  /** Counter-clockwise about the axis. */
  readonly degrees: number;
  readonly region: ReadonlyArray<readonly [cut: number, side: Side]>;
}

/** A part of space: on these sides of these surfaces. */
export type Region = ReadonlyArray<readonly [s: Surf, side: Side]>;

/** One way to turn a layer. */
export interface Grip {
  readonly name: string;
  /** What the layer is called on buttons and in messages. */
  readonly label: string;
  /** The heading its button stands under. */
  readonly group: string;
  /** Points outwards; a plain turn is clockwise seen from its end. */
  readonly axis: Vec3;
  /** The part of space that turns. */
  readonly region: Region;
  /** Other parts that turn along with it. */
  readonly also?: readonly Region[];
  /** A plain turn; 0 for a layer that only has stops, where cuts line up. */
  readonly degrees: number;
  /** Turns by the angle of a turn that is part of the solved shape: no multiples, and a click prefers other turns. */
  readonly odd?: boolean;
  /** A click on a piece in several layers turns the one with the highest rank. */
  readonly rank?: number;
}

/** A sticker's place: the middle of the piece's part of a face, and the face. */
export interface Site {
  readonly face: number;
  readonly at: Vec3;
}

export interface Look {
  readonly plastic: string;
  /** From a groove or an edge to the sticker. */
  readonly border: number;
  /** Radius of the stickers' corners. */
  readonly corner: number;
  /** Stickers are only outlines this wide. */
  readonly outline?: number;
  /** Radius of the rounded edges, outside and between pieces. */
  readonly round: number;
  /** Radius of the ridges between two faces of the body, if it is not `round`. */
  readonly ridge?: number;
  /** Half the gap between two pieces. */
  readonly gap?: number;
  /** Stickers of brushed metal foil. */
  readonly metal?: boolean;
  /** No stickers: the outsides of the pieces are plastic in the face's colour. */
  readonly paint?: boolean;
  /** Coloured all the way through: a piece's inner walls have the colour of its outside too. */
  readonly solid?: boolean;
  /** Radius of a piece's edges between two cuts, which come to the outside as tips and lie bare while a layer turns. */
  readonly inner?: (sides: readonly Side[]) => number;
  /** Facets round every curved surface, if more than usual: for long curved grooves without stickers. Edges are rounded finer too. */
  readonly segs?: number;
  /** Fine drawing on the stickers (art.ts). */
  readonly art?: 'stars';
  /** How much wider the plastic is along the edges of the body, on puzzles with broad round edges. */
  readonly rim?: number;
  /** The distance to the nearest groove or edge, where the surfaces cannot tell it well. */
  readonly room?: (p: Vec3, site: Site) => number;
  /** Changes the room a sticker has at a point of its face, the distance to the nearest groove or edge: it stays where the result exceeds the border. */
  readonly trim?: (p: Vec3, site: Site, room: number) => number;
  /** Black with silver stickers cut to the plastic of each piece: the look of every mirror and ghost (src/render/silver.ts). */
  readonly silver?: true;
}

/** A cone with round ends that belongs to a piece, below its outside. */
export interface Post {
  readonly from: Vec3;
  readonly to: Vec3;
  /** Its radius at both ends. */
  readonly r: readonly [number, number];
  readonly color: number;
}

export interface LookFrom {
  readonly dir: Vec3;
  readonly up: Vec3;
}

/** Random turns of some groups of layers. */
export interface Stage {
  readonly groups: readonly string[];
  readonly turns: number;
  /** The steps to choose from, if not all: by group. */
  readonly steps?: Readonly<Record<string, readonly number[]>>;
  /** Before each turn the layers of this group are turned so that nothing is in its way. */
  readonly align?: string;
  /** Turns worked out from where the puzzle is, played before the random ones. */
  readonly first?: (state: State, rng: () => number) => string;
}

/** Stages of a scramble, each made of real turns. */
export interface Recipe {
  /** Sequences that keep the shape and move pieces about, played anywhere on the puzzle, and how many of them. */
  readonly algorithms?: { readonly list: readonly string[]; readonly rounds: number };
  /** Random turns, one stage after another. */
  readonly stages?: readonly Stage[];
  /** Most turns of the walk that leaves the puzzle out of shape. */
  readonly walk?: number;
  /** The rotations of the solid that take its layers to themselves. */
  readonly group: readonly Mat3[];
}

export interface Spec {
  readonly id: string;
  readonly name: string;
  readonly kind: string;
  readonly meta: string;
  readonly about: string;
  readonly body: readonly Face[];
  /** Taken away from the body: whatever lies outside all faces of one group. */
  readonly notches?: readonly (readonly Face[])[];
  readonly colors: readonly string[];
  /** The colour of a sticker, if it is not its face's. */
  readonly tint?: (site: Site) => number;
  readonly cuts: readonly Surf[];
  /** Where a cut exists, by its number: only in cells for which this holds, judged by the sides of the cuts before it. */
  readonly within?: Readonly<Record<number, (sides: readonly Side[]) => boolean>>;
  /** The faces of the body that bound a cell, where they are not all: pieces that stand out or lie deeper than others. */
  readonly parts?: (sides: readonly Side[]) => readonly number[];
  readonly pre?: readonly PreTurn[];
  readonly grips: readonly Grip[];
  /** The middle of the body, which is not the mechanism's on the shifted puzzles. */
  readonly middle?: Vec3;
  /** Pieces that are left out: the holes of a puzzle, through which its core shows. Seen from the inside sides of the cuts. */
  readonly hollow?: (sides: readonly Side[]) => boolean;
  /** What a piece has besides its part of the body. */
  readonly posts?: (sides: readonly Side[]) => readonly Post[];
  /** Radius and colour of a ball in the middle, seen through the holes, or an octahedron with a tip under the middle of each face, its sides in the colours of the pieces over them. */
  readonly core?: { readonly r: number; readonly color: string } | { readonly r: number; readonly shape: 'octahedron' };
  readonly look: Look;
  readonly views: Readonly<Record<'corner' | 'face' | 'edge', LookFrom>>;
  /** Turns that undo the ones in the solved shape, before anything else can move freely. */
  readonly lead: readonly string[];
  /** Opposite layers are the two halves of the puzzle. */
  readonly halves?: boolean;
  /** One picture runs over all stickers, so only one place is right for each. */
  readonly picture?: boolean;
  /** Turns of a scramble; on a puzzle with a recipe, of its last stage. */
  readonly scramble: number;
  /** How to scramble a puzzle that random turns would lock up or not mix (recipes.ts). */
  readonly recipe?: Recipe;
  /**
   * The same mechanism in a regular body, for a jumbling puzzle whose own body has no two parts alike: a scramble is worked out there, where
   * one can tell when the shape is back, and played here after the turns of `lead`.
   */
  readonly twin?: () => Spec;
  /** Plain turns are possible, and so are stops between them where cuts line up: the panel lets one choose. */
  readonly jumbles?: boolean;
  /** An example for the algorithm field. */
  readonly example: string;
  /** What to call the grips in the legend. */
  readonly legend?: string;
  /** Samples along the body and rays, for puzzles with thin pieces. */
  readonly fine?: boolean;
}
