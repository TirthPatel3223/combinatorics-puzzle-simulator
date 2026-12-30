/** The pieces of a puzzle: every block of the mechanism cut out of its body. */

import { type Mat3, type Vec3, add, axisAngleMat3, cross, dot, length, mat3Vec, normalize, scale, sub } from '../puzzle/vec';
import { type Scoop, type Surf, across, dip, gap, normalAt, polygonOf, roofAt, swell } from './surface';
import { type Plane, type Solid, areaOf, box, clip, clipPolygon, cornersOf, middleOf } from './convex';
import type { Block, Face, Spec } from './spec';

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
  /** What must not lie across a cut that opens: its corners, or those of its box if the core goes by that. */
  readonly reach: readonly Vec3[];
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
  if (s.kind === 'bend') {
    return Array.from({ length: 17 }, (_, i): Plane => {
      const t = (i * Math.PI) / 32;
      const n = add(scale(s.u, Math.cos(t)), scale(s.w, Math.sin(t)));
      return { n, d: (s.d - s.r) * Math.cos(t) + ((s.e ?? s.d) - s.r) * Math.sin(t) + s.r };
    });
  }
  // Hollowed out of the body: no plane touches it from outside.
  if (s.kind === 'scoop') return [];
  if (s.kind === 'outline' || s.kind === 'roof') throw new Error('An outline need not be convex: see solidsOf');
  if (s.kind === 'region') throw new Error('A region only splits a face');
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
  // The last of these is the outside of the slice, cut below with the face's own tag.
  for (const p of [...(spec.bodies[block.body].within ?? []), ...within.slice(0, -1)]) solid = clip(solid, p, { wall: -1 });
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
    if (s.kind === 'roof') {
      // Along the middle of the slice the height bends only downwards.
      const [a, b] = within;
      const [x, y] = normalize([b.n[1] - a.n[1], a.n[0] - b.n[0], 0]);
      for (let r = 0.05; r < s.tip; r += 0.12) {
        const [h, dx, dy] = roofAt(s, r * x, r * y);
        const fall = dx * x + dy * y;
        for (const z of [1, -1]) {
          const n = normalize([-fall * x, -fall * y, z]);
          if (solid.length) solid = clip(solid, { n, d: dot(n, [r * x, r * y, z * h]) - sunk }, { face });
        }
      }
      return;
    }
    for (const p of touching(s)) if (solid.length) solid = clip(solid, { n: p.n, d: p.d - sunk }, { face });
  });
  return solid;
}

/** The corners of a block, its open sides drawn out as far as those of a piece inside a cube. */
function boxOf(spec: Spec, { lo, hi, turn }: Block): Vec3[] {
  const f = frameOf(spec, turn);
  const ends = f.map((_, k) => [Math.max(lo[k], -OUT), Math.min(hi[k], OUT)]);
  return ends[0].flatMap((x) => ends[1].flatMap((y) => ends[2].map((z) => add(add(scale(f[0], x), scale(f[1], y)), scale(f[2], z)))));
}
const OUT = 1.5;

/** A piece as convex solids: one, or thin slices of a body with an outline. */
function solidsOf(spec: Spec, block: Block): Solid<Tag>[] {
  const round = spec.bodies[block.body].faces.find((f) => f.s.kind === 'outline')?.s;
  if (round?.kind !== 'outline') return [solidOf(spec, block)];
  // A star's tips and notches lie at whole slices.
  const rim = polygonOf(round, spec.bodies[block.body].faces.some((f) => f.s.kind === 'roof') ? 180 : 144);
  return rim.map(([x, y], i) => {
    const [a, b] = rim[(i + 1) % rim.length];
    const side = normalize([b - y, x - a, 0]);
    return solidOf(spec, block, 0, 0, [{ n: normalize([y, -x, 0]), d: 0 }, { n: normalize([-b, a, 0]), d: 0 }, { n: side, d: dot(side, [x, y, 0]) }]);
  });
}

/** The part of a hollow strip that a block shows, by its size and some points on it. */
function stripOf(spec: Spec, block: Block, s: Scoop): { area: number; points: Vec3[] } {
  const walls = wallsOf(spec, block);
  const others = spec.bodies[block.body].faces.filter((f) => f.s !== s && f.s.kind !== 'scoop');
  const [n, m] = [100, 24];
  const points: Vec3[] = [];
  let area = 0;
  for (let i = 0; i < n; i++) {
    const along = (2 * (i + 0.5)) / n - 1;
    const [x, y] = [dip(s.r, along)[0], dip(s.r, -along)[0]];
    for (let j = 0; j < m; j++) {
      const t = (j + 0.5) / m;
      const p = add(s.at, add(scale(s.a, along), add(scale(s.u, 1 - x * across(s.dent, t)), scale(s.w, 1 - y * t))));
      if (walls.some((w) => dot(w.n, p) > w.d) || others.some((f) => gap(f.s, p) > 1e-9)) continue;
      // Another strip may have taken this part away.
      if (spec.bodies[block.body].faces.some((f) => f.s !== s && f.s.kind === 'scoop' && gap(f.s, p) > 0)) continue;
      area += ((2 / n) * Math.hypot(x, y)) / m;
      points.push(p);
    }
  }
  return { area, points };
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
    if (pts.length < 3) return [];
    const regions = (f.only ?? []).filter((o) => o.kind === 'region');
    if (!regions.length) return [{ face, pts }];
    // A part with a curved border, as triangles.
    return within(pts, regions).map((t) => ({ face, pts: t }));
  });
}

