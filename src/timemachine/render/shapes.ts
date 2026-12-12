/**
 * 2D outlines of the Time Machine's parts, in a face's own coordinates (x right, y up, origin at the
 * face centre). The parts are not convex (a ring sector is bent round the hub, the corner triangle is
 * bounded by the wheel), so the shared convex-only helpers do not apply; everything here is built
 * analytically so that the black border stays the same width on every side.
 */

export type P2 = [number, number];

const TAU = Math.PI * 2;

function arc(r: number, from: number, to: number, steps: number, out: P2[]): void {
  for (let i = 0; i <= steps; i++) {
    const a = from + ((to - from) * i) / steps;
    out.push([r * Math.cos(a), r * Math.sin(a)]);
  }
}

/** Angle by which a straight side, shifted `side` away from its radial line, sits off that line at radius r. */
const lateral = (side: number, r: number): number => Math.asin(Math.min(1, side / r));

/**
 * A ring sector from angle `a0` to `a1` (radians), between radii `rIn` and `rOut`, with its two straight
 * sides pulled `side` in from the radial lines (so neighbouring sectors keep a constant gap).
 */
export function sectorOutline(a0: number, a1: number, rIn: number, rOut: number, side: number, steps = 8): P2[] {
  const out: P2[] = [];
  arc(rIn, a0 + lateral(side, rIn), a1 - lateral(side, rIn), steps, out);
  arc(rOut, a1 - lateral(side, rOut), a0 + lateral(side, rOut), steps * 2, out);
  return out;
}

/** The angular extent a sector's straight side leaves at radius r (for strips that follow the rim). */
export const sideAngle = lateral;

/** A quarter disc of radius r in the quadrant x, y >= side. */
export function quarterOutline(r: number, side: number, steps = 14): P2[] {
  const h = Math.sqrt(Math.max(0, r * r - side * side));
  const out: P2[] = [[side, side]];
  arc(r, Math.atan2(side, h), Math.atan2(h, side), steps, out);
  return out;
}

/**
 * The curved triangle left in a face's corner outside a wheel of radius `rc`: bounded by the square's
 * two sides at `edge` (in the quadrant x, y > 0) and the wheel's circle.
 */
export function cornerTriangleOutline(rc: number, edge: number, steps = 14): P2[] {
  const tip = Math.sqrt(Math.max(0, rc * rc - edge * edge));
  const out: P2[] = [[edge, edge]];
  // from the tip on the right side (edge, tip), round the wheel, up to the tip on the top side (tip, edge)
  arc(rc, Math.atan2(tip, edge), Math.atan2(edge, tip), steps, out);
  return out;
}

/**
 * Round the sharp corners of a closed polygon with quadratic fillets of (about) the given radius,
 * leaving the gentle bends of sampled arcs alone.
 */
export function roundCorners(points: readonly P2[], radius: number, sharpDeg = 25, steps = 5): P2[] {
  const n = points.length;
  const turn = (i: number) => {
    const p = points[(i + n - 1) % n];
    const c = points[i];
    const q = points[(i + 1) % n];
    const a1 = Math.atan2(c[1] - p[1], c[0] - p[0]);
    const a2 = Math.atan2(q[1] - c[1], q[0] - c[0]);
    let d = a2 - a1;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    return d;
  };
  const sharp = new Array<boolean>(n);
  for (let i = 0; i < n; i++) sharp[i] = Math.abs(turn(i)) > (sharpDeg * Math.PI) / 180;

  /** The point `dist` along the polygon from vertex i, forwards (+1) or backwards (-1). */
  const walk = (i: number, dir: 1 | -1, dist: number): P2 => {
    let at = i;
    let left = dist;
    let cur = points[i];
    for (let guard = 0; guard < n; guard++) {
      const next = points[(at + dir + n) % n];
      const seg = Math.hypot(next[0] - cur[0], next[1] - cur[1]);
      if (seg >= left || sharp[(at + dir + n) % n]) {
        const t = seg > 0 ? Math.min(1, left / seg) : 0;
        return [cur[0] + (next[0] - cur[0]) * t, cur[1] + (next[1] - cur[1]) * t];
      }
      left -= seg;
      at = (at + dir + n) % n;
      cur = next;
    }
    return cur;
  };

  const out: P2[] = [];
  for (let i = 0; i < n; i++) {
    if (!sharp[i]) {
      out.push(points[i]);
      continue;
    }
    const half = Math.abs(turn(i)) / 2;
    const t = radius * Math.tan(half);
    const a = walk(i, -1, t);
    const b = walk(i, 1, t);
    const c = points[i];
    for (let k = 0; k <= steps; k++) {
      const u = k / steps;
      const x = (1 - u) * (1 - u) * a[0] + 2 * u * (1 - u) * c[0] + u * u * b[0];
      const y = (1 - u) * (1 - u) * a[1] + 2 * u * (1 - u) * c[1] + u * u * b[1];
      out.push([x, y]);
    }
  }
  return out;
}

export function signedArea(p: readonly P2[]): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length];
    a += p[i][0] * q[1] - q[0] * p[i][1];
  }
  return a / 2;
}
