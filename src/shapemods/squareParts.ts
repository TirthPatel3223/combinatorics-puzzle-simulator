/** Pieces of specs that the puzzles of the Square-1 family share. */

import { type Vec3, scale } from '../puzzle/vec';
import type { Cut, Face, Grip, Spec } from './spec';
import { type Surf, cylinder, plane } from './surface';

export const D = Math.PI / 180;
export const X: Vec3 = [1, 0, 0];
export const Y: Vec3 = [0, 1, 0];
export const Z: Vec3 = [0, 0, 1];
export const neg = (v: Vec3): Vec3 => scale(v, -1);
/** The direction at an azimuth from the front round to the right, and a height. */
export const look = (azimuth: number, elevation: number): Vec3 => [Math.sin(azimuth * D) * Math.cos(elevation * D), Math.sin(elevation * D), Math.cos(azimuth * D) * Math.cos(elevation * D)];

export const BOX_VIEWS: Spec['views'] = {
  corner: { dir: look(35, 24), up: Y },
  face: { dir: Z, up: Y },
  edge: { dir: look(0, 45), up: Y },
};

/** A box by its six distances: right, left, up, down, front, back. */
export const box = (d: readonly number[], colors: readonly number[] = [0, 0, 0, 0, 0, 0]): Face[] =>
  [X, neg(X), Y, neg(Y), Z, neg(Z)].map((n, i) => ({ s: plane(n, d[i]), color: colors[i] }));

/** The upright plane through the axis that runs at `a` degrees on the top view, counter-clockwise from the right. */
export const spoke = (a: number): Surf => plane([Math.sin(a * D), 0, Math.cos(a * D)]);

export const SLICE_GROUP = 'Slice';
export const LAYER_GROUP = 'Layers';
export const ODD_GROUP = 'Line up';

export const layerGrips = (h: number, degrees: number, up: Vec3 = Y): Grip[] => [
  { name: 'U', label: 'top layer', group: LAYER_GROUP, axis: up, region: [[plane(up, h), 1]], degrees, rank: 2 },
  { name: 'D', label: 'bottom layer', group: LAYER_GROUP, axis: neg(up), region: [[plane(up, -h), -1]], degrees, rank: 2 },
];
export const sliceGrip = (s: Surf): Grip => ({ name: '/', label: 'slice', group: SLICE_GROUP, axis: (s as { n: Vec3 }).n, region: [[s, 1]], degrees: 180, rank: 1 });
/** The odd angle turns the other half: the one that stands askew in the solved shape. */
export const oddSlice = (s: Surf, degrees: number): Grip => ({ ...sliceGrip(s), name: 's', label: `other half by ${degrees}°`, group: ODD_GROUP, axis: neg((s as { n: Vec3 }).n), region: [[s, -1]], degrees, odd: true, rank: 0 });

/** Two level cuts, spokes through the outer layers, and the slice through the middle one. The first two cuts are the level ones. */
export const squareCuts = (h: number, spokes: readonly number[], slice: number, below = spokes): Cut[] => [
  { s: plane(Y, h) },
  { s: plane(Y, -h) },
  ...spokes.map((a): Cut => ({ s: spoke(a), within: [[0, 1]] })),
  ...below.map((a): Cut => ({ s: spoke(a), within: [[1, -1]] })),
  { s: spoke(slice), within: [[0, -1], [1, 1]] },
];

/**
 * A circle of radius r through both outer layers, but not through the corners at the front left: those are one piece with their
 * wedges of the circle. For `squareCuts` with the four spokes of SQ1 in each layer, which come first.
 */
export const circleCuts = (r: number): Cut[] =>
  ([[0, 1, 2], [1, -1, 6]] as const).flatMap(([level, side, spokes]): Cut[] => {
    const s = cylinder([0, 0, 0], Y, r);
    // The corner lies beyond the first spoke and before the second.
    return [
      { s, within: [[level, side], [spokes, -1]] },
      { s, within: [[level, side], [spokes, 1], [spokes + 1, 1]] },
    ];
  });

export const circleGrips = (h: number, r: number, degrees: number): Grip[] =>
  layerGrips(h, degrees).map((g, i) => ({ ...g, name: g.name.toLowerCase(), label: i ? 'bottom circle' : 'top circle', region: [...g.region, [cylinder([0, 0, 0], Y, r), -1]], rank: 3 }));

export const SQ1 = [15, 75, 105, 165];
export const SQ2 = [15, 45, 75, 105, 135, 165];
