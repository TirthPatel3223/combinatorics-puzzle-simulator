/**
 * Which corner a click on a piece turns. A piece belongs to two to five caps; a click means the free one
 * whose corner is nearest to the point clicked.
 */

import { type Vec3, dot } from '../puzzle/vec';
import { AXES } from './geometry';
import type { PentagramState } from './state';

export function axisAt(state: PentagramState, piece: number, point: Vec3): number | null {
  const holding = AXES.flatMap((_, k) => (state.members(k).includes(piece) ? [k] : []));
  if (holding.length === 0) return null;
  const free = holding.filter((k) => state.canTurn(k));
  return (free.length ? free : holding).reduce((a, b) => (dot(point, AXES[b]) > dot(point, AXES[a]) ? b : a));
}
