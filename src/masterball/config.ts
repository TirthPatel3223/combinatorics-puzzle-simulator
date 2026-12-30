import type { LookFrom } from '../assorted/spec';

/** Everything that was measured or chosen, and how: docs/masterball.md. The ball has radius 1; the real one is 80 mm across. */
export const GEOMETRY = {
  /** Latitude of the cut between a cap and the band beside it, degrees. Fitted to the photos (tools/masterball/fit.py). */
  capLatitude: 45,
  /** Half the gap between two pieces. */
  gap: 0.0025,
  /** Radius of the rounded edges. */
  edge: 0.011,
  /** Half the width of the blunt tip of a cap piece. All eight together leave the small hole at the pole. */
  tip: 0.0025,
  /** How far in the pieces reach, and the inner ball, which closes the grooves so that nobody looks through one at the rim. */
  inner: 0.9,
  core: 0.983,
} as const;

/** The eight segments, anticlockwise seen from above, from the front seam on: what the photos of two balls show. */
export const COLORS = [
  { name: 'yellow', hex: '#f3dc1f' },
  { name: 'light green', hex: '#3fbf3f' },
  { name: 'dark green', hex: '#0b8a45' },
  { name: 'light blue', hex: '#1fb4dc' },
  { name: 'dark blue', hex: '#1f49c9' },
  { name: 'violet', hex: '#b52fa6' },
  { name: 'red', hex: '#e02424' },
  { name: 'orange', hex: '#f07a1a' },
] as const;

const azimuth = (degrees: number, up = 0): [number, number, number] => {
  const [a, e] = [(degrees * Math.PI) / 180, (up * Math.PI) / 180];
  return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
};

/** Corner: a crossing of the cap's cut towards the viewer. Face-on: the pole. Edge: a seam from pole to pole, straight from the side. */
export const VIEWS: Readonly<Record<'corner' | 'face' | 'edge', LookFrom>> = {
  corner: { dir: azimuth(0, 36), up: [0, 1, 0] },
  face: { dir: [0, 1, 0], up: [0, 0, -1] },
  edge: { dir: azimuth(0), up: [0, 1, 0] },
};

export const TIMING = { turnMs: 420, scrambleMs: 240 } as const;

export const INFO = {
  id: 'masterball',
  name: 'Masterball',
  kind: 'Ball puzzle',
  meta: 'Géza Gyovai · Rainbow, or Geomaster · 1992',
  example: "A N B' n2 C S'",
  clickHint: 'Click the middle of a piece to turn its layer clockwise, or a piece beside a seam to flip that half of the ball',
  legend:
    "<code>N</code> <code>n</code> <code>s</code> <code>S</code> = the four layers from the top down, 45° clockwise: the upper two seen from above, the lower two from below. <code>'</code> = anticlockwise. <code>A</code> to <code>H</code> = half the ball flips over: <code>A</code> turns the four segments to the right of the front seam, <code>B</code> those one place further round, and so on. <code>(…) x 3</code> repeats.",
  about:
    'Eight segments in four layers, 32 pieces. Every layer turns in steps of 45°, and along each of the eight seams half the ball flips over. The two pieces of one colour in a pair of layers are alike, and the ball counts as solved whichever pole is up.',
} as const;
