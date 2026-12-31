/** What describes one puzzle: its body, its cuts, what turns, and its looks. The mechanism's centre is the origin; +y is up, +z the front. */

import type { Mat3, Vec3 } from '../puzzle/vec';
import type { Carry } from './carry';
import type { AssortedId } from './ids';
import type { Surf } from './surface';

/** Beyond a cut (1, outside the surface) or before it (-1). */
export type Side = 1 | -1;

export interface Face {
  readonly s: Surf;
  /** Index into the spec's colours. */
  readonly color: number;
  /** A face of the parts inside the shell (see Spec.shell). */
  readonly inner?: boolean;
  /** The body is the union of its parts, each convex and bounded by the faces with its number. */
  readonly part?: number;
  /** Lies in the plane of the face with that index, which belongs to another part: a sticker runs on over both. */
  readonly same?: number;
  /** On every face of a part that only stands on the others: their stickers need not keep away from it. */
  readonly loose?: boolean;
  /** Plain plastic. */
  readonly bare?: boolean;
  /** What else its stickers stay clear of, and how small they may be. */
  readonly trim?: ReadonlyArray<readonly [s: Surf, side: Side]>;
  readonly least?: number;
}

/** A cut. It exists only where every `within` holds: on that side of the cut with that index. */
export interface Cut {
  readonly s: Surf;
  readonly within?: ReadonlyArray<readonly [cut: number, side: Side]>;
  /** Or only where this holds; the edges of that region must be cuts themselves. */
  readonly where?: (p: Vec3) => boolean;
  /** Hollows a piece from behind and nowhere reaches its outside: stickers do not mind it. */
  readonly behind?: boolean;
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
  /** Near the centre, where the mechanism decides what is in the layer, if that is not the region itself. */
  readonly hold?: ReadonlyArray<readonly [s: Surf, side: Side]>;
  /** A plain turn; 0 where a layer only has stops. */
  readonly degrees: number;
  /** The middle of a piece alone tells whether it is in the layer: its ends may reach beyond it. */
  readonly middle?: boolean;
  /** A layer in the middle: it is named from one side only. */
  readonly slice?: boolean;
  /** What a scramble counts it among, if not its group: seldom free layers get their turn too. */
  readonly among?: string;
  /** Stops only where all of another layer is in line, not just the part that turned. */
  readonly meets?: boolean;
  /** A click on a piece in several layers turns the one with the highest rank. */
  readonly rank: number;
  /** Hidden gears: another layer goes along, `ratio` times as far about its own axis. */
  readonly drags?: { readonly axis: Vec3; readonly region: Grip['region']; readonly ratio: number };
  /** Plain turns until everything is back, if not 360° / degrees. */
  readonly cycle?: number;
}
/** Plain turns until a layer and all that goes along is back. */
export const cycleOf = (g: Pick<Grip, 'degrees' | 'cycle'>): number => g.cycle ?? Math.round(360 / g.degrees);

export interface Look {
  readonly plastic: string;
  /** From a groove or an edge to the sticker; on a stickerless puzzle 0. */
  readonly border: number;
  /** The same beside a hole, if it is not `border`. */
  readonly brim?: number;
  /** Radius of the stickers' corners. */
  readonly corner: number;
  /** The borders on flat faces are measured along the face: for cuts that bend sharply. */
  readonly flat?: boolean;
  /** Radius of the rounded edges, outside and between pieces. */
  readonly round: number;
  /** How far apart the profiles of a rounded edge lie, if not 0.08: less where cuts bend tightly. */
  readonly along?: number;
  /** Radius of the ridges between two faces of the body, if it is not `round`. */
  readonly ridge?: number;
  /** Radius of the edges that run inwards. */
  readonly inner?: number;
  /** The rounding of an edge ends where the edge does, if the piece goes on there: at the inside corners of an opening. */
  readonly stops?: boolean;
  /** No stickers: the outsides of the pieces are plastic in the face's colour. */
  readonly skin?: 'paint';
  /** With a painted skin: the colours of the outside run all the way through a piece, as in a stickerless puzzle, and the ball in the middle has them too unless only the 'pieces' do. */
  readonly through?: boolean | 'pieces';
  /** With a painted skin on a body of several parts: small steps where the parts meet askew, and no colour from their bare faces. */
  readonly parted?: boolean;
  /** With `through`: the plastic nearer than this to the upright axis has the colour of the top. */
  readonly shaft?: number;
  /** A shaft of radius r up to the height y either way that stands in the holes and turns with the halves of the middle layer. */
  readonly pin?: { readonly r: number; readonly y: number };
  /** Radius of the edges between a level cut and an upright one, if it is not `inner`. */
  readonly foot?: number;
  /** Shiny metal instead of plastic. */
  readonly metal?: boolean;
  /** With a painted skin: colours that run into each other over the height of the solved puzzle, from the lowest up, instead of the faces' own. */
  readonly fade?: ReadonlyArray<readonly [height: number, color: string]>;
  /** Radius of the upright edges at a hole, if it is not `inner`. */
  readonly tip?: number;
  /** Black with silver stickers cut to the plastic of each piece: the look of every mirror and ghost (src/render/silver.ts). */
  readonly silver?: true;
}

