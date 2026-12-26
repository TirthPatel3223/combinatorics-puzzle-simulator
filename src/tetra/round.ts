import { stored } from '../render/modelStore';
import { type Vec3, add, cross, dot, length, mat3Mul, mat3Vec, normalize, scale, sub } from '../puzzle/vec';
import { OrientationTable } from '../quantum4/orient';
import type { Mat3 } from '../puzzle/vec';
import { VIEW_RADIUS } from './config';
import { TETRA_GROUP } from './directions';
import type { Cut, Grip, TetraModel, TetraPiece, TetraTile } from './pieces';
import type { TetraSpec } from './specs';

/**
 * Puzzles whose cuts are surfaces of revolution round the turning axes. A piece is a list of regions: it lies
 * inside some and outside others. Every region knows its signed distance (negative inside), so the same
 * description drives the turning rules, the photo fit and the meshes (render/csg.ts).
 */
export type Region =
  | { readonly type: 'half'; readonly n: Vec3; readonly d: number }
  /** The space between flat faces: `n . x <= d` for all of them. */
  | { readonly type: 'solid'; readonly faces: ReadonlyArray<{ readonly n: Vec3; readonly d: number }> }
  /** A free form, the same after every turn of the puzzle: `key` names it, `value` is its signed distance, all of it within `reach`. */
  | { readonly type: 'form'; readonly key: string; readonly value: (p: Vec3) => number; readonly reach: number }
  | { readonly type: 'ball'; readonly c: Vec3; readonly r: number }
  | { readonly type: 'cone'; readonly n: Vec3; readonly angle: number }
  /** Inside a cylinder round `n` and above the floor `n . x = lo`. */
  | { readonly type: 'cup'; readonly n: Vec3; readonly r: number; readonly lo: number }
  /** Turned on a lathe round `n`: above the line of `profile`, points [radius, height] from the axis outwards. */
  | { readonly type: 'lathe'; readonly n: Vec3; readonly profile: ReadonlyArray<readonly [number, number]> }
  /**
   * Turned on a lathe round `n`: inside a closed outline of points [radius, height]; its line along the axis is no border.
   * `drawn` is a hair off the outline, for solids: where two cuts share a groove one of them has to win.
   */
  | { readonly type: 'spin'; readonly n: Vec3; readonly outline: ReadonlyArray<readonly [number, number]>; readonly drawn?: ReadonlyArray<readonly [number, number]> }
  /** A thin round groove between radius `r` and `r + width`, down to `n . x = lo`. */
  | { readonly type: 'tube'; readonly n: Vec3; readonly r: number; readonly width: number; readonly lo: number }
  /** A conical gear with its tip at the centre: `teeth` teeth round `n`, one of them towards `to` (angles in radians). */
  | {
      readonly type: 'gear'; readonly n: Vec3; readonly to: Vec3; readonly teeth: number;
      readonly mean: number; readonly height: number; readonly square: number; readonly slim: number;
    }
  /** The Platypus: four columns that flow into each other. */
  | { readonly type: 'columns'; readonly r: number; readonly h: number; readonly blend: number };

export interface Constraint {
  readonly region: Region;
  readonly inside: boolean;
  /** Colours when it is an outside surface of the puzzle; the colour of a spot is `RoundDef.colourAt`. */
  readonly outer?: boolean;
}

export interface RoundKind {
  readonly name: string;
  readonly parts: readonly Constraint[];
  /** Where the piece and its copies sit. */
  readonly at: readonly Mat3[];
  /** A point on each of its coloured faces. */
  readonly tiles: readonly Vec3[];
  /** Only the lumps within this angle of the middle of a face belong to the piece. */
  readonly within?: number;
  /** Points that decide which layers the piece belongs to, where its real outline reaches across the cuts. */
  readonly stands?: readonly Vec3[];
  /** A part of the inside that shows no colour (only from the piece finder). */
  readonly hidden?: boolean;
  /** Axes of the turning parts whose cuts lie on the piece (only for puzzles that jumble). */
  readonly turns?: readonly Vec3[];
  /** Stickers of a shape of their own: these parts in place of `parts`, and the border along the puzzle's edges. */
  readonly sticker?: { readonly parts: readonly Constraint[]; readonly rim: number };
  /** A gear: how far it turns round the grip's axis, and round its own one, for every unit the layer turns. */
  readonly gear?: { readonly along: number; readonly spin: number; readonly axis: Vec3 };
}

