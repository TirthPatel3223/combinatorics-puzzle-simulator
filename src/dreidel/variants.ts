import { type Mat3, mat3Mul, mat3Vec } from '../puzzle/vec';
import { S } from './config';
import { CORNERS, LAYERS, axisOf, isLayerTurn } from './geometry';
import type { Notated } from './notation';
import { CUBE_ROTATIONS } from './pieces';

/**
 * An algorithm played somewhere else: carried by one of the 24 cube rotations, optionally mirrored
 * first (x -> -x, which reverses every turn direction): 48 variants. The puzzle is symmetric under
 * all of them, so a variant does the same to the pieces that sit in its place.
 */

const MIRROR_X: Mat3 = [-1, 0, 0, 0, 1, 0, 0, 0, 1];

const det = (m: Mat3): number =>
  m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);

/** The turn `n` seen through an orthogonal map (a rotation, or a rotation after a mirror). */
export function transformTurn(n: Notated, phi: Mat3): Notated {
  const handed = det(phi) > 0 ? 1 : -1;
  const a = mat3Vec(phi, axisOf(n.turn));
  // The turn is the right-handed rotation by -dir * degrees about its axis; a mirror reverses it.
  const sign = -n.dir * handed;
  let name: string;
  if (isLayerTurn(n.turn)) {
    const def = LAYERS[n.turn];
    const e: [number, number, number] = [0, 0, 0];
    e[def.coord] = 1;
    const img = mat3Vec(phi, e);
    const coord = img.findIndex((x) => Math.abs(x) > 0.5);
    const middle = def.lo > -S - 1e-9 && def.hi < S + 1e-9;
    if (middle) name = 'MES'[coord];
    else {
      const side = (def.lo > 0 ? 1 : -1) * Math.sign(img[coord]);
      name = coord === 0 ? (side > 0 ? 'R' : 'L') : coord === 1 ? (side > 0 ? 'U' : 'D') : side > 0 ? 'F' : 'B';
    }
  } else {
    const c = CORNERS.find((k) => k.sign.every((s, i) => Math.sign(a[i]) === s))!;
    name = c.turn;
  }
  const defined = axisOf(name);
  const along = defined[0] * a[0] + defined[1] * a[1] + defined[2] * a[2] > 0 ? 1 : -1;
  return { turn: name, dir: (-sign * along) as 1 | -1, degrees: n.degrees };
}

export const VARIANT_COUNT = CUBE_ROTATIONS.length * 2;

export function variantMap(index: number): Mat3 {
  const g = CUBE_ROTATIONS[index >> 1];
  return index & 1 ? mat3Mul(g, MIRROR_X) : g;
}

export function algVariant(alg: readonly Notated[], index: number): Notated[] {
  const phi = variantMap(index);
  return alg.map((n) => transformTurn(n, phi));
}