export interface LookFrom {
  readonly dir: Vec3;
  readonly up: Vec3;
}

/** A part of a face with a colour of its own, where lines that are no cuts part the stickers. */
export interface InkCell {
  readonly face: number;
  /** Index into the spec's colours; without it the face's own colour, and then the cells must be alike under the whole group. */
  readonly color?: number;
  readonly sides: ReadonlyArray<readonly [s: Surf, side: Side]>;
  /** What its sticker is drawn within, if that is not `sides`: colours printed on one sticker meet without a border. */
  readonly drawn?: ReadonlyArray<readonly [s: Surf, side: Side]>;
  /** Printed on the sticker of another cell: how many layers higher. */
  readonly level?: number;
  /** What its finished sticker is cut off at, with no border and sharp corners: only flat surfaces on flat faces. */
  readonly crop?: ReadonlyArray<readonly [s: Surf, side: Side]>;
  /** Radius of its corners, if it is not the look's. */
  readonly corner?: number;
  /** An outline of its own, on the outside and anticlockwise seen from there, whatever the cuts would leave. */
  readonly traced?: readonly Vec3[];
  /** Only a rim this wide: the plastic shows in its middle. */
  readonly ring?: number;
}

/** Something printed or cut into a sticker: a round-ended bar (half its length along `dir`), a disc or a polygon. */
export interface Mark {
  /** On the outside of the body. */
  readonly at: Vec3;
  readonly dir: Vec3;
  readonly half: number;
  readonly r: number;
  /** Index into the spec's colours; -1 for the plastic. */
  readonly color: number;
  /** Nearer the eye than the marks before it. */
  readonly level?: number;
  /** Instead of the bar: a convex outline, anticlockwise, in (along `dir`, along `up`) from `at`. */
  readonly poly?: ReadonlyArray<readonly [number, number]>;
  /** With `poly`: square to `dir`, so that dir × up points outwards. */
  readonly up?: Vec3;
  /** On the part in the middle, wherever `at` is. */
  readonly core?: boolean;
}

/** Pieces that hinder some layers, whatever the cuts say. */
export interface Bonds {
  /** Where they are when solved: the direction of each. */
  readonly at: readonly Vec3[];
  /** Whether a layer is blocked that holds `n` of them. */
  readonly blocks: (grip: Grip, n: number) => boolean;
  /** What holds the layer then, for the message. */
  readonly by?: string;
}

/** A thin closed plate, two grids of points of the same size on top of each other, coloured by where a point is. */
export interface Leaf {
  readonly top: ReadonlyArray<readonly Vec3[]>;
  readonly under: ReadonlyArray<readonly Vec3[]>;
  readonly color: (p: Vec3) => number;
}

/** A sculpted outside, cut by the three middle planes only: a height and a colour for every direction (render/sculpt.ts). */
export interface Sculpt {
  /** Become the spec's colours. */
  readonly colors: readonly string[];
  /** So many of them, from the first on, are one colour from light to dark. */
  readonly shades: number;
  readonly at: (d: Vec3) => { readonly r: number; readonly color: number };
  /** Steps of the grid along a sixth of a great circle; plain shells need few. */
  readonly steps: number;
  /** What lies on the shell and is cut along with it. */
  readonly leaves?: readonly Leaf[];
  /** Round bars, each on the corner it lies in. */
  readonly tubes: ReadonlyArray<{ readonly path: readonly Vec3[]; readonly r: readonly number[]; readonly color: number }>;
  /** The colour of the walls between the pieces. */
  readonly wall: number;
  /** The radius the stage makes room for: the stem stands out of the ball. */
  readonly reach: number;
}

