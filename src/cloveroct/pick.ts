/**
 * Which disc a click on a piece turns. A piece belongs to up to four discs; a click means the free one whose
 * axis is nearest to the point clicked. The face centres belong to none, so there it is the nearest of all.
 */

import { type Vec3, dot } from '../puzzle/vec';
import { AXES } from './geometry';
import type { CloverOctState } from './state';

export function axisAt(state: CloverOctState, piece: number, point: Vec3): number | null {
  const all = AXES.map((_, k) => k);
  const holding = all.filter((k) => state.members(k).includes(piece));
  const discs = holding.length ? holding : all;
  const free = discs.filter((k) => state.canTurn(k));
  return (free.length ? free : discs).reduce((a, b) => (dot(point, AXES[b]) > dot(point, AXES[a]) ? b : a));
}
