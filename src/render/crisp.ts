/**
 * How far the corners of a sticker are rounded: next to nothing, so that a pointed piece has a pointed sticker and the black
 * round it stays as wide at the corners as along the sides. A sharper corner needs a smaller rounding, because there the same
 * rounding takes away more; this share of the border suits them all.
 */
const SHARE = 0.3;

/** The rounding for stickers with this border, or `most` if that is less. */
export const crispCorner = (border: number, most = Infinity): number => Math.min(most, SHARE * border);

/** What rounds the edges of a piece, and how far its stickers keep from them. */
export interface EdgeLook {
  readonly border: number;
  /** The border of this sticker, if a small piece leaves it a narrower one. */
  readonly own?: number;
  /** Radius of the edges at a cut, and between two faces of the body if that differs. */
  readonly round: number;
  readonly ridge?: number;
  /** How far the rounding may reach into a face, if not usual: at cuts, and at ridges. */
  readonly reach?: number;
  readonly ridgeReach?: number;
  /** A slanting cut is rounded by so much less that the rounding reaches equally far on both sides. */
  readonly level?: boolean;
}

/** Half the gap between two pieces. */
const GAP = 0.003;
/** The rounding of an edge never reaches further into a face than this much of the border. */
const REACH = 0.62;
/** A sticker lies on the flat part of a face, this much of the border off the rounding. */
const CLEAR = 0.12;

/**
 * How much further than `border` a sticker has to keep from where two surfaces of a piece would meet, so that its border looks
 * the same as beside an edge at a right angle: one sees a piece end at the middle of its rounded edge, and a pointed edge loses
 * more by the rounding than a blunt one, of which it is less than 0. `turn` is the angle between the outward normals.
 */
export function edgeLoss({ border, own = border, round, ridge = round, reach = REACH * border, ridgeReach = reach, level }: EdgeLook, turn: number, isRidge = false): number {
  // Surfaces that run on into each other have no edge.
  if (turn < 0.2) return 0;
  const half = Math.tan(Math.min(turn, 2.8) / 2);
  const wanted = isRidge ? ridge : level ? round * Math.min(1.5, 1 / half) : round;
  const radius = Math.min(wanted, (isRidge ? ridgeReach : reach) / half);
  const flat = GAP / Math.max(0.3, Math.sin(turn)) + radius * half;
  return lossAt(flat, radius, turn, { border, own, round: Math.min(round, reach) });
}

/** The same where it is known how far from the edge the flat part of a face ends, and by what radius it is rounded from there. */
export function lossAt(flat: number, radius: number, turn: number, { border, own = border, round }: Pick<EdgeLook, 'border' | 'own' | 'round'>): number {
  const middle = flat - radius * Math.sin(Math.min(Math.PI / 4, turn / 2));
  const usual = GAP + round * (1 - Math.SQRT1_2);
  return Math.max(middle - usual, flat + CLEAR * own - own);
}

/** The angle between the outward normals, from a face's normal, a surface's, and the side of it the piece is on. */
export const turnOf = (cos: number, side: number): number => Math.acos(Math.max(-1, Math.min(1, -side * cos)));
