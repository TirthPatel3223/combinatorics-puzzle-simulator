/**
 * Timur Gear Skewb ("Skewb des Soleils"): every number of the model. Unit of length: half an edge of the cube
 * (25.5 mm on the real puzzle, whose edges are 51 mm long). Sources and fits: docs/timur-gear-skewb.md.
 */
export const EDGE_MM = 51;
export const MM = 2 / EDGE_MM;
export const PUZZLE_NAME = 'Timur Gear Skewb';

/**
 * A gear is the cone from the puzzle's centre over an outline: a disc with equal teeth and a fillet where they meet. A
 * tooth starts `neck` wide, swells to `belly` and closes to a rounded tip: half width belly * (1 - s²)^blunt.
 * Fitted (tools/timur-gear-skewb/fit_face.py) to the stickers of solved faces from two videos at once.
 */
export interface GearShape {
  readonly teeth: number;
  /** Radius of the disc. */
  readonly root: number;
  readonly fillet: number;
  /** [distance from the axis, half width] where the tooth is narrowest and widest. */
  readonly neck: readonly [number, number];
  readonly belly: readonly [number, number];
  readonly tip: number;
  readonly blunt: number;
  /** Direction of the first tooth, degrees. */
  readonly phase: number;
}
/** The sun, in the plane of its face; one ray points along the x axis. */
export const SUN: GearShape = { teeth: 8, root: 0.4396, fillet: 0.0566, neck: [0.4665, 0.0986], belly: [0.5654, 0.1247], tip: 0.8267, blunt: 0.6835, phase: 0 };
/** The gear of a pronged corner, in the plane at distance 1 along the cube's diagonal; the x axis leans towards a face. */
export const PRONGED: GearShape = { teeth: 6, root: 0.2716, fillet: 0.0438, neck: [0.2939, 0.0642], belly: [0.3785, 0.0921], tip: 0.5775, blunt: 0.5452, phase: 30 };

/** Taken off the outlines above on every side, so that no tooth touches another anywhere in a turn. */
export const GEAR_PLAY = 0.005;

/** Steps of the pronged gears are 60°, of the suns 45°. */
export const PRONGED_STEP = (2 * Math.PI) / PRONGED.teeth;
export const SUN_STEP = (2 * Math.PI) / SUN.teeth;
/** Teeth that roll past in a third of a turn. */
export const TEETH_PER_TURN = 5;

/** Plastic border around the stickers of the gears, of the tall corners, of the edge tabs and of the blocks. */
export const MARGIN = { gear: 0.0484, cap: 0.045, tab: 0.037, block: 0.037 } as const;
/** Radius of a sticker's corners. */
export const STICKER_RADIUS = { gear: 0.012, cap: 0.024, tab: 0.02, block: 0.01 } as const;

/** Tall corner: its three sides meet a face in the line |x| + |y| = 2 - leg. */
export const CAP_LEG = 0.437;
/** Sticker of an edge tab on a face whose tall corner is top left: corner points (x, y up), before rounding. */
export const TAB_STICKER = [[-0.242, 0.963], [-0.209, 0.834], [-0.08, 0.963]] as const;
/** Block on a face's diagonal: distance of its middle from the face's centre, half length along the diagonal, half width. */
export const BLOCK = { at: 0.917, half: 0.0755, width: 0.079 } as const;

/** What lies under the gears, judged from the photos of the parts. Radii of balls about the centre. */
export const INSIDE = {
  core: 0.69,
  shell: [0.705, 0.82],
  /** The posts of tabs and blocks lean over the shells of other pieces from here up. */
  over: 0.845,
  /** Underside of the pronged gears. */
  prongedFloor: 0.855,
  /** Underside of the suns and top of their carriers: heights over the centre. */
  sunFloor: 0.75,
  sunSeat: 0.733,
  /** Half angle of the four cones about the pronged corners that divide the shells. */
  layerAngle: 86.5,
  gapMm: 0.35,
  /** Half width of the arm that carries a block. */
  arm: 0.062,
} as const;

export const LOOK = { bodyColor: 0x121214, roundMm: 1, roundInnerMm: 0.6, roundPostMm: { tall: 1.7, tab: 1.1, block: 0.9 }, stickerLiftMm: 0.08 } as const;
/** Red top, green left, yellow right, as on the photos of the black one. */
export const COLORS = { U: 0xe5342b, D: 0xff8008, F: 0x12a150, B: 0x35a3ee, R: 0xffe01a, L: 0xf4f5f2 } as const;
/** Size on screen: a [-1, 1] cube is drawn as it is. */
export const SCENE_SCALE = 1;

export const TIMING = { moveMs: 900, fastMoveMs: 480, spinMs: 420, scrambleMoveMs: 260 } as const;
export const SCRAMBLE_LENGTH = 24;
