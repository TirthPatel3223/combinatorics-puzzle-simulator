/** Printed pieces, coloured all through and the same on both sides, and the black ring that holds them. */
import type { Vec3 } from '../../puzzle/vec';
import { type P2, type Tile, lay } from '../puzzles/flat';
import type { Print } from '../puzzles/rings';
import { inside, rays } from './flat';
import { type BuiltPart, MeshBuilder } from './mesh';

/** How far the ring stands above the pieces. */
const STEP = 0.018;
/** Half the width of a groove, how deep it is, and what is left open between the tongues at its bottom. */
const GROOVE = 0.008;
const DEEP = 0.05;
const TONGUE = 0.0008;

/** `shades`: how many colours there are; the shade of colour c is c + shades. */
export function ringPiece(t: Tile, half: number, shades: number): BuiltPart {
  const out = new MeshBuilder();
  const angles = rays(t, 12);
  const small = Math.min(...t.corners.map(([x, y]) => Math.hypot(x - t.middle[0], y - t.middle[1])));
  const round = Math.min(0.045, small * 0.35);
  const top = half - STEP;
  const line = (inset: number, k: number) => inside(t, angles, inset, round * k);
  const [tongue, wall, low, bevel, flat] = [line(TONGUE, 0.15), line(GROOVE, 0.6), line(GROOVE + 0.002, 0.7), line(GROOVE + 0.007, 0.85), line(GROOVE + 0.016, 1)];
  const ring = (at: readonly P2[], h: number): Vec3[] => at.map((p) => lay(p, h));
  const middle = flat.map(([x, y]): P2 => [(x + t.middle[0]) / 2, (y + t.middle[1]) / 2]);
  for (const s of [1, -1]) {
    const flip = s < 0;
    out.skin([ring(tongue, 0), ring(tongue, s * (top - DEEP)), ring(wall, s * (top - DEEP + 0.002)), ring(wall, s * (top - 0.013))], t.color + shades, { flip });
    out.skin([ring(wall, s * (top - 0.013)), ring(low, s * (top - 0.006)), ring(bevel, s * (top - 0.0015)), ring(flat, s * top), ring(middle, s * top), ring([t.middle], s * top)], t.color, { flip });
  }
  return out.done();
}

/** The outline of some circles together, seen from the origin, each made larger by `more`. Goes round against the clock. */
export function union(discs: Print['discs'], more: number, points: number): P2[] {
  return Array.from({ length: points }, (_, i): P2 => {
    const a = (2 * Math.PI * i) / points;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const t = Math.max(...discs.map(({ at, r }) => {
      const along = at[0] * c + at[1] * s;
      const d = (r + more) ** 2 - (at[0] ** 2 + at[1] ** 2 - along ** 2);
      return d < 0 ? 0 : along + Math.sqrt(d);
    }));
    return [t * c, t * s];
  });
}

export function blackRing({ discs, ring: width, half }: Print): BuiltPart {
  const out = new MeshBuilder();
  const at = (more: number, h: number): Vec3[] => union(discs, more, 720).map((p) => lay(p, h));
  for (const s of [1, -1]) {
    const flip = s < 0;
    out.skin([at(TONGUE, 0), at(TONGUE, s * (half - STEP - DEEP)), at(GROOVE, s * (half - STEP - DEEP + 0.002)), at(GROOVE, s * (half - 0.01)), at(GROOVE + 0.003, s * (half - 0.003)), at(GROOVE + 0.012, s * half), at(width - 0.05, s * half)], -1, { flip: !flip });
    // The outer edge is broken.
    out.skin([at(width - 0.05, s * half), at(width - 0.02, s * (half - 0.008)), at(width - 0.006, s * (half - 0.028)), at(width, s * (half - 0.055)), at(width, 0)], -1, { flip: !flip });
  }
  return out.done();
}