export interface RoundDef {
  readonly kinds: readonly RoundKind[];
  /** Signed distance to the outside of the solved puzzle. */
  readonly shell: (p: Vec3) => number;
  readonly colourAt: (p: Vec3) => number;
  /** The region a grip turns, by its name. */
  readonly layer: (grip: string) => Region;
  /** For a grip that is a slice: the region beyond it, which stays. */
  readonly beyond?: (grip: string) => Region | null;
  /** Tells spots of the same colour apart (numbers); the puzzle is solved when these agree too. */
  readonly markAt?: (p: Vec3) => number;
  /** Axes of the four columns (Platypus). */
  readonly axes: readonly Vec3[];
  /** Directions of the faces and the turns that carry the puzzle into itself, where it is no tetrahedron. */
  readonly faces?: readonly Vec3[];
  readonly group?: readonly Mat3[];
  /** One can look into the puzzle: no ball in the middle. */
  readonly open?: boolean;
  /** How a piece of coloured plastic with these tiles is coloured, where the tiles do not lie on the puzzle's faces (render/meshes.ts). */
  readonly plastic?: (tiles: readonly Vec3[]) => { seams: ((p: Vec3) => number)[]; colourAt: (p: Vec3) => number };
  /** Radius of the ball in the middle, where it is not `core`. */
  readonly ball?: number;
  /** The pieces with this many tiles get a foot of this radius, from one distance from the centre to another. */
  readonly stalk?: { readonly tiles: number; readonly from: number; readonly to: number; readonly foot: number };
  /** Openings through a flat face, by the kind of piece: straight-sided outlines on its first place, drawn in by `inset`. */
  readonly windows?: ReadonlyMap<string, ReadonlyArray<{ readonly n: Vec3; readonly d: number; readonly depth: number; readonly outline: readonly Vec3[]; readonly inset: number }>>;
  /** The tiles of the corners are only frames of this width; the plastic shows inside them. */
  readonly cornerFrame?: number;
  /** Tiles that stand out from the plastic: how thick they are on the outer surface with this direction. */
  readonly raised?: (n: Vec3) => { readonly lift: number; readonly border: number } | null;
  /** Numbers printed on the tiles. */
  readonly prints?: ReadonlyArray<{ readonly text: string; readonly at: Vec3; readonly up: Vec3; readonly n: Vec3; readonly size: number }>;
  /** Colour of the ball in the middle, when it is not that of the plastic. */
  readonly coreColour?: number;
  /** Pieces are only told apart from the cuts beyond this distance from the centre. */
  readonly core: number;
  /** Largest distance across, in units of the frame. */
  readonly across: number;
}

export const radial = (p: Vec3, n: Vec3): number => Math.sqrt(Math.max(0, dot(p, p) - dot(p, n) ** 2));

/** Height and slope of a lathe profile at a radius. */
export function profileAt(profile: ReadonlyArray<readonly [number, number]>, r: number): { z: number; slope: number } {
  let i = 0;
  while (i < profile.length - 2 && r > profile[i + 1][0]) i++;
  const [[r0, z0], [r1, z1]] = [profile[i], profile[i + 1]];
  const slope = (z1 - z0) / (r1 - r0);
  return { z: z0 + slope * (r - r0), slope };
}

