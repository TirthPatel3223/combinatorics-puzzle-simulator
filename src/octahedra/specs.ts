import { type Vec3, length, scale } from '../puzzle/vec';
import { DUAL } from './puzzles/dual';
import { HEXAGRAM } from './puzzles/hexagram';
import { LANLAN4 } from './puzzles/lanlan4';
import type { OctaId, OctaSpec } from './spec';

export * from './spec';

export const OCTA_SPECS: Readonly<Record<OctaId, OctaSpec>> = {
  'diansheng-dual-octahedron': DUAL,
  'lanlan-4x4-octahedron': LANLAN4,
  'limcube-hexagram-octahedron': HEXAGRAM,
};

export function unit(n: Vec3): Vec3 {
  return scale(n, 1 / length(n));
}
