/** Circles for puzzles of any shape: round the axis of a turning side a cone is cut, only as deep as the side's layer goes. */

import { dot, normalize, scale } from '../../puzzle/vec';
import type { Vec3 } from '../../puzzle/vec';
import { type Region, D } from '../kit';
import type { Cut } from '../spec';
import { type Part, type Surf, allOf, anyOf, cone } from '../surface';

/** A side that turns. `layer`: its cut, beyond which its layer lies. `rim`: half the angle of its circle's cone in degrees, if it has one. */
export interface Turner {
  readonly n: Vec3;
  readonly layer: Surf;
  readonly rim?: number;
  /** The cut round the circle, if it is no plain cone. */
  readonly ring?: Surf;
  /** The circle stays when the side turns ("0"); else it goes along ("1"). */
  readonly still?: boolean;
}

const roundOf = ({ n, rim, ring }: Turner): Surf | null => ring ?? (rim ? cone(n, rim) : null);

/** The layers' cuts, then the circles, each within its own layer. `before`: how many cuts stand in front of these in the list. */
export function ringed(sides: readonly Turner[], before = 0): Cut[] {
  return [
    ...sides.map(({ layer }): Cut => ({ s: layer })),
    ...sides.flatMap((t, i): Cut[] => { const s = roundOf(t); return s ? [{ s, within: [[before + i, 1]] }] : []; }),
  ];
}

/** What turns with a side. */
export const turning = (t: Turner): Region => { const s = roundOf(t); return s && t.still ? [[t.layer, 1], [s, 1]] : [[t.layer, 1]]; };

/** A slab between layers, with the circles that stay with it. */
export function slab(walls: readonly Part[], beside: readonly Turner[]): Region {
  const discs = beside.filter((s) => roundOf(s) && s.still);
  return discs.length ? [[anyOf([allOf(...walls), -1], ...discs.map((t): Part => [allOf([t.layer, 1], [roundOf(t)!, -1]), -1])), -1]] : walls;
}

/** A cut that every side can share though the sides are not equally far out: a cone up to the radius r, from there a cylinder. The nearest side is `near` from the middle. */
export const funnel = (n: Vec3, r: number, near: number): Surf => ({ kind: 'lathe', a: normalize(scale(n, -1)), line: [[0, 0], [r, 0.01 - near], [r, -4], [4, -4]], by: 0 });

/** Half the angle of the cone round n that meets a flat side `far` from the middle in a circle of the radius r. */
export const rimAt = (r: number, far: number): number => Math.atan(r / far) / D;

export const sameWay = (a: Vec3, b: Vec3): boolean => dot(a, b) > 0.9999;

/** "the white, red and blue" */
export const listed = (names: readonly string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
