import { type Vec3, dot } from '../puzzle/vec';

/** What an axis cuts off: a region that looks the same after any turn round its axis `n` (a unit vector). */
export type Region =
  | { readonly type: 'half'; readonly n: Vec3; readonly d: number }
  /** A ball of radius `r` with its centre `c` along the axis. */
  | { readonly type: 'ball'; readonly n: Vec3; readonly c: number; readonly r: number }
  /** A cone of half-angle `angle` with its tip at `t` along the axis. */
  | { readonly type: 'cone'; readonly n: Vec3; readonly t: number; readonly angle: number }
  /** Above a line turned round the axis: points [radius, height] from the axis outwards. */
  | { readonly type: 'lathe'; readonly n: Vec3; readonly profile: ReadonlyArray<readonly [number, number]> };

export const radial = (p: Vec3, n: Vec3): number => Math.sqrt(Math.max(0, dot(p, p) - dot(p, n) ** 2));

/** Height and slope of a lathe profile at a radius. */
export function profileAt(profile: ReadonlyArray<readonly [number, number]>, r: number): { z: number; slope: number } {
  let i = 0;
  while (i < profile.length - 2 && r > profile[i + 1][0]) i++;
  const [[r0, z0], [r1, z1]] = [profile[i], profile[i + 1]];
  const slope = (z1 - z0) / (r1 - r0);
  return { z: z0 + slope * (r - r0), slope };
}

/** Signed distance to a region, negative inside; exact near its surface and never too large. */
export function distanceTo(q: Region, p: Vec3): number {
  switch (q.type) {
    case 'half':
      return q.d - dot(q.n, p);
    case 'ball':
      return Math.sqrt((p[0] - q.n[0] * q.c) ** 2 + (p[1] - q.n[1] * q.c) ** 2 + (p[2] - q.n[2] * q.c) ** 2) - q.r;
    case 'cone':
      return radial(p, q.n) * Math.cos(q.angle) - (dot(p, q.n) - q.t) * Math.sin(q.angle);
    case 'lathe': {
      const { z, slope } = profileAt(q.profile, radial(p, q.n));
      return (z - dot(p, q.n)) / Math.hypot(1, slope);
    }
  }
}

/** The same region round another axis. */
export const along = (q: Region, n: Vec3): Region => ({ ...q, n });