/** Signed distance in the plane to a closed outline, negative inside; its side along the axis does not count. */
export function outlineDistance(outline: ReadonlyArray<readonly [number, number]>, r: number, z: number): number {
  // Asked for millions of times by a scramble: no arrays on the way.
  let best = Infinity;
  let within = false;
  let a = outline[outline.length - 1];
  for (let i = 0; i < outline.length; i++) {
    const b = outline[i];
    const ax = a[0];
    const ay = a[1];
    const bx = b[0];
    const by = b[1];
    a = b;
    if (ay > z !== by > z && r < ax + ((z - ay) / (by - ay)) * (bx - ax)) within = !within;
    if (ax < 1e-9 && bx < 1e-9) continue;
    const ex = bx - ax;
    const ey = by - ay;
    const px = r - ax;
    const py = z - ay;
    let t = (px * ex + py * ey) / (ex * ex + ey * ey);
    if (!(t > 0)) t = 0;
    else if (t > 1) t = 1;
    const dx = px - t * ex;
    const dy = py - t * ey;
    const d = dx * dx + dy * dy;
    if (d < best) best = d;
  }
  return within ? -Math.sqrt(best) : Math.sqrt(best);
}

/** Smooth union of the four columns: exact on their straight ends. */
export function columnsDistance(p: Vec3, axes: readonly Vec3[], r: number, h: number, blend: number): number {
  let sum = 0;
  let top = -Infinity;
  for (const n of axes) {
    const z = dot(p, n);
    const d = z > 0 ? radial(p, n) - r : length(p) - r;
    sum += Math.exp(-d / blend);
    top = Math.max(top, z - h);
  }
  return Math.max(-blend * Math.log(sum), top);
}

/** The one puzzle with columns has them along the corners; set once by `buildRoundModel`. */
let COLUMN_AXES: readonly Vec3[] = [];

type Gear = Extract<Region, { type: 'gear' }>;
/** Half-angle of a gear's outline at an azimuth from the tooth towards `to`. */
export function gearOutline(q: Gear, azimuth: number): number {
  const f = (c: number) => Math.tanh(q.square * (c - q.slim));
  const [lo, hi] = [f(-1), f(1)];
  return q.mean + q.height * ((2 * (f(Math.cos(q.teeth * azimuth)) - lo)) / (hi - lo) - 1);
}
/** Directions across the axis: azimuth 0 and 90 degrees. */
export function gearFrame(q: Gear): [Vec3, Vec3] {
  const u = normalize(sub(q.to, scale(q.n, dot(q.to, q.n))));
  return [u, cross(q.n, u)];
}

/** Signed distance to a region, negative inside; exact near its surface. */
export function distanceTo(q: Region, p: Vec3): number {
  switch (q.type) {
    case 'half':
      return dot(q.n, p) - q.d;
    case 'solid':
      return Math.max(...q.faces.map((f) => dot(f.n, p) - f.d));
    case 'form':
      return q.value(p);
    case 'ball':
      return length(sub(p, q.c)) - q.r;
    case 'cone':
      return radial(p, q.n) * Math.cos(q.angle) - dot(p, q.n) * Math.sin(q.angle);
    case 'cup':
      return Math.max(radial(p, q.n) - q.r, q.lo - dot(p, q.n));
    case 'gear': {
      const [u, w] = gearFrame(q);
      const a = Math.atan2(dot(p, w), dot(p, u));
      const r = radial(p, q.n);
      const angle = Math.atan2(r, dot(p, q.n));
      const lean = (gearOutline(q, a + 1e-4) - gearOutline(q, a - 1e-4)) / 2e-4;
      return ((angle - gearOutline(q, a)) * length(p)) / Math.hypot(1, lean / Math.max(0.05, Math.sin(angle)));
    }
    case 'tube': {
      const r = radial(p, q.n);
      return Math.max(r - q.r - q.width, q.r - r, q.lo - dot(p, q.n));
    }
    case 'lathe': {
      const { z, slope } = profileAt(q.profile, radial(p, q.n));
      return (z - dot(p, q.n)) / Math.hypot(1, slope);
    }
    case 'spin':
      return outlineDistance(q.outline, radial(p, q.n), dot(p, q.n));
    case 'columns':
      return columnsDistance(p, COLUMN_AXES, q.r, q.h, q.blend);
  }
}