/**
 * The part of a convex polygon inside all of some regions: triangles that lie clearly inside, and near a border small
 * ones whose middles are inside. A region's value is taken to change no faster than the distance.
 */
function within(pts: readonly Vec3[], regions: readonly Surf[], most = 0.04): Vec3[][] {
  const out: Vec3[][] = [];
  const split = (a: Vec3, b: Vec3, c: Vec3) => {
    const mid = scale(add(add(a, b), c), 1 / 3);
    const far = Math.max(...regions.map((o) => gap(o, mid)));
    const reach = Math.max(length(sub(a, mid)), length(sub(b, mid)), length(sub(c, mid)));
    if (far > reach) return;
    const sides = [length(sub(b, a)), length(sub(c, b)), length(sub(a, c))];
    const long = Math.max(...sides);
    if (far < -reach || long <= most) return void (far < 0 && out.push([a, b, c]));
    const [p, q, r] = long === sides[0] ? [a, b, c] : long === sides[1] ? [b, c, a] : [c, a, b];
    const m = scale(add(p, q), 0.5);
    split(p, m, r);
    split(m, q, r);
  };
  for (let i = 1; i + 1 < pts.length; i++) split(pts[0], pts[i], pts[i + 1]);
  return out;
}

/** Smaller parts of a face than this are the rounding of numbers. */
const SPECK = 2e-5;
/** The same on a ball or pillow, which is cut out of many small planes here. */
const CURVED_SPECK = 3e-4;

/** Smaller than this a sticker would not be there. */
export const LEAST = 0.0009;
/** Whether a part of a flat face has room for a sticker, with the narrowest border one gets. */
function holdsSticker(pts: readonly Vec3[], border: number): boolean {
  const n = pts.reduce((s: Vec3, p, i) => add(s, cross(sub(p, pts[0]), sub(pts[(i + 1) % pts.length], pts[0]))), [0, 0, 0]);
  if (length(n) < 1e-9) return false;
  let left = [...pts];
  pts.forEach((a, i) => {
    const side = sub(pts[(i + 1) % pts.length], a);
    if (length(side) < 1e-6 || left.length < 3) return;
    const out = normalize(cross(side, n));
    left = clipPolygon(left, { n: out, d: dot(out, a) - 0.45 * border });
  });
  return left.length > 2 && areaOf(left) > LEAST;
}

export class Model {
  readonly pieces: readonly Piece[];
  /** The body lies within this of its middle. */
  readonly radius: number;
  /** The distinct axis ends, for the names on the stage. */
  readonly ends: ReadonlyArray<{ readonly axis: Vec3; readonly grips: readonly number[] }>;
  /** Radius of the ball that fills the inside. */
  readonly core: number;
  /** Faces too small for a sticker. */
  private slivers = 0;

  constructor(readonly spec: Spec) {
    this.pieces = spec.blocks.flatMap((block): Piece[] => {
      const solid = solidsOf(spec, block).flat();
      if (!solid.length) return [];
      const own = spec.bodies[block.body].faces;
      // Corners rounded at the crossings are carved, too.
      const carved = !!spec.look.crossing && (spec.bodies[block.body].skin ?? spec.look.skin) === 'paint';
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
      own.forEach(({ s, color }, face) => {
        if (s.kind !== 'scoop' || color < 0) return;
        const strip = stripOf(spec, block, s);
        if (strip.area < LEAST) return;
        area.set(face, strip.area);
        spots.push(...strip.points.map((p) => ({ p, face })));
      });
      // A part with a curved border is measured by small triangles: less than a sticker's worth is none.
      const least = (f: Face) => (f.only?.some((o) => o.kind === 'region') ? LEAST : f.s.kind === 'ball' || f.s.kind === 'puffed' ? CURVED_SPECK : SPECK);
      const faces = [...area].filter(([f, a]) => a > least(own[f])).map(([f]) => f).sort((a, b) => a - b);
      // Counted for the flat puzzles whose stickers keep an even border (`inner`), where it is exactly what is drawn.
      if (spec.look.inner) {
        const parts = solid.flatMap((f) => partsOf(spec, block.body, f));
        this.slivers += faces.filter((f) => !parts.some((q) => q.face === f && holdsSticker(q.pts, spec.look.border))).length;
      }
      // Blocks wholly inside belong to the core.
      if (!faces.length) return [];
      const hull = cornersOf(solid);
      return [{ block, solid, hull, reach: spec.thin ? boxOf(spec, block) : hull, spots: own.some((f) => f.s.kind === 'scoop') ? faces.flatMap((f) => thin(spots.filter((s) => s.face === f), 12)) : thin(spots.filter((s) => faces.includes(s.face)), 24), center: middleOf(hull), faces, curved: carved || !!spec.look.cross || own.some((f) => f.s.kind !== 'plane' || (f.only && !f.split)) }];
    });
    this.radius = this.pieces.reduce((m, p) => Math.max(m, ...p.hull.map((q) => length(sub(q, spec.middle)))), 0);
    const inner = Math.min(...spec.cuts.map((c) => (c.length ? Math.min(Math.abs(c[0]), Math.abs(c[c.length - 1])) : Infinity)));
    // Under the holes that round corners leave where four pieces meet it reaches further out, or one could look through.
    this.core = spec.look.cross ? inner * Math.SQRT2 + 0.7 * Math.max(...spec.look.cross) : inner;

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
    }, 0) - this.slivers;
  }
}

const thin = <T>(list: readonly T[], most: number): T[] => (list.length <= most ? [...list] : Array.from({ length: most }, (_, i) => list[Math.floor((i * list.length) / most)]));
