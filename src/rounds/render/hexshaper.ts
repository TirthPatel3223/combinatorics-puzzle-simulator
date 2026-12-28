/** The Hex Shaper: pieces and body follow one dome above and the same below. */
import type { Vec3 } from '../../puzzle/vec';
import { type P2, lay } from '../puzzles/flat';
import { rim } from '../puzzles/frames';
import { BODY, CENTRES, HEX_TILES, dome } from '../puzzles/hexshaper';
import { flatPiece } from './flat';
import { type BuiltPart, MeshBuilder } from './mesh';

/** How far the edge of the body is rounded off. */
const ROUND = 0.2;
const CORNER = 0.14;

/** Distance to the outline of the body, its corners rounded; positive inside. */
function depth([x, y]: P2): number {
  const n = BODY.length;
  let nearest = Infinity;
  BODY.forEach((a, i) => {
    const b = BODY[(i + 1) % n];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / l - CORNER;
    // Smoothly the smaller of the two at a corner.
    const h = Math.max(CORNER * 2 - Math.abs(nearest - d), 0) / (CORNER * 2);
    nearest = nearest === Infinity ? d : Math.min(nearest, d) - (h * h * CORNER * 2) / 4;
  });
  return nearest + CORNER;
}

function body(): BuiltPart {
  const out = new MeshBuilder();
  const hole = rim(CENTRES, 1.01, 0.035).map(({ p }) => p);
  const edge = hole.map((p): P2 => {
    const [c, s] = [p[0] / Math.hypot(...p), p[1] / Math.hypot(...p)];
    let [lo, hi] = [1, 3];
    for (let k = 0; k < 30; k++) {
      const r = (lo + hi) / 2;
      if (depth([r * c, r * s]) > 0) lo = r;
      else hi = r;
    }
    return [lo * c, lo * s];
  });
  // Towards the edge the dome bends down in a quarter of a circle, to a narrow upright band where the shells meet.
  const height = (p: P2): number => {
    const d = Math.min(1, Math.max(0, depth(p) / ROUND));
    return 0.035 + (dome(p) - 0.035) * Math.sqrt(1 - (1 - d) ** 2);
  };
  const at = (s: number): P2[] => hole.map((p, i): P2 => [p[0] + s * (edge[i][0] - p[0]), p[1] + s * (edge[i][1] - p[1])]);
  const steps = [1, 0.995, 0.985, 0.965, 0.94, 0.9, 0.85, 0.78, 0.7, 0.6, 0.45, 0.3, 0.15, 0.02];
  for (const sign of [1, -1]) {
    const flip = sign < 0;
    const ring = (line: readonly P2[], h: (p: P2) => number): Vec3[] => line.map((p) => lay(p, sign * h(p)));
    out.skin([ring(at(1), () => 0.006), ring(at(1), () => 0.035), ...steps.slice(1).map((s) => ring(at(s), height)), ring(at(0.006), (p) => height(p) - 0.003), ring(at(0), (p) => height(p) - 0.012)], -1, { flip });
    out.skin([ring(at(0), (p) => height(p) - 0.012), ring(at(0), () => 0)], -1, { flip });
    // A tongue under the outer tiles, or one could look right through the gap beside them.
    out.skin([ring(at(0), () => 0.002), ring(at(-0.12), () => 0.002)], -1, { flip });
    out.skin([ring(at(0.99), () => 0), ring(at(1), () => 0.006)], -1, { flip });
  }
  return out.done();
}

export const buildHexShaper = (): BuiltPart[] => [...HEX_TILES.map((t) => flatPiece(t, dome, () => 0, true)), body()];