export const pieceDistance = (parts: readonly Constraint[], p: Vec3): number =>
  Math.max(...parts.map((c) => (c.inside ? 1 : -1) * distanceTo(c.region, p)));

/** Points of a grid a little inside the piece: enough to tell which side of a cut it is on, or both. */
function samplePoints(parts: readonly Constraint[], shell: (p: Vec3) => number, core: number, reach: number): Vec3[] {
  const out: Vec3[] = [];
  const step = reach / 17;
  for (let x = -reach; x <= reach; x += step) for (let y = -reach; y <= reach; y += step) for (let z = -reach; z <= reach; z += step) {
    const p: Vec3 = [x + step / 3, y + step / 5, z + step / 7];
    if (length(p) < core || shell(p) > 0) continue;
    if (pieceDistance(parts, p) < -0.035) out.push(p);
  }
  return out;
}

const mean = (pts: readonly Vec3[]): Vec3 => scale(pts.reduce((a, b) => add(a, b), [0, 0, 0] as Vec3), 1 / pts.length);

/** The point of the surface above or below `p`, along the ray from the centre. */
function toSurface(shell: (p: Vec3) => number, p: Vec3): Vec3 {
  const u = normalize(p);
  let [lo, hi] = [0.2, 3.2];
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (shell(scale(u, m)) < 0) lo = m;
    else hi = m;
  }
  return scale(u, lo);
}

/** What takes a walk through the whole puzzle to find out. */
interface Measured {
  /** Distance of the farthest point. */
  readonly reach: number;
  /** Per kind of piece without `stands`: points inside it. */
  readonly points: ReadonlyArray<readonly Vec3[] | null>;
  /** Per piece and tile: the spot on the surface, and the direction the surface faces there. */
  readonly spots: ReadonlyArray<ReadonlyArray<readonly [at: Vec3, normal: Vec3]>>;
  /** Per piece: the pieces beside it. */
  readonly touch: readonly (readonly number[])[];
}

function measure(spec: TetraSpec, def: RoundDef): Measured {
  let reach = 0;
  for (let i = 0; i < 4000; i++) {
    // Directions spread evenly over the sphere, to find how far the puzzle reaches.
    const y = 1 - (2 * (i + 0.5)) / 4000;
    const a = i * 2.399963;
    reach = Math.max(reach, length(toSurface(def.shell, [Math.sqrt(1 - y * y) * Math.cos(a), y, Math.sqrt(1 - y * y) * Math.sin(a)])));
  }
  const points = def.kinds.map((kind) => {
    if (kind.stands?.length) return null;
    const own = kind.stands ?? samplePoints(kind.parts, def.shell, def.core, reach);
    if (!own.length) throw new Error(`${spec.id}: ${kind.name} is empty`);
    return own;
  });
  const home = def.kinds.flatMap((kind) => kind.at.map((m) => [kind, m] as const));
  const spots = home.map(([kind, m]) => kind.tiles.map((t) => {
    const at = toSurface(def.shell, mat3Vec(m, t));
    const e = 1e-4;
    return [at, normalize([0, 1, 2].map((i) => def.shell(at.map((x, j) => x + (i === j ? e : 0)) as unknown as Vec3) - def.shell(at)) as unknown as Vec3)] as const;
  }));
  const touch = home.map(() => new Set<number>());
  // Neighbours: walk over the surface and see which pieces lie side by side.
  const at = (p: Vec3): number => {
    let best = -1;
    let d = Infinity;
    for (let i = 0; i < home.length; i++) {
      const [kind, m] = home[i];
      const e = pieceDistance(kind.parts, mat3Vec(transpose(m), p));
      if (e < d) [d, best] = [e, i];
    }
    return best;
  };
  for (let i = 0; i < 1500; i++) {
    const y = 1 - (2 * (i + 0.5)) / 1500;
    const a = i * 2.399963;
    const p = scale(toSurface(def.shell, [Math.sqrt(1 - y * y) * Math.cos(a), y, Math.sqrt(1 - y * y) * Math.sin(a)]), 0.985);
    const here = at(p);
    const u = normalize(cross(p, Math.abs(p[0]) < 0.8 * length(p) ? [1, 0, 0] : [0, 1, 0]));
    for (const dir of [u, normalize(cross(p, u))]) {
      const next = at(add(p, scale(dir, 0.12)));
      if (next !== here) {
        touch[here].add(next);
        touch[next].add(here);
      }
    }
  }
  return { reach, points, spots, touch: touch.map((t) => [...t]) };
}

