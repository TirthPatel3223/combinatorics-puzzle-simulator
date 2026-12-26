/** Numbers 1 to 6 as lines on a field one unit high: strokes of points [x, y], y up, middle at 0. */
const ring = (cx: number, cy: number, r: number, from: number, to: number, steps = 12): Array<readonly [number, number]> =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
  });

export const DIGITS: Readonly<Record<string, ReadonlyArray<ReadonlyArray<readonly [number, number]>>>> = {
  1: [[[-0.16, 0.3], [0.03, 0.46], [0.03, -0.46]]],
  2: [[...ring(0, 0.2, 0.26, 165, -35), [-0.27, -0.46], [0.28, -0.46]]],
  3: [[...ring(-0.02, 0.23, 0.23, 150, -90), ...ring(-0.02, -0.21, 0.25, 90, -150)]],
  4: [[[0.12, -0.46], [0.12, 0.46], [-0.3, -0.18], [0.3, -0.18]]],
  5: [[[0.24, 0.46], [-0.2, 0.46], [-0.24, 0.05], ...ring(-0.02, -0.17, 0.28, 130, -145)]],
  6: [[[0.14, 0.46], [-0.17, 0.02], ...ring(0, -0.2, 0.26, 150, -210, 20)]],
};

/** The strokes as triangles, `width` wide with round ends: flat points [x, y] in threes. */
export function digitTriangles(text: string, width: number): Array<readonly [number, number]> {
  const out: Array<readonly [number, number]> = [];
  const r = width / 2;
  for (const line of DIGITS[text] ?? []) {
    line.forEach((p, i) => {
      for (let k = 0; k < 10; k++) {
        const [a, b] = [(k * Math.PI) / 5, ((k + 1) * Math.PI) / 5];
        out.push(p, [p[0] + r * Math.cos(a), p[1] + r * Math.sin(a)], [p[0] + r * Math.cos(b), p[1] + r * Math.sin(b)]);
      }
      const q = line[i + 1];
      if (!q) return;
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const [nx, ny] = [(-(q[1] - p[1]) / l) * r, ((q[0] - p[0]) / l) * r];
      const [a, b, c, d]: Array<readonly [number, number]> = [[p[0] - nx, p[1] - ny], [q[0] - nx, q[1] - ny], [q[0] + nx, q[1] + ny], [p[0] + nx, p[1] + ny]];
      out.push(a, b, c, a, c, d);
    });
  }
  return out;
}
