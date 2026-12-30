/** What describes one of these puzzles: its solid, what turns, its colours and its looks. */

import type { Vec3 } from '../puzzle/vec';
import type { Axis } from './frame';
import type { ArtKind } from './render/art';
import type { Solid, Surface } from './solid';

/** Axes of one kind, all cut alike. */
export interface Family {
  /** What the player sees there: a corner, a face, an edge, a disc. */
  readonly label: string;
  readonly plural: string;
  readonly axes: readonly Axis[];
  /** The cuts of each axis, outermost first. */
  readonly cuts: readonly Surface[];
  /** A turn by a whole 1/order puts every cut back in line. 1: no turn but a full one does. */
  readonly order: number;
  /** With two cuts, the inner layer turns alone (`band`) or takes the outer one along (`deep`). */
  readonly inner?: 'band' | 'deep';
  /** Names of the layers in the panel. */
  readonly layerNames?: readonly string[];
}

/**
 * Extra cuts inside a turning part: where the cuts of its neighbours go when it is turned by `angles`. Pieces that
 * would otherwise block are parted there.
 */
export interface Split {
  readonly family: number;
  readonly layer: number;
  readonly angles: readonly number[];
  /** Only the cuts of axes at this cosine from the turning one, or all. */
  readonly cos?: number;
  /** Only the cuts that two turning parts make alike, and only where the two overlap. */
  readonly shared?: boolean;
  /** Only the cuts of this family. */
  readonly of?: number;
}

/**
 * Parts cut into more sectors than the puzzle has room for (Rhombic Tuttminx 66): inside each part of `family` the cuts of
 * `cuts` stand `order` times round, one of them in line with a neighbour. Which one, `lined` says for the solved puzzle.
 */
export interface Rings {
  readonly family: number;
  readonly cuts: number;
  readonly order: number;
  /** For an axis of `family`, the axis of `cuts` its ring is in line with. The same for every rotation that keeps these pairs. */
  readonly lined: (a: Vec3) => Vec3;
}

/**
 * Parts that each carry a ring of cuts of their own, `order` times round, although their neighbours stand only three times round
 * them (Icosahedron Chaotic and 77). Where two such parts overlap only one ring can go on: whose, `owner` says for the solved
 * puzzle. The other part then has pieces of a strange cut in it, and those keep some neighbours from turning.
 */
export interface Petals {
  readonly family: number;
  readonly order: number;
  /** For an axis of `family`, the neighbour its ring is in line with. */
  readonly lined: (a: Vec3) => Vec3;
  /** Of two overlapping parts, whether the first one's ring goes on. */
  readonly owner: (a: Vec3, b: Vec3) => boolean;
  /** Everything in such a part has the colour of its middle, whatever field it reaches into. */
  readonly whole?: boolean;
  /** A turn stops only where all neighbours can turn, as the maker asks. Otherwise one that can is enough. */
  readonly strict?: boolean;
  /** The rule in a sentence or two, for the panel. */
  readonly hint: string;
}

/** Stickers of a ball that are not whole, or drawn (render/art.ts). */
export type Art = 'rim' | 'star' | ArtKind;
export interface Frames {
  /** The width of the rim. */
  readonly rim: number;
  /** Whether a piece's sticker is one: from the number of axes of each family whose part it is in, and its colour field. */
  readonly on: (within: readonly number[], field: number) => Art | null;
  /** Round spots of bare plastic at these places, and how large, in radians. */
  readonly spots?: { readonly at: readonly Vec3[]; readonly r: number };
}

export interface Look {
  /** Millimetres of the real puzzle per unit of the model. */
  readonly mm: number;
  /** Plastic between the edge of a piece and its sticker, in units. */
  readonly border: number;
  /** Radius of a sticker's corners, in units. */
  readonly corner: number;
  readonly plastic: number;
  /** Height of a sticker above the plastic, in units. */
  readonly lift: number;
  /** How round the solid's own edges are, in units. */
  readonly ridge: number;
}

/**
 * Corner pieces drawn out over the small pieces round them: a thin cap out to a plane square to the corner's axis. The
 * pieces below lie wholly under the cap, so they carry no stickers and are cut down to its underside.
 */
export interface Overhang {
  /** Distance of that plane from the middle. */
  readonly plane: number;
  /** The cap is the outer part of the solid, from this share of its size. */
  readonly from: number;
}

