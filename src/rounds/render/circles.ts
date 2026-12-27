/** The tiles of the 2-Circle Puzzles and the frame they lie in. */
import type { Vec3 } from '../../puzzle/vec';
import { CIRCLE, FRAME, type P2, TILES, type Tile, wave } from '../puzzles/circles';
import { type BuiltPart, MeshBuilder, reach, softMax } from './mesh';

/** Thickness of the plain puzzle, and what of the tiles sits below their rounded tops. */
const FLAT = 0.24;
const FLOOR = 0.03;
const LEDGE = 0.075;
const POINTS = 120;

/** The way round goes against the clock seen from above, as the skins want it. */
const turn = (i: number, n: number): P2 => [Math.cos((2 * Math.PI * i) / n), -Math.sin((2 * Math.PI * i) / n)];

function outline({ walls, center }: Tile, inset: number, round: number): P2[] {
  const inside = (x: number, z: number) => softMax(walls.map(({ c, side }) => (CIRCLE - Math.hypot(x - c[0], z - c[1])) * side), round) + inset;
  return Array.from({ length: POINTS }, (_, i): P2 => {
    const [cx, cz] = turn(i, POINTS);
    const t = reach((r) => inside(center[0] + r * cx, center[2] + r * cz), 0.6);
    return [center[0] + t * cx, center[2] + t * cz];
  });
}

export function buildCircles(wavy: boolean): BuiltPart[] {
  const height = wavy ? wave : () => FLAT;
  // The axes are upright, so the puzzle may stand at any height: its middle comes to the origin.
  const sink = wavy ? 0.28 : FLAT / 2;
  const ring = (at: readonly P2[], y: (x: number, z: number) => number): Vec3[] => at.map(([x, z]) => [x, y(x, z) - sink, z]);
  const below = (d: number) => (x: number, z: number) => height(x, z) - d;

  const tiles = TILES.map((tile): BuiltPart => {
    const out = new MeshBuilder();
    const mid: P2 = [tile.center[0], tile.center[2]];
    const toMiddle = (at: readonly P2[], s: number): P2[] => at.map(([x, z]) => [mid[0] + s * (x - mid[0]), mid[1] + s * (z - mid[1])]);
    const cap = (at: readonly P2[], y: (x: number, z: number) => number): Vec3[][] => [...(wavy ? [0.85, 0.7, 0.55, 0.4, 0.2] : [0.5]).map((s) => ring(toMiddle(at, s), y)), ring([mid], y)];
    const foot = outline(tile, 0.005, 0.03);
    out.skin([ring(foot, () => FLOOR), ring(foot, below(LEDGE))], tile.color);
    out.skin([ring(foot, below(LEDGE)), ...cap(foot, below(LEDGE))], tile.color);
    // The rounded edge of the top.
    const edge = ([[0.007, LEDGE + 0.01], [0.007, 0.03], [0.0095, 0.018], [0.0155, 0.008], [0.025, 0.002], [0.037, 0]] as const).map(([inset, d]) => ring(outline(tile, inset, 0.1), below(d)));
    const top = outline(tile, 0.037, 0.1);
    out.skin([...edge, ...cap(top, below(0))], tile.color);
    return out.done();
  });
  return [...tiles, frame(height, sink)];
}

function frame(height: (x: number, z: number) => number, sink: number): BuiltPart {
  const out = new MeshBuilder();
  const N = 360;
  const dirs = Array.from({ length: N }, (_, i) => turn(i, N));
  /** The outline of two circles, seen from the point halfway between them. */
  const round = (r: number): P2[] => dirs.map(([x, z]) => {
    const t = 0.5 * Math.abs(x) + Math.sqrt(r * r - 0.25 * z * z);
    return [t * x, t * z];
  });
  const ring = (at: readonly P2[], y: (x: number, z: number) => number): Vec3[] => at.map(([x, z]) => [x, y(x, z) - sink, z]);
  const below = (d: number) => (x: number, z: number) => height(x, z) - d;
  const [inner, outer] = [CIRCLE + 0.012, FRAME];
  const wide = outer - inner;
  const plastic = -1;
  out.skin([ring(round(outer), () => 0), ring(round(outer), below(0.02))], plastic);
  out.skin(
    [[outer, 0.02], [outer - 0.006, 0.007], [outer - 0.02, 0], ...[0.35, 0.65].map((s) => [outer - s * wide, 0] as const), [inner + 0.015, 0], [inner + 0.005, 0.005], [inner, 0.015]].map(([r, d]) => ring(round(r), below(d))),
    plastic,
  );
  out.skin([ring(round(inner), below(0.015)), ring(round(inner), () => FLOOR)], plastic);
  out.skin([ring(round(inner), () => FLOOR), ring([[0, 0]], () => FLOOR)], plastic);
  out.skin([ring(round(outer), () => 0), ring([[0, 0]], () => 0)], plastic, { flip: true });
  return out.done();
}
