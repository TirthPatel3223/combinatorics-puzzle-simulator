/**
 * Where the dials and pins of each clock are. Lengths are in dial pitches, twelve o'clock is up, and the view is from the front.
 * Every layout was checked against product photos (tools/clocks/fit.py, docs/clocks.md).
 */

import type { Vec2 } from './spec';

export interface Layout {
  dials: Vec2[];
  pins: Vec2[];
}

const turn = ([x, y]: Vec2, degrees: number): Vec2 => {
  const a = (degrees * Math.PI) / 180;
  return [x * Math.cos(a) + y * Math.sin(a), y * Math.cos(a) - x * Math.sin(a)];
};

/** Reading order: rows from the top, each from the left. */
const ordered = (points: Vec2[]): Vec2[] =>
  [...points].sort((a, b) => (Math.abs(a[1] - b[1]) > 1e-6 ? b[1] - a[1] : a[0] - b[0])).map(([x, y]): Vec2 => [x + 0, y + 0]);

/** n × n dials with a pin between every four. `corners: false` leaves the four corner dials out. */
export function square(n: number, corners = true): Layout {
  const at = (i: number, j: number, m: number): Vec2 => [i - (m - 1) / 2, (m - 1) / 2 - j];
  const grid = (m: number) => Array.from({ length: m * m }, (_, k) => [k % m, Math.floor(k / m)] as const);
  const isCorner = (i: number, j: number) => (i === 0 || i === n - 1) && (j === 0 || j === n - 1);
  return {
    dials: ordered(grid(n).filter(([i, j]) => corners || !isCorner(i, j)).map(([i, j]) => at(i, j, n))),
    pins: ordered(grid(n - 1).map(([i, j]) => at(i, j, n - 1))),
  };
}

/**
 * The "Plus" clocks: a checkerboard of 2n - 1 places a side, dials on one colour and pins on the other. With `dialsOnCorners`
 * they are n × n dials with (n-1) × (n-1) more between them; without, the corners would be pins, and those are left out.
 */
export function checkerboard(n: number, dialsOnCorners = true): Layout {
  const m = 2 * n - 1;
  const dials: Vec2[] = [];
  const pins: Vec2[] = [];
  for (let j = 0; j < m; j++)
    for (let i = 0; i < m; i++) {
      const p: Vec2 = [(i - n + 1) * Math.SQRT1_2, (n - 1 - j) * Math.SQRT1_2];
      if (((i + j) % 2 === 0) === dialsOnCorners) dials.push(p);
      else if (dialsOnCorners || !((i === 0 || i === m - 1) && (j === 0 || j === m - 1))) pins.push(p);
    }
  return { dials: ordered(dials), pins: ordered(pins) };
}

/** Rows of dials in a triangular grid, with a pin in every triangle. */
export function triangular(rows: readonly number[]): Layout {
  const h = Math.sqrt(3) / 2;
  const top = ((rows.length - 1) * h) / 2;
  const dials = rows.flatMap((n, j) => Array.from({ length: n }, (_, i): Vec2 => [i - (n - 1) / 2, top - j * h]));
  const pins: Vec2[] = [];
  const near = (a: Vec2, b: Vec2) => Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1]) - 1) < 1e-6;
  for (let a = 0; a < dials.length; a++)
    for (let b = a + 1; b < dials.length; b++)
      if (near(dials[a], dials[b]))
        for (let c = b + 1; c < dials.length; c++)
          if (near(dials[a], dials[c]) && near(dials[b], dials[c])) pins.push([(dials[a][0] + dials[b][0] + dials[c][0]) / 3, (dials[a][1] + dials[b][1] + dials[c][1]) / 3]);
  // The origin is the middle of the dials.
  const mid = dials.reduce((s, p) => s + p[1], 0) / dials.length;
  const down = (p: Vec2): Vec2 => [p[0], p[1] - mid];
  return { dials: ordered(dials.map(down)), pins: ordered(pins.map(down)) };
}