/** A plain ball in place of every corner's stickers. */
export interface Knob {
  readonly r: number;
  /** Distance of its middle from the puzzle's. */
  readonly at: number;
  readonly color?: number;
}

/** Openings: the middle pieces of these families' axes are missing, and the inside is a hollow shell one can look through. */
export interface Open {
  readonly families: readonly number[];
  /** Inner radius of the shell; its outer radius is the core. */
  readonly inner: number;
  /** Families whose middle pieces are there, but bare. */
  readonly plain?: readonly number[];
}

/** A raised star to turn a face by: five blunt tips towards the hexagons, hollow sides between them. In units from its middle. */
export interface Grip {
  readonly family: number;
  readonly tip: number;
  readonly notch: number;
  readonly height: number;
  readonly corner: number;
}

/** One kind of flower (Wandering Tuttminx): lengths in units, from the middle of its face. */
export interface FlowerSize {
  readonly hub: number;
  readonly knob: number;
  readonly height: number;
  /** Half the width of a petal. */
  readonly petal: number;
  /** Tips of the coloured petals, which point at the sides of the face, and of the black ones, which point at its corners. */
  readonly tip: number;
  readonly black: number;
  readonly pointed: boolean;
  /** Length of a petal's sticker. */
  readonly label: number;
}

/** A gear shaped like a flower on every face, driven by pins on the corner pieces, which also carry a mushroom each. */
export interface Flowers {
  /** By family. */
  readonly sizes: readonly FlowerSize[];
  readonly cap: { readonly r: number; readonly stem: number; readonly height: number; readonly pins: number };
}

/**
 * Corner pieces of a football with outlines traced off a photo, and nothing else on the puzzle: no edges, no middles.
 * Loops are in units from the middle of the face, y towards the corner, seen from outside.
 */
export interface TracedOutlines {
  /** The sticker on a hexagon with the pentagon on its left; the other one is its mirror image. */
  readonly bird: ReadonlyArray<readonly [number, number]>;
  readonly eye: { readonly x: number; readonly y: number; readonly r: number };
  readonly claws: readonly ReadonlyArray<readonly [number, number]>[];
  /** The slits between the pieces on a pentagon: where they start, and half their greatest width. */
  readonly slit: { readonly inner: number; readonly wide: number };
}

export interface PuzzleSpec {
  readonly id: string;
  readonly name: string;
  /** Small print under the title: maker, year, size. */
  readonly meta: string;
  readonly kind: string;
  readonly about: string;
  readonly solid: Solid;
  readonly families: readonly Family[];
  readonly splits?: readonly Split[];
  /** Turns can stop where cuts line up again part-way, and the puzzle changes shape. */
  readonly jumbles: boolean;
  readonly overhang?: Overhang;
  readonly knob?: Knob;
  readonly open?: Open;
  readonly grip?: Grip;
  readonly flowers?: Flowers;
  readonly traced?: TracedOutlines;
  readonly rings?: Rings;
  readonly petals?: Petals;
  readonly frames?: Frames;
  /** How many stickers there are, where a piece has several of one colour. */
  readonly stickers?: number;
  /** The part inside this radius never shows. */
  readonly core: number;
  readonly colors: readonly number[];
  /** The colour of a sticker from its face and its middle. Default: one colour a face. */
  readonly colorOf?: (face: number, at: Vec3) => number;
  readonly look: Look;
  readonly scramble: {
    /** Turns that keep the shape. With `rings`: edge turns, each after the parts at its two ends have been lined up. */
    readonly mix: number;
    /**
     * Short sequences that cycle a few pieces and end in shape, played at random places all over the puzzle (`rounds` of
     * them, with `mix` turns spread between): for puzzles that jumbling alone would mix too slowly.
     */
    readonly algorithms?: readonly string[];
    readonly rounds?: number;
    /** Pairs of shapes that only an extra cut parts: the algorithms go where most such pairs still turn as one. */
    readonly parts?: readonly (readonly [number, number])[];
    readonly jumble?: number;
    readonly jumbleMin?: number;
    readonly minFree?: number;
  };
  /** Grid steps from the middle to the rim of a face when looking for pieces; more for smaller pieces. */
  readonly grid?: number;
}
