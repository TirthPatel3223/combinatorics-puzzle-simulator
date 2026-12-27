/** The pieces of a puzzle: every block of the mechanism cut out of its body. */

import { type Mat3, type Vec3, add, axisAngleMat3, dot, length, mat3Vec, normalize, scale, sub } from '../puzzle/vec';
import { type Surf, gap, normalAt, polygonOf, swell } from './surface';
import { type Plane, type Solid, areaOf, box, clip, clipPolygon, cornersOf, middleOf } from './convex';
import type { Block, Spec } from './spec';

/** What a facet of a piece lies on: a face of its body, or a wall between two pieces. */
export type Tag = { readonly face: number } | { readonly wall: number };

export interface Spot {
  readonly p: Vec3;
  readonly face: number;
}

export interface Piece {
  readonly block: Block;
  /** Its facets; a body with an outline is cut into slices. */
  readonly solid: Solid<Tag>;
  /** Its corners (of a close flat copy, if the piece is curved). */
  readonly hull: readonly Vec3[];
  /** Points on the outside of the puzzle. */
  readonly spots: readonly Spot[];
  readonly center: Vec3;
  /** Faces of its body that it shows. */
  readonly faces: readonly number[];
  readonly curved: boolean;
}

const evenly = (count: number): Vec3[] => {
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: count }, (_, i): Vec3 => {
    const y = 1 - (2 * i + 1) / count;
    const r = Math.sqrt(1 - y * y);
    return [Math.cos(golden * i) * r, y, Math.sin(golden * i) * r];
  });
};
const DIRS = evenly(420);

