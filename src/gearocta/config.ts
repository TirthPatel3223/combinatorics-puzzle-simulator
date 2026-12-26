/**
 * Timur Corner-Turning Gear Octahedron: every number of the model. Unit of length: the distance from the
 * centre to a corner of the octahedron (53.9 mm on the real puzzle, whose edges are 3 inches long).
 */
export const CORNER_MM = 76.2 / Math.SQRT2;
export const MM = 1 / CORNER_MM;
/** Distance from the centre to a corner on screen (a [-1, 1] cube has 1.73). */
export const VIEW_RADIUS = 1.73;

/**
 * A gear is the cone from the puzzle's centre over an outline: a disc plus eight equal elliptical teeth with a
 * fillet between them, drawn in the plane at distance 1 along the gear's own axis. Fitted (tools/gearocta/slop.py,
 * Nelder-Mead) to the sticker masks of six photographed faces from three independent sources at once.
 */
export interface GearShape {
  /** Radius of the disc between the teeth. */
  readonly root: number;
  /** A tooth is an ellipse from `inner` to `tip` along its axis, with half width `half`. */
  readonly tip: number;
  readonly half: number;
  readonly inner: number;
  /** Radius of the fillet where a tooth meets the disc. */
  readonly fillet: number;
  /** Direction of the first tooth, degrees. */
  readonly phase: number;
}
/** Corner gear: x axis towards a neighbouring edge piece, so gaps face the edges. */
export const CORNER_GEAR: GearShape = { root: 0.2921, tip: 0.4968, half: 0.0648, inner: 0.2578, fillet: 0.0168, phase: 22.5 };
/** Edge gear: x axis along the edge of the octahedron, so two teeth point at the corners. */
export const EDGE_GEAR: GearShape = { root: 0.2799, tip: 0.4923, half: 0.0646, inner: 0.1994, fillet: 0.0201, phase: 0 };

/**
 * Plastic border around every sticker, in the face plane (0.82 mm), fitted with the outlines. The one exception are the
 * necks of a corner sticker's teeth: on the photos those teeth are full ellipses that meet the sticker's disc at sharp
 * notches, while the plastic below has rounded valleys. NOTCH is that outline (fitted by itself, then widened by 0.3 mm
 * so that it only cuts at the necks).
 */
export const STICKER_MARGIN = 0.0153;
export const NOTCH: GearShape = { root: 0.2741, tip: 0.48, half: 0.0485, inner: 0.2621, fillet: 0.002, phase: 22.5 };
export const STICKER_RADIUS = 0.006;
/** The raised triangle of a face piece, as a fraction of the whole face. Fitted with the outlines. */
export const FACE_TRIANGLE = 0.1173;

export const TEETH = 8;
/** A quarter turn spins an edge gear by 5/8 of a turn against the layer and the corner gear by 5/8 the other way (7/8 in all). */
export const SPIN_TEETH = 5;

/**
 * The pointers: four on every corner piece's carrier, one towards each face. They stay still while the
 * corner's gear spins, and stand in the ring of teeth the edge gears roll on. Place and height were triangulated from
 * three photos. The outline (distance from the face centre towards the corner, half width; in the plane at distance 1
 * along the face's axis) is the room the passing gears leave (tools/gearocta/pointer_room.py) less about 1 degree,
 * and agrees with the blunt-ended spearheads on Storer's photo of a turn.
 */
export const POINTER = { outline: [[0.283, 0.036], [0.297, 0.054], [0.385, 0.052], [0.478, 0.008]], height: 0.56 } as const;

/** What lies under the gears (depths judged from the photos). */
export const INSIDE = {
  /** Underside of the gears: a ball about the centre. */
  gearFloor: 0.455,
  /** Top of the carriers and of the face pieces' plates. */
  floor: 0.44,
  floorBottom: 0.3,
  core: 0.292,
  /** Half angle of the cones that split the carriers into 3x3x3 layers (halfway between edge and corner gears). */
  layerAngle: 67.5,
  gapMm: 0.35,
  /** The foot of the raised triangle: circumradius and height above the centre, along the face's axis. */
  foot: [0.2, 0.478],
  shoulder: [0.0958, 0.53],
  /** Nothing of a face piece may reach nearer than this (degrees) to the teeth that sweep past it, */
  sweep: 1,
  /** nor further than this from its own three corners: it passes the pointers of the next layer, which begin at 61.75. */
  reach: 61,
} as const;

export const LOOK = {
  bodyColor: 0x141416,
  roundMm: 0.6,
  roundInnerMm: 0.3,
  stickerLiftMm: 0.1,
} as const;

export const TIMING = { moveMs: 620, fastMoveMs: 330, scrambleMoveMs: 190 } as const;
/** Quarter turns are counted 1 to 4 either way; eight of them are the identity. */
export const SCRAMBLE_LENGTH = 30;
