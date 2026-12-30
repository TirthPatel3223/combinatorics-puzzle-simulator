/**
 * Stickers of a ball. The ball round a sticker is unrolled stereographically: circles stay circles there, and widths stay
 * the same to a few hundredths. So a border is every cut's circle a little smaller or larger, just as on a flat face.
 */

import type { CrossSection, Manifold, ManifoldToplevel } from 'manifold-3d';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import { crispCorner } from '../../render/crisp';
import { type Model, type Shape, basis } from '../model';
import { drawn } from './art';
import { type P2, nearest } from './outline';
import type { RoundBody } from './body';

type Keep = <T extends { delete(): void }>(m: T) => T;
type Ring = [number, number][];

const SEGS = 160;
/** The ball itself as the body every piece is cut from. */
export const globe = (radius: number): RoundBody => ({
  distance: (p) => length(p) - radius,
  normal: normalize,
  mesh: (wasm) => wasm.Manifold.sphere((radius * 2) / (1 + Math.cos(Math.PI / SEGS)), SEGS),
});

export interface Patch {
  /** Outlines and holes in the unrolled plane. */
  readonly loops: readonly (readonly P2[])[];
  /** Back onto the unit ball. */
  readonly at: (x: number, y: number) => Vec3;
}

/** The sticker of a shape in its k-th colour field. */
export function ballSticker(wasm: ManifoldToplevel, model: Model, shape: Shape, k: number, keep: Keep): Patch[] {
  const { CrossSection: C } = wasm;
  const { look, solid, frames } = model.spec;
  const c = normalize(shape.middles[k]);
  const [u, w] = basis(c);
  const at = (x: number, y: number): Vec3 => {
    const q = (x * x + y * y) / 4;
    return scale(add(scale(c, 1 - q), add(scale(u, x), scale(w, y))), 1 / (1 + q));
  };
  const flat = (p: Vec3): P2 => {
    const d = 2 / (1 + dot(p, c));
    return [d * dot(p, u), d * dot(p, w)];
  };
  /** Everything within angle `half` of the direction a. */
  const disc = (a: Vec3, half: number): CrossSection | null => {
    if (half <= 0) return null;
    const tilt = Math.acos(Math.max(-1, Math.min(1, dot(a, c))));
    const across = sub(a, scale(c, dot(a, c)));
    const way = length(across) < 1e-9 ? 0 : Math.atan2(dot(across, w), dot(across, u));
    const [lo, hi] = [2 * Math.tan((tilt - half) / 2), 2 * Math.tan((tilt + half) / 2)];
    const r = (hi - lo) / 2;
    const n = Math.min(1600, Math.max(96, Math.ceil(Math.PI / Math.sqrt(4e-5 / r))));
    const [x, y] = [((hi + lo) / 2) * Math.cos(way), ((hi + lo) / 2) * Math.sin(way)];
    return keep(new C(Array.from({ length: n }, (_, i): [number, number] => [x + r * Math.cos((2 * Math.PI * i) / n), y + r * Math.sin((2 * Math.PI * i) / n)]), 'NonZero'));
  };
  const field = shape.faces[k];
  const { corners } = solid.faces[field];
  // Where a part has one colour throughout, its fields' borders do not count.
  const sides = model.isWhole(shape.inside) ? [] : corners.map((p, i) => normalize(cross(p, corners[(i + 1) % corners.length])));
  /** What is left with this much taken off for the border, and corners this round. */
  const outline = (corner: number): P2[][] => {
    const inset = look.border + corner;
    let area = sides.length ? disc(sides[0], Math.PI / 2 - inset)! : disc(c, 1.2)!;
    for (const m of sides.slice(1)) area = keep(area.intersect(disc(m, Math.PI / 2 - inset)!));
    for (const i of [...shape.inside, ...shape.outside]) {
      const { a, surface } = model.walls[i];
      if (surface.kind !== 'cone') throw new Error('A ball is cut by cones');
      const isIn = shape.inside.includes(i);
      const d = disc(a, surface.w + (isIn ? -inset : inset));
      if (!d) return [];
      area = keep(isIn ? area.intersect(d) : area.subtract(d));
    }
    const whole = keep(keep(area.offset(corner, 'Round', 2, 40)).simplify(2e-5));
    const parts = whole.toPolygons().map((q) => q.map((p): P2 => [p[0], p[1]]));
    return parts.length < 2 ? parts : nearest(parts, 0, 0);
  };
  // A narrow strip has smaller corners.
  const size = (l: readonly P2[][]) => l.reduce((sum, q) => sum + Math.abs(q.reduce((a, [x, y], i) => a + x * q[(i + 1) % q.length][1] - q[(i + 1) % q.length][0] * y, 0) / 2), 0);
  const sharp = size(outline(1e-3));
  const mine = [1, 0.7, 0.45, 0.25, 0.1].map((f) => outline(crispCorner(look.border, look.corner) * f)).find((l) => l.length === 1 && size(l) > 0.85 * sharp) ?? outline(1e-3);
  const layers = model.spec.families.flatMap((f, family) => f.cuts.map((_, layer) => [family, layer]));
  const within = layers.map(([family, layer]) => shape.inside.filter((i) => model.walls[i].family === family && model.walls[i].layer === layer).length);
  const kind = frames?.on(within, field) ?? null;
  const spots = (frames?.spots?.at ?? []).filter((p) => dot(p, c) > 0.5);
  return mine.map((loop) => {
    if (!kind && !spots.length) return { loops: [loop], at };
    let own = keep(new C([loop.map((p): [number, number] => [p[0], p[1]])], 'NonZero'));
    for (const p of spots) own = keep(own.subtract(disc(p, frames!.spots!.r)!));
    if (spots.length) own = keep(keep(keep(own.offset(-0.004, 'Round', 2, 32)).offset(0.004, 'Round', 2, 32)).simplify(2e-5));
    if (!kind) return { loops: own.toPolygons().map((q) => q.map((p): P2 => [p[0], p[1]])), at };
    const { rim } = frames!;
    let cut: CrossSection;
    if (kind && kind !== 'rim' && kind !== 'star') cut = drawn(wasm, keep, kind, own, model, shape, field, flat);
    else if (kind === 'rim') {
      const r = look.corner * 0.7;
      cut = keep(own.subtract(keep(keep(own.offset(-rim - r, 'Miter', 4, 32)).offset(r, 'Round', 2, 32))));
    } else {
      // A star with an arm to every corner of the piece, and round notches between them.
      const arms = model.walls.filter((q) => q.axis < 0 && q.within === shape.inside[0]);
      const tips = arms.map((q) => flat(q.a)).map(([x, y]) => Math.atan2(y, x) + Math.PI / arms.length);
      const reach = Math.max(...loop.map(([x, y]) => Math.hypot(x, y)));
      const arm = 0.107 * reach;
      const bars = tips.map((t): Ring => [[0, -arm], [reach, -arm], [reach, arm], [0, arm]].map(([x, y]) => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)]));
      const middle = Array.from({ length: 48 }, (_, i): [number, number] => [0.33 * reach * Math.cos((i * Math.PI) / 24), 0.33 * reach * Math.sin((i * Math.PI) / 24)]);
      const star = keep(keep(new C([middle, ...bars], 'NonZero')).intersect(own));
      const r = 0.08 * reach;
      cut = keep(keep(keep(star.offset(r, 'Round', 2, 40)).offset(-1.9 * r, 'Round', 2, 40)).offset(0.9 * r, 'Round', 2, 40));
    }
    return { loops: cut.toPolygons().map((q) => q.map((p): P2 => [p[0], p[1]])), at };
  });
}

/** A sticker as a thin plate between two heights over the middle of the ball, fine enough to look round. */
export function plateOnBall(wasm: ManifoldToplevel, patch: Patch, low: number, high: number, keep: Keep): Manifold {
  const flat = keep(new wasm.CrossSection(patch.loops.map((l) => l.map((p): [number, number] => [p[0], p[1]])), 'EvenOdd'));
  return keep(
    keep(keep(flat.extrude(0.01)).refineToLength(0.06)).warp((v) => {
      const p = scale(patch.at(v[0], v[1]), v[2] > 0.005 ? high : low);
      [v[0], v[1], v[2]] = p;
    }),
  );
}
