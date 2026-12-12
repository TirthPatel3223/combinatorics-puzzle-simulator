/**
 * Smooth piece outlines, fitted to traced photos by tools/discrete-pyraminx/fit_outlines.py. Do not edit by hand.
 *
 * Each outline is a triangle whose corners are cut back by a trim and replaced by a cubic Bezier curve (a
 * polynomial, smooth where it joins the straight sides). Lengths are fractions of a face's circumradius.
 * Wing: the local frame has x towards the tip of the wing's half edge and y towards the edge midpoint, origin at the face centre.
 * Cap: corners point at the three tips, circumradius CAP_R, centred on the face centre.
 */
export const WING_VERTS: readonly (readonly [number, number])[] = [[0.36963, 0.02150], [0.05583, 0.02150], [0.24908, 0.42305]];
export const WING_TRIMS: readonly number[] = [0.04490, 0.05614, 0.03386];
export const CAP_R = 0.11650;
export const CAP_TRIM = 0.05019;
/** Handle length of the corner curves, as a fraction of the trim; points per corner. */
export const CORNER_K = 0.55;
export const CORNER_SAMPLES = 10;