/** Planes that touch a curved surface all over; one plane if it is flat. */
export function touching(s: Surf): Plane[] {
  if (s.kind === 'plane') return [{ n: s.n, d: s.d }];
  if (s.kind === 'ball' || s.kind === 'ridged') return DIRS.map((n) => ({ n, d: dot(n, s.c) + s.r }));
  if (s.kind === 'wavy') {
    const n = [0, 0, 0];
    n[s.k] = s.side;
    // It is highest in the middle; what lies lower is cut off by the body's own bounds.
    return [{ n: n as unknown as Vec3, d: s.f[0] }];
  }
  if (s.kind === 'puffed') {
    return DIRS.map((d) => {
      const { g } = swell(s, d);
      const l = length(g);
      return { n: scale(g, 1 / l), d: 1 / l };
    });
  }
  if (s.kind === 'outline') throw new Error('An outline need not be convex: see solidsOf');
  const u = normalAt(s, add(s.q, Math.abs(s.a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  return Array.from({ length: 72 }, (_, i): Plane => {
    const n = mat3Vec(axisAngleMat3(s.a, (i * Math.PI) / 36), u);
    return { n, d: dot(n, s.q) + s.r };
  });
}

/** The frame of a block: the mechanism's, turned with its layer. */
export function frameOf({ axes, main }: Pick<Spec, 'axes' | 'main'>, turn = 0): readonly [Vec3, Vec3, Vec3] {
  if (!turn) return axes;
  const m: Mat3 = axisAngleMat3(axes[main], (turn * Math.PI) / 180);
  return [mat3Vec(m, axes[0]), mat3Vec(m, axes[1]), mat3Vec(m, axes[2])];
}

/** The walls of a block, each `inset` further in. */
export function wallsOf(spec: Pick<Spec, 'axes' | 'main'>, block: Block, inset = 0): Plane[] {
  const f = frameOf(spec, block.turn);
  const out: Plane[] = [];
  for (let k = 0; k < 3; k++) {
    if (Number.isFinite(block.hi[k])) out.push({ n: f[k], d: block.hi[k] - inset });
    if (Number.isFinite(block.lo[k])) out.push({ n: scale(f[k], -1), d: -block.lo[k] - inset });
  }
  return out;
}

export function solidOf(spec: Spec, block: Block, inset = 0, sunk = 0, within: readonly Plane[] = []): Solid<Tag> {
  let solid: Solid<Tag> = box<Tag>(9, { wall: -1 });
  for (const p of [...(spec.bodies[block.body].within ?? []), ...within]) solid = clip(solid, p, { wall: -1 });
  wallsOf(spec, block, inset).forEach((p, i) => {
    solid = clip(solid, p, { wall: i });
  });
  const seen: Surf[] = [];
  spec.bodies[block.body].faces.forEach(({ s }, face) => {
    if (seen.includes(s)) return;
    seen.push(s);
    if (s.kind === 'outline') {
      // The side of the slice, which comes last.
      if (solid.length) solid = clip(solid, within[within.length - 1], { face });
      return;
    }
    for (const p of touching(s)) if (solid.length) solid = clip(solid, { n: p.n, d: p.d - sunk }, { face });
  });
  return solid;
}

/** A piece as convex solids: one, or thin slices of a body with an outline. */
function solidsOf(spec: Spec, block: Block): Solid<Tag>[] {
  const round = spec.bodies[block.body].faces.find((f) => f.s.kind === 'outline')?.s;
  if (round?.kind !== 'outline') return [solidOf(spec, block)];
  const rim = polygonOf(round, 144);
  return rim.map(([x, y], i) => {
    const [a, b] = rim[(i + 1) % rim.length];
    const side = normalize([b - y, x - a, 0]);
    return solidOf(spec, block, 0, 0, [{ n: normalize([y, -x, 0]), d: 0 }, { n: normalize([-b, a, 0]), d: 0 }, { n: side, d: dot(side, [x, y, 0]) }]);
  });
}

/** The parts of a facet that belong to the faces with its surface. */
export function partsOf(spec: Spec, body: number, facet: { readonly tag: Tag; readonly pts: readonly Vec3[] }): { face: number; pts: Vec3[] }[] {
  if (!('face' in facet.tag)) return [];
  const { faces } = spec.bodies[body];
  const { s } = faces[facet.tag.face];
  return faces.flatMap((f, face) => {
    if (f.s !== s) return [];
    let pts = [...facet.pts];
    for (const o of f.only ?? []) if (pts.length && o.kind === 'plane') pts = clipPolygon(pts, o);
    return pts.length > 2 ? [{ face, pts }] : [];
  });
}

/** Smaller parts of a face than this are the rounding of numbers. */
const SPECK = 2e-5;

export class Model {
  readonly pieces: readonly Piece[];
  /** The body lies within this of its middle. */
  readonly radius: number;
  /** The distinct axis ends, for the names on the stage. */
  readonly ends: ReadonlyArray<{ readonly axis: Vec3; readonly grips: readonly number[] }>;
  /** Radius of the ball that fills the inside. */
  readonly core: number;

  constructor(readonly spec: Spec) {
    this.pieces = spec.blocks.flatMap((block): Piece[] => {
      const solid = solidsOf(spec, block).flat();
      if (!solid.length) return [];
      const own = spec.bodies[block.body].faces;
      // Rounded inner corners are carved, too.
      const carved = !!spec.look.inner && (spec.bodies[block.body].skin ?? spec.look.skin) === 'paint';
      const area = new Map<number, number>();
      const spots: Spot[] = [];
      for (const facet of solid) {
        for (const { face, pts } of partsOf(spec, block.body, facet)) {
          if (own[face].color < 0) continue;
          const a = areaOf(pts);
          if (a < 1e-9) continue;
          area.set(face, (area.get(face) ?? 0) + a);
          const c = middleOf(pts);
          const { s } = own[face];
          for (const p of s.kind === 'plane' ? [c, ...pts.map((q) => add(scale(c, 0.35), scale(q, 0.65)))] : [c]) {
            let q = p;
            for (let i = 0; i < (s.kind === 'wavy' || s.kind === 'ridged' ? 6 : 1); i++) q = sub(q, scale(normalAt(s, q), gap(s, q)));
            spots.push({ p: q, face });
          }
        }
      }
      const faces = [...area].filter(([, a]) => a > SPECK).map(([f]) => f).sort((a, b) => a - b);
      // Blocks wholly inside belong to the core.
      if (!faces.length) return [];
      const hull = cornersOf(solid);
      return [{ block, solid, hull, spots: thin(spots.filter((s) => faces.includes(s.face)), 24), center: middleOf(hull), faces, curved: carved || own.some((f) => f.s.kind !== 'plane' || (f.only && !f.split)) }];
    });
    this.radius = this.pieces.reduce((m, p) => Math.max(m, ...p.hull.map((q) => length(sub(q, spec.middle)))), 0);
    this.core = Math.min(...spec.cuts.map((c) => (c.length ? Math.min(Math.abs(c[0]), Math.abs(c[c.length - 1])) : Infinity)));

    const ends: { axis: Vec3; grips: number[] }[] = [];
    spec.grips.forEach((g, i) => {
      const at = ends.find((e) => dot(e.axis, g.axis) > 0.9999);
      if (at) at.grips.push(i);
      else ends.push({ axis: g.axis, grips: [i] });
    });
    this.ends = ends;
  }

  gripNamed(name: string): number {
    return this.spec.grips.findIndex((g) => g.name === name);
  }

  get stickerCount(): number {
    return this.pieces.reduce((n, p) => {
      const { skin, faces } = this.spec.bodies[p.block.body];
      if ((skin ?? this.spec.look.skin) === 'paint') return n;
      // The parts of a sticker of several colours lie on one side: they count once.
      return n + new Set(p.faces.map((i) => (faces[i].split ? JSON.stringify(faces[i].s) : i))).size;
    }, 0);
  }
}

const thin = <T>(list: readonly T[], most: number): T[] => (list.length <= most ? [...list] : Array.from({ length: most }, (_, i) => list[Math.floor((i * list.length) / most)]));
