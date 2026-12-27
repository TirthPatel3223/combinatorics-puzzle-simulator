/** Circles for puzzles of any shape: round the axis of a turning side a cone is cut, only as deep as the side's layer goes. */

import { dot } from '../../puzzle/vec';
import type { Vec3 } from '../../puzzle/vec';
import { type Region, D } from '../kit';
import type { Cut } from '../spec';
import { type Part, type Surf, allOf, anyOf, cone } from '../surface';

/** A side that turns. `layer`: its cut, beyond which its layer lies. `rim`: half the angle of its circle's cone in degrees, if it has one. */
export interface Turner {
  readonly n: Vec3;
  readonly layer: Surf;
  readonly rim?: number;
  /** The circle stays when the side turns ("0"); else it goes along ("1"). */
  readonly still?: boolean;
}

/** The layers' cuts, then the circles, each within its own layer. `before`: how many cuts stand in front of these in the list. */
export function ringed(sides: readonly Turner[], before = 0): Cut[] {
  return [
    ...sides.map(({ layer }): Cut => ({ s: layer })),
    ...sides.flatMap(({ n, rim }, i): Cut[] => (rim ? [{ s: cone(n, rim), within: [[before + i, 1]] }] : [])),
  ];
}

/** What turns with a side. */
export const turning = ({ n, layer, rim, still }: Turner): Region => (rim && still ? [[layer, 1], [cone(n, rim), 1]] : [[layer, 1]]);

/** A slab between layers, with the circles that stay with it. */
export function slab(walls: readonly Part[], beside: readonly Turner[]): Region {
  const discs = beside.filter((s) => s.rim && s.still);
  return discs.length ? [[anyOf([allOf(...walls), -1], ...discs.map(({ n, layer, rim }): Part => [allOf([layer, 1], [cone(n, rim!), -1]), -1])), -1]] : walls;
}

/** Half the angle of the cone round n that meets a flat side `far` from the middle in a circle of the radius r. */
export const rimAt = (r: number, far: number): number => Math.atan(r / far) / D;

export const sameWay = (a: Vec3, b: Vec3): boolean => dot(a, b) > 0.9999;

/** "the white, red and blue" */
export const listed = (names: readonly string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
