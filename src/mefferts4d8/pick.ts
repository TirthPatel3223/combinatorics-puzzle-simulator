/** Which turn does a click make? The small sticker on a tip's cut-off point turns the tip; anything else turns the nearest face. */

import { type Vec3, dot } from '../puzzle/vec';
import { CAP_SUM } from './config';
import { FACES, type Part, cornerOf } from './geometry';

export function partAt(p: Vec3): Part {
  if (Math.abs(p[0]) + Math.abs(p[1]) + Math.abs(p[2]) > CAP_SUM - 0.02) return { tip: true, i: cornerOf(p) };
  let best = 0;
  for (let f = 1; f < 6; f++) if (dot(FACES[f].dir, p) > dot(FACES[best].dir, p)) best = f;
  return { tip: false, i: best };
}