export interface Spec {
  readonly id: AssortedId;
  readonly name: string;
  readonly kind: string;
  readonly meta: string;
  readonly about: string;
  readonly body: readonly Face[];
  /** Hollows: nothing is inside these surfaces. */
  readonly holes?: readonly Surf[];
  /** What lies in the hollows shows too, down to this share of the way from the middle to the outside, and belongs to the face it is seen through. */
  readonly sunken?: number;
  /** Small sharp-edged holes, each in one piece, of the inner parts if `inner`: `at` is a point in it. They are cut last, clear of every sticker. */
  readonly windows?: ReadonlyArray<{ readonly s: Surf; readonly at: Vec3; readonly inner?: boolean }>;
  readonly colors: readonly string[];
  readonly cuts: readonly Cut[];
  readonly grips: readonly Grip[];
  /** Rotations that take the uncoloured solid and its cuts to themselves. */
  readonly group: readonly Mat3[];
  readonly look: Look;
  readonly views: Readonly<Record<'corner' | 'face' | 'edge', LookFrom>>;
  readonly ink?: readonly InkCell[];
  /** Pieces of coloured plastic all through: the colour of the piece a point of the outside belongs to. */
  readonly dye?: (p: Vec3) => number;
  /** Drawn instead of the body, which still decides what turns; `dye` then only tells the places apart. */
  readonly sculpt?: Sculpt;
  /** Cuts of which a part inside all is no piece but the mechanism, seen through the slits: `depth` below the surface, in its own colour. */
  readonly star?: { readonly cuts: readonly number[]; readonly depth: number; readonly color: string };
  readonly marks?: readonly Mark[];
  /** One body inside another: outside this surface the first faces of the body bound the parts, inside it those marked `inner`. */
  readonly shell?: Surf;
  /** Which points of a piece decide what holds it; else all of them. */
  readonly hub?: (p: Vec3) => boolean;
  /** The body is flat, and so are all cuts but round parts of joins: pieces those do not cut have exact corners, not sampled ones. */
  readonly exact?: boolean;
  /** Pieces sit in places all alike to the mechanism: only the direction of a piece's middle counts. */
  readonly slots?: boolean;
  readonly bonds?: Bonds;
  /**
   * The regular puzzle under the extensions of a mirror puzzle: its cuts are ours, in the same order. The piece on the same side of
   * all of them, not the uneven outside, decides what is in a layer (Grip.hold is then a region of that puzzle). `group`: its rotations,
   * if they are not ours.
   */
  readonly under?: Pick<Spec, 'body' | 'cuts'> & Partial<Pick<Spec, 'group'>>;
  /** One corner holds the mechanism, and what turns with a half depends on where it is. */
  readonly carry?: Carry;
  /** Parts no face shows move too, and show while a layer turns: all of them, or those with their middle where this says. */
  readonly hidden?: boolean | ((center: Vec3) => boolean);
  /** Those parts never stand in the way of a turn: the real ones are hollowed. */
  readonly yields?: boolean;
  /** Pieces may show no more than a tip on a side: it still gets its sticker. */
  readonly tips?: boolean;
  /** Cells that show less than this share of the outside are left out: the real pieces end before them. */
  readonly crumb?: number;
  /** Where the cuts leave specks that belong to no piece: points there are not looked at. */
  readonly specks?: (p: Vec3) => boolean;
  /** Parts of the outside the real pieces do not reach: cells there are left out. */
  readonly empty?: (p: Vec3) => boolean;
  /** The middle of the body, where that is not where the layers turn about: what the layover adds to every point. */
  readonly offset?: Vec3;
  /** Turns every scramble starts with, where only they are possible at first. */
  readonly opening?: string;
  /** Plain turns keep the shape, but swap pieces that no rotation of the solid does. */
  readonly swaps?: boolean;
  /** A Square-1: the grip of this name turns half the puzzle over, where the cuts of all layers line up. */
  readonly slice?: string;
  /**
   * Six bars on the sides of a cube, each of two halves, that turn by 45 degrees and can run into each other (bars.ts). A half
   * lies along the ridge of a tetrahedron and ends `foot` of the way from the middle of a side to a tip.
   */
  readonly bars?: { readonly foot: number };
  /** The group of the layers whose pieces lie across the other cuts: a scramble turns them until their cuts line up with one of those, then turns that half. */
  readonly wheels?: string;
  /** The group of the sides of a Megaminx round a 2x2x2: a scramble searches for turns that part its split pieces (halving.ts). */
  readonly halving?: string;
  /** Draws a scramble of a puzzle with a `slice`: for every turn of the slice how many steps the other parts turn before it, in the order of the grips, and how many after the last. */
  readonly draw?: (rng: () => number) => { readonly rounds: readonly (readonly number[])[]; readonly end: readonly number[] };
  /** Some plain turns change the shape. */
  readonly shifts?: boolean;
  /** Not every layer is always free. */
  readonly bandaged?: boolean;
  /** Layers stop where cuts line up, not at fixed angles. */
  readonly jumbles?: boolean;
  /** Turns of a scramble; on a jumbling puzzle of its last stage; with a `slice` how often that turns, with `wheels` how often a half does. */
  readonly scramble: number;
  /** Some pieces easily come back home: of four scrambles the one that leaves the fewest there is played. */
  readonly spread?: boolean;
  /** Sequences that keep the shape and move pieces about: the first stage of a jumbling scramble, and how many of them. */
  readonly algorithms?: readonly string[];
  readonly rounds?: number;
  /** Instead of algorithms, where none keeps the shape: sequences that can be played wherever the puzzle is, `rounds` of them in a scramble. */
  readonly phrases?: readonly string[];
  /** Most turns of the jumbling walk at the end. */
  readonly walk?: number;
  /** An example for the algorithm field. */
  readonly example: string;
  /** What the names mean, under the algorithm field (HTML), where the text made from the grips would be hard to read. */
  readonly legend?: string;
}
