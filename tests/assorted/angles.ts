import { type Vec3, dot, normalize } from '../../src/puzzle/vec';

/** In degrees. */
export const angleBetween = (a: Vec3, b: Vec3): number => (Math.acos(dot(normalize(a), normalize(b))) * 180) / Math.PI;
