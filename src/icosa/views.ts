import { type Vec3, cross, dot, normalize } from '../puzzle/vec';
import type { ViewPreset } from '../render/scene';
import { E, F } from './frame';
import type { View } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** Looking straight down direction d, with `up` upwards on the screen. */
const straight = (d: Vec3, up: Vec3): ViewPreset => {
  const x = normalize(cross(up, d));
  return { rows: [[...x], [...cross(d, x)], [...d]], azimuth: 0, elevation: 0 };
};
const front = (list: readonly { readonly a: Vec3 }[]) => list.reduce((p, q) => (dot(q.a, [0.05, 0.35, 0.94]) > dot(p.a, [0.05, 0.35, 0.94]) ? q : p)).a;

/** Exactly three views, as on every puzzle: at a corner from a little to the side, straight at a face, straight at an edge. */
export const VIEWS: Readonly<Record<View, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 14, elevation: 16 },
  face: straight(front(F), [0, 1, 0]),
  edge: straight(front(E), [0, 1, 0]),
};