export function buildRoundModel(spec: TetraSpec, def: RoundDef): TetraModel {
  if (def.axes.length) COLUMN_AXES = def.axes;
  const { reach, points: sampled, spots, touch } = stored('round', () => measure(spec, def));
  const k = VIEW_RADIUS / reach;
  const grown = (f: (p: Vec3) => number) => (p: Vec3) => k * f(scale(p, 1 / k));

  const planes: Cut[] = [];
  const known = new Map<string, number>();
  const grips = spec.rows.flatMap((r) => r.grips).map((g, index): Grip => {
    const normal = normalize(g.n);
    const bound = (region: Region): number => {
      const key = JSON.stringify(region);
      if (!known.has(key)) {
        known.set(key, planes.length);
        planes.push({ n: normal, d: 0, value: grown((p) => -distanceTo(region, p)) });
      }
      return known.get(key)!;
    };
    const bounds = [{ plane: bound(def.layer(g.id)), beyond: true }];
    const past = def.beyond?.(g.id);
    if (past) bounds.push({ plane: bound(past), beyond: false });
    return { ...g, index, normal, step: (2 * Math.PI) / g.order, bounds };
  });

  const pieces: TetraPiece[] = [];
  for (const [i, kind] of def.kinds.entries()) {
    const own = kind.stands ?? sampled[i]!;
    for (const m of kind.at) {
      const points = own.map((p) => scale(mat3Vec(m, p), k));
      const stickers = kind.tiles.map((_, side): TetraTile => {
        const [at, grad] = spots[pieces.length][side];
        const spot = scale(at, k);
        return { face: 0, normal: grad, verts: [spot], parts: [{ colour: def.colourAt(at), verts: [spot], centre: spot }], side };
      });
      pieces.push({ id: pieces.length, kind: kind.name, atom: null, points, centroid: mean(points), stickers, cuts: (kind.turns ?? []).map((n) => ({ n: mat3Vec(m, n), d: 0 })), touch: new Set(touch[pieces.length]), gear: kind.gear && { ...kind.gear, axis: mat3Vec(m, kind.gear.axis) } });
    }
  }
  return {
    spec,
    k,
    mm: (def.across * k) / spec.acrossMm,
    faces: [],
    convex: true,
    shell: grown(def.shell),
    pieces,
    surface: def.kinds.reduce((sum, kind) => sum + (kind.hidden ? 0 : kind.at.length), 0),
    tileCount: pieces.reduce((s, p) => s + p.stickers.length, 0),
    planes,
    grips,
    gripById: new Map(grips.map((g) => [g.id, g])),
    group: def.group ?? TETRA_GROUP,
    table: new OrientationTable(),
  };
}

const transpose = (m: Mat3): Mat3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
/** Rotations that carry the first piece of a kind to all its places: the first group element for every new place. */
export function places(point: Vec3, extra: readonly Mat3[] = [[1, 0, 0, 0, 1, 0, 0, 0, 1]]): Mat3[] {
  const seen: Vec3[] = [];
  const out: Mat3[] = [];
  for (const g of TETRA_GROUP) for (const e of extra) {
    const m = mat3Mul(g, e);
    const p = mat3Vec(m, point);
    if (seen.some((q) => length(sub(p, q)) < 1e-6)) continue;
    seen.push(p);
    out.push(m);
  }
  return out;
}
