import type { Vec3 } from '../puzzle/vec';

/**
 * LanLan Gear Megaminx: the Gear Cube mechanism in a regular dodecahedron. The inscribed cube is
 * [-1, 1]³, so the dodecahedron has the vertices (±1, ±1, ±1), (0, ±1/φ, ±φ) and their cyclic
 * permutations, and each turning axis comes out through the middle of a dodecahedron edge.
 */
export const PHI = (1 + Math.sqrt(5)) / 2;

/** Distance of the dodecahedron faces from the centre. */
export const FACE_DIST = (PHI * PHI) / Math.hypot(1, PHI);

/**
 * Every cut is a cone through the centre, given by the tangent of its angle, so pieces that share no
 * direction can never overlap. Fitted to TheCubicle's solved photo (three faces, one camera) by
 * tools/gearmegaminx/fit_cuts.py.
 */
export const CUTS = {
  /** Six-tooth cog on each cube-edge axis: hub radius, tooth length from the axis, tooth width (its end is round). */
  cogHub: 0.208,
  cogTip: 0.312, // fit 0.309
  cogTooth: 0.1065,
  /** Twenty-tooth ring round each turning axis: tooth tip and valley, tooth and valley width as shares of 18°. */
  ringTip: 0.2547,
  ringRoot: 0.3725,
  ringTipFrac: 0.302,
  ringRootFrac: 0.492,
  /** Half-width of the square centre and of the edge base. */
  centreHalf: 0.209,
  baseHalf: 0.232,
  /** Round pocket of the edge base in which the cog spins. */
  pocket: 0.339,
} as const;

/** Radii of the hidden inside: core ball, the plate of the edge base under its cog, and the cog's underside. */
export const INSIDE = { core: 0.985, pieceMin: 1.0, plateMax: 1.12, cogMin: 1.135 } as const;

/** Chamfer of the dodecahedron edges, measured in the face, and the drop of its corners. */
export const BEVEL = { edge: 0.021, vertex: 0.03 } as const;

export const STICKER = {
  /** Black border between the sticker and the edge of the plastic, the same on every side (fit 0.032). */
  margin: 0.032,
  /** Rounding of the sticker corners (fit 0.041; a little less, so the bar of the bracket sticker, 0.14 wide, stays whole). */
  radius: 0.034,
  lift: 0.0025,
} as const;

export interface DodecaFace {
  readonly color: string;
  readonly name: string;
  readonly normal: Vec3;
}

/**
 * Colours of the current production run, read off kewbz.co.uk's photos: white|yellow, red|green,
 * lime|pink, violet|sky and grey|orange share an axis edge; lilac is the twelfth colour, by elimination.
 */
export const DODECA_FACES: readonly DodecaFace[] = (
  [
    ['white', '#f4f4f1', [1, 0, PHI]],
    ['yellow', '#f7e11c', [-1, 0, PHI]],
    ['blue', '#1f5fd0', [0, PHI, 1]],
    ['violet', '#5f2d91', [0, -PHI, 1]],
    ['red', '#d1202f', [PHI, 1, 0]],
    ['green', '#149150', [PHI, -1, 0]],
    ['lime', '#86d62c', [-PHI, 1, 0]],
    ['pink', '#ff6fc0', [-PHI, -1, 0]],
    ['lilac', '#c79be6', [0, PHI, -1]],
    ['sky', '#2ba6ee', [0, -PHI, -1]],
    ['orange', '#ff7420', [1, 0, -PHI]],
    ['grey', '#9b9ea3', [-1, 0, -PHI]],
  ] as const
).map(([name, color, n]) => {
  const l = Math.hypot(1, PHI);
  return { name, color, normal: [n[0] / l, n[1] / l, n[2] / l] as Vec3 };
});

export const TIMING = { moveMs: 520, scrambleMoveMs: 150 } as const;
