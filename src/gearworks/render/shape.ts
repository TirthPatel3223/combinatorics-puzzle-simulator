import type { CrossSection, Manifold, ManifoldToplevel, Mat4, Vec2 } from 'manifold-3d';
import { Outline, insideSphere, outsideRod, outsideSphere, planeSurface, prismWall, radialWall } from '../../maltese/render/surfaces';
import { type Mat3, type Vec3, cross, dot, normalize } from '../../puzzle/vec';
import type { Surface } from '../../render/fillet';

export type Keep = <M extends { delete(): void }>(m: M) => M;
export type P2 = readonly [number, number];
export const BALL = 128;
const X: Vec3 = [1, 0, 0];
const Y: Vec3 = [0, 1, 0];

/** Frame with z along `z` and x leaning towards `towards` (columns are the axes). */
export function frameAt(z: Vec3, towards: Vec3): Mat3 {
  const t = dot(towards, z);
  const x = normalize([towards[0] - t * z[0], towards[1] - t * z[1], towards[2] - t * z[2]]);
  const y = cross(z, x);
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}
/** Row-major rotation to manifold's column-major 4x4. */
export const mat4 = (m: Mat3): Mat4 => [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1];
const polys = (cs: CrossSection): P2[][] => cs.toPolygons().map((p) => p.map((v): P2 => [v[0], v[1]]));

/** A solid under construction, with the surfaces the rolling ball needs. */
export class Shape {
  readonly surfaces: Surface[] = [];
  readonly prims = new Map<number, readonly number[]>();
  constructor(readonly wasm: ManifoldToplevel, readonly keep: Keep) {}

  private mark(m: Manifold, s: Surface): Manifold {
    const o = this.keep(m.asOriginal());
    this.prims.set(o.originalID(), [this.surfaces.push(s) - 1]);
    return o;
  }
  /** Cone from the centre over an outline in the plane z = 1 of `frame`, between the heights z0 and z1. */
  cone(frame: Mat3, region: CrossSection, z0: number, z1: number): Manifold {
    const { keep } = this;
    const k = z1 / z0;
    const c = keep(keep(keep(region.scale([z0, z0])).extrude(z1 - z0, 0, 0, [k, k])).translate([0, 0, z0]));
    return this.mark(keep(c.transform(mat4(frame))), radialWall(frame, new Outline(polys(region)), { kind: 'wall', outer: false, group: 0 }));
  }
  /** Straight wall along the frame's z over an outline. */
  prism(frame: Mat3, region: CrossSection, z0: number, z1: number, group = 0): Manifold {
    const { keep } = this;
    const c = keep(keep(region.extrude(z1 - z0)).translate([0, 0, z0]));
    return this.mark(keep(c.transform(mat4(frame))), prismWall(frame, new Outline(polys(region)), { kind: 'wall', outer: false, group }));
  }
  halfSpace(n: Vec3, d: number, group: number, outer = true): Manifold {
    const { keep } = this;
    const u = normalize(cross(Math.abs(n[0]) < 0.9 ? X : Y, n));
    const w = cross(n, u);
    const box = keep(keep(this.wasm.Manifold.cube([6, 6, 6])).translate([-3, -3, -6]));
    return this.mark(keep(box.transform([...u, 0, ...w, 0, ...n, 0, n[0] * d, n[1] * d, n[2] * d, 1])), planeSurface(n, d, { kind: 'face', outer, group }));
  }
  /** A ball: `inside` when the body lies in it, else to be cut away. */
  ball(r: number, inside: boolean, outer = false, facets = BALL): Manifold {
    const o = { kind: 'ball', outer, group: inside ? 9 : 0 };
    return this.mark(this.keep(this.wasm.Manifold.sphere(r, facets)), inside ? insideSphere(r, o) : outsideSphere(r, o));
  }
  /** A round hole along the frame's z about the point (x, y), from the height z0 up. */
  hole(frame: Mat3, x: number, y: number, r: number, z0: number): Manifold {
    const { keep } = this;
    const c = keep(keep(this.wasm.Manifold.cylinder(2, r, r, 96)).translate([x, y, z0]));
    const axis: Vec3 = [frame[2], frame[5], frame[8]];
    const at: Vec3 = [frame[0] * x + frame[1] * y, frame[3] * x + frame[4] * y, frame[6] * x + frame[7] * y];
    const rod = outsideRod(axis, r, { kind: 'hole', outer: false, group: 0 });
    const from = (p: Vec3): Vec3 => [p[0] - at[0], p[1] - at[1], p[2] - at[2]];
    return this.mark(keep(c.transform(mat4(frame))), { ...rod, g: (p) => rod.g(from(p)), n: (p) => rod.n(from(p)) });
  }
}

export const ring = (wasm: ManifoldToplevel, keep: Keep, pts: readonly P2[]): CrossSection => keep(new wasm.CrossSection([pts.map((p): Vec2 => [p[0], p[1]])], 'NonZero'));
export const disc = (wasm: ManifoldToplevel, keep: Keep, r: number, x = 0, y = 0): CrossSection => keep(keep(wasm.CrossSection.circle(r, 96)).translate([x, y]));
/** Pulled in by `m`, with corners rounded to `r`. */
export const inset = (keep: Keep, cs: CrossSection, m: number, r: number): CrossSection => keep(keep(cs.offset(-(m + r), 'Round', 2, 48)).offset(r, 'Round', 2, 48));