const rotated = ({ dials, pins }: Layout, degrees: number): Layout => ({
  dials: ordered(dials.map((p) => turn(p, degrees))),
  pins: ordered(pins.map((p) => turn(p, degrees))),
});

/** A hexagon of 1 + 3n(n-1) dials: `pointed` has a corner at twelve o'clock, otherwise a flat side is on top. */
export function hexagon(n: number, pointed: boolean): Layout {
  const rows = Array.from({ length: 2 * n - 1 }, (_, j) => 2 * n - 1 - Math.abs(n - 1 - j));
  return pointed ? rotated(triangular(rows), 30) : triangular(rows);
}

/**
 * Hexagram-13: a centre, six dials round it and six at the points of the star. Every point has a pin, but only every other
 * triangle at the centre has one.
 */
export function hexagram13(): Layout {
  const ring = (r: number, n: number, from: number) => Array.from({ length: n }, (_, k) => turn([0, r], from + (360 / n) * k));
  const t = 1 / Math.sqrt(3);
  return {
    dials: ordered([[0, 0], ...ring(1, 6, 30), ...ring(3 * t, 6, 0)]),
    pins: ordered([...ring(t, 3, 0), ...ring(2 * t, 6, 0)]),
  };
}

/**
 * Clock-21: 3 × 3, and beyond each corner an equilateral triangle of dials with the corner dial, its side a little over the pitch
 * (1.094, fitted), with a pin in each half: tip and side dial on either side of the diagonal.
 */
export function clock21(): Layout {
  const side = 1.094;
  const inner = square(3);
  const beyond = (r: number, angle: number): Vec2 => [1 + r * Math.sin((angle * Math.PI) / 180), 1 + r * Math.cos((angle * Math.PI) / 180)];
  const four = (p: Vec2) => [0, 90, 180, 270].map((a) => turn(p, a));
  return {
    dials: ordered([...inner.dials, ...four(beyond(side, 45)), ...four(beyond(side, -15)), ...four(beyond(side, 105))]),
    pins: ordered([...inner.pins, ...four(beyond(side / Math.sqrt(3), 15)), ...four(beyond(side / Math.sqrt(3), 75))]),
  };
}

const PHI = (1 + Math.sqrt(5)) / 2;

/** Pentagon: rings of 1, 5, 5 and 5 dials at 0, 1, φ and 2, a net of unit rhombi with a pin half way along every edge. */
export function pentagon(): Layout {
  const five = (r: number, from: number) => Array.from({ length: 5 }, (_, k) => turn([0, r], from + 72 * k));
  const inner = five(1, 0);
  const middle = five(PHI, 36);
  const tips = five(2, 0);
  const half = (a: Vec2, b: Vec2): Vec2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return {
    dials: ordered([[0, 0], ...inner, ...middle, ...tips]),
    pins: ordered(inner.flatMap((p, k) => [half(p, [0, 0]), half(p, tips[k]), half(p, middle[k]), half(p, middle[(k + 4) % 5])])),
  };
}

/**
 * The QiYi Triangle (n = 3) and Pentagram (n = 5): n corners of the ordinary clock in a ring. Each pin has three of its four dials
 * round it, a quarter turn apart and √½ away: a tip outside it and one on either side, which it shares with the next pin.
 */
export function star(n: number): Layout {
  const ring = (d: number, from: number) => Array.from({ length: n }, (_, k) => turn([0, d], from + (360 / n) * k));
  const pin = Math.SQRT1_2 / Math.tan(Math.PI / n);
  return { dials: ordered([...ring(pin + Math.SQRT1_2, 0), ...ring(Math.SQRT1_2 / Math.sin(Math.PI / n), 180 / n)]), pins: ordered(ring(pin, 0)) };
}

/** The dials each pin's gear reaches: those as near as the nearest, within what the photos can tell. */
export function meshOf({ dials, pins }: Layout): number[][] {
  return pins.map((p) => {
    const d = dials.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]));
    const near = Math.min(...d);
    return d.flatMap((v, i) => (v < near * 1.2 ? [i] : []));
  });
}
