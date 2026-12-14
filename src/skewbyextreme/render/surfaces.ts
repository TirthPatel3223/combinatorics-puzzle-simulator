import { type Vec3, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import type { Surface } from '../../render/fillet';
import { CORE_R } from '../config';
import { FACES, FACE_NORMAL } from '../geometry';
import type { Shape } from '../pieces';

/**
 * The analytic surfaces of a piece for the rolling-ball rounding in `src/render/fillet.ts`: cube
 * faces, cones with their apex at the centre, planes through the centre and the core sphere.
 */
export interface ShapeSurfaces {
  readonly surfaces: readonly Surface[];
  /** Entry 0: the cube; then one per bound; then the core. */
  readonly byConstraint: readonly (readonly number[])[];
}

/** Signed distance to the cone of axis a, cos of the half-angle cs (apex at the centre): negative inside. */
function coneValue(p: Vec3, a: Vec3, cs: number, sn: number): number {
  const along = dot(p, a);
  const perp = Math.sqrt(Math.max(0, dot(p, p) - along * along));
  return perp * cs - along * sn;
}

function coneNormal(p: Vec3, a: Vec3, cs: number, sn: number): Vec3 {
  const perp = sub(p, scale(a, dot(p, a)));
  const pl = length(perp);
  if (pl < 1e-12) return scale(a, -1);
  return sub(scale(perp, cs / pl), scale(a, sn));
}

/** Cut surfaces are moved `shrink` into the piece (cube faces stay). */
export function shapeSurfaces(shape: Shape, shrink: number): ShapeSurfaces {
  const surfaces: Surface[] = [];
  const byConstraint: number[][] = [];
  const add = (s: Surface) => surfaces.push(s) - 1;
  byConstraint.push(
    FACES.map((f) => {
      const n = FACE_NORMAL[f];
      return add({ kind: 'face', g: (p) => dot(n, p) - 1, n: () => n, outer: true, group: surfaces.length });
    }),
  );
  for (const b of shape.region.bounds) {
    const group = surfaces.length;
    const s = b.side;
    if (b.c > 0) {
      const cs = b.c;
      const sn = Math.sqrt(1 - cs * cs);
      byConstraint.push([
        add({
          kind: 'cone',
          g: (p) => s * coneValue(p, b.n, cs, sn) + shrink,
          n: (p) => scale(coneNormal(p, b.n, cs, sn), s),
          outer: false,
          group,
        }),
      ]);
    } else {
      const n = scale(b.n, -s);
      byConstraint.push([add({ kind: 'plane', g: (p) => dot(n, p) + shrink, n: () => n, outer: false, group })]);
    }
  }
  const R = CORE_R + shrink;
  byConstraint.push([
    add({ kind: 'core', g: (p) => R - length(p), n: (p) => scale(normalize(p), -1), outer: false, group: surfaces.length }),
  ]);
  return { surfaces, byConstraint };
}
