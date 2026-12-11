import { type Vec3, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import type { Surface } from '../../render/fillet';
import { CORE_R, TIP_DEPTH, TIP_R } from '../config';
import { FACES, FACE_NORMAL } from '../geometry';
import type { Shape } from '../pieces';

/**
 * The analytic surfaces of a piece for the rolling-ball rounding in `src/render/fillet.ts`: cube
 * faces, 45° cones with their apex at the centre, planes through the centre, the core sphere and,
 * for the middle edge pieces, the trim cylinder at the face centre.
 */
export interface ShapeSurfaces {
  readonly surfaces: readonly Surface[];
  /** Entry 0: the cube; then one per bound; then the core; then the tip trim, if any. */
  readonly byConstraint: readonly (readonly number[])[];
}

/** Signed distance to the 45° cone of axis a (apex at the centre): negative inside. */
function coneValue(p: Vec3, a: Vec3): number {
  const along = dot(p, a);
  const perp = Math.sqrt(Math.max(0, dot(p, p) - along * along));
  return (perp - along) * Math.SQRT1_2;
}

function coneNormal(p: Vec3, a: Vec3): Vec3 {
  const perp = sub(p, scale(a, dot(p, a)));
  const pl = length(perp);
  if (pl < 1e-12) return scale(a, -1);
  return scale(sub(scale(perp, 1 / pl), a), Math.SQRT1_2);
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
      byConstraint.push([
        add({
          kind: 'cone',
          g: (p) => s * coneValue(p, b.n) + shrink,
          n: (p) => scale(coneNormal(p, b.n), s),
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
  if (shape.kind === 'twinR' || shape.kind === 'twinL') {
    // The body is outside the cylinder OR below its end cap: those two surfaces meet in a concave crease.
    const f = FACE_NORMAL.F;
    const r = TIP_R + shrink;
    const h0 = TIP_DEPTH - shrink;
    const radial = (p: Vec3) => sub(p, scale(f, dot(p, f)));
    const group = surfaces.length;
    byConstraint.push([
      add({
        kind: 'tipSide',
        g: (p) => r - length(radial(p)),
        n: (p) => scale(normalize(radial(p)), -1),
        outer: false,
        group,
        union: true,
      }),
      add({ kind: 'tipCap', g: (p) => dot(p, f) - h0, n: () => f, outer: false, group, union: true }),
    ]);
  }
  return { surfaces, byConstraint };
}
