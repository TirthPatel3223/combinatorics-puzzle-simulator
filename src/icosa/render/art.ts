/** Drawn stickers of the Big Stingray and the Icosahedron Chaotic, on the plane a ball's sticker is unrolled to (globe.ts). */

import type { CrossSection, ManifoldToplevel } from 'manifold-3d';
import { type Vec3, add, cross, dot, normalize, scale, sub } from '../../puzzle/vec';
import { F, V } from '../frame';
import type { Model, Shape } from '../model';
import type { P2 } from './outline';

/**
 * A ray without its mouth, and its head with one; a cross on what does not turn; an arrow to the
 * part whose cuts do not fit; the middle of a part with two stickers to a colour. */
export type ArtKind = 'ray' | 'head' | 'cross' | 'arrow' | 'halves';

type Keep = <T extends { delete(): void }>(m: T) => T;

/**
 * The outline of a ray: its wings and its tail, traced off the maker's photo unrolled round the middle between the head's axis
 * (upwards) and the tail's. 700 steps are 48 degrees, and y runs down.
 */
const RAY: readonly P2[] = [
  [605, 40], [612, 190], [592, 240], [574, 285], [547, 330], [512, 385], [490, 408], [467, 418], [440, 440], [405, 462], [368, 480], [362, 505], [350, 535], [337, 561], [329, 562],
  [327, 553], [333, 525], [336, 500], [335, 478], [297, 462], [262, 440], [238, 419], [214, 408], [190, 385], [155, 330], [128, 285], [110, 240], [90, 190], [97, 40],
];
const MOUTH: readonly P2[] = [[338, 139], [330, 143], [334, 168], [375, 167], [379, 140], [370, 143]];
const MOUTH_WIDE = 4;
const STEP = (24 * Math.PI) / 180 / 350;

export function drawn(
  wasm: ManifoldToplevel, keep: Keep, kind: ArtKind, own: CrossSection, model: Model, shape: Shape, field: number, flat: (p: Vec3) => P2,
): CrossSection {
  const { CrossSection: C } = wasm;
  const pts = (l: readonly P2[]) => l.map((p): [number, number] => [p[0], p[1]]);
  /** A line with round ends. */
  const line = (l: readonly P2[], half: number) =>
    keep(C.union(l.slice(1).map((q, i) => {
      const p = l[i];
      const at = Math.atan2(q[1] - p[1], q[0] - p[0]);
      const end = ([x, y]: P2, from: number) => Array.from({ length: 13 }, (_, k): [number, number] => [x + half * Math.cos(from + (k * Math.PI) / 12), y + half * Math.sin(from + (k * Math.PI) / 12)]);
      return keep(new C([[...end(q, at - Math.PI / 2), ...end(p, at + Math.PI / 2)]], 'NonZero'));
    })));
  const { n } = model.spec.solid.faces[field];
  if (kind === 'ray' || kind === 'head') {
    const nearest = (l: readonly { readonly a: Vec3 }[]) => l.reduce((p, q) => (dot(q.a, n) > dot(p.a, n) ? q : p)).a;
    const [v, f] = [nearest(V), nearest(F)];
    const c = normalize(add(v, f));
    const up = normalize(sub(f, scale(c, dot(f, c))));
    const right = cross(up, c);
    const at = ([px, py]: P2): P2 => {
      const [x, y] = [(px - 350) * STEP, (350 - py) * STEP];
      const q = (x * x + y * y) / 4;
      return flat(scale(add(scale(c, 1 - q), add(scale(right, x), scale(up, y))), 1 / (1 + q)));
    };
    if (kind === 'head') return keep(own.subtract(line(MOUTH.map(at), MOUTH_WIDE * STEP)));
    const cut = keep(own.intersect(keep(new C([pts(RAY.map(at))], 'NonZero'))));
    const r = 0.0045;
    return keep(keep(keep(keep(cut.offset(-r, 'Round', 2, 32)).offset(2 * r, 'Round', 2, 32)).offset(-r, 'Round', 2, 32)).simplify(2e-5));
  }
  if (kind === 'halves') {
    // Cut from the middle of the part to that of the field.
    const [p, q] = [flat(normalize(shape.center)), flat(n)];
    const cut = keep(own.subtract(line([p, q], model.spec.look.border)));
    const r = model.spec.look.corner;
    return keep(keep(keep(cut.offset(-r, 'Round', 2, 32)).offset(r, 'Round', 2, 32)).simplify(2e-5));
  }
  if (kind === 'cross') {
    const [a, b] = [0.103, 0.028];
    const bar = (t: number) => line([[-a, 0], [a, 0]].map(([x]): P2 => [x * Math.cos(t), x * Math.sin(t)]), b);
    return keep(own.subtract(keep(bar(Math.PI / 4).add(bar(-Math.PI / 4)))));
  }
  // The neighbour that shares this corner: the arrow points at it, away from the part whose cuts these are.
  const held = shape.inside.filter((i) => model.walls[i].axis < 0).map((i) => model.walls[i].a);
  const to = held.find((a) => model.axes.some((x) => dot(x.a, a) > 1 - 1e-6))!;
  const [x, y] = flat(to);
  const [cx, cy] = flat(normalize(shape.center));
  const t = Math.atan2(y - cy, x - cx);
  const arrow = ([[0.026, 0], [0.003, 0.0165], [0.003, 0.0085], [-0.024, 0.0085], [-0.024, -0.0085], [0.003, -0.0085], [0.003, -0.0165]] as const).map(
    ([p, q]): [number, number] => [cx + p * Math.cos(t) - q * Math.sin(t), cy + p * Math.sin(t) + q * Math.cos(t)],
  );
  return keep(own.subtract(keep(new C([arrow], 'NonZero'))));
}
