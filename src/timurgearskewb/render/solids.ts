/**
 * The bodies and stickers, built once with manifold-3d for one piece of each kind and shown as rotated copies.
 *
 * Every axis passes through the centre of the cube, so gears, posts and tall corners are cones from the centre over an
 * outline (config.ts) and keep their distances at every depth.
 *
 *  - pronged gear: a cone over the six-tooth outline, cut by the three faces and hollowed by a ball;
 *  - pronged carrier: a curved triangle with three posts, the two-coloured edge tabs;
 *  - tall corner: a three-sided post on a curved triangle;
 *  - sun: a flat plate with eight rays;
 *  - centre carrier: a curved square with a flat seat and two arms, each with a block at its end.
 *
 * The curved plates share one ball, divided by a cone about each pronged corner. The posts of tabs, blocks and the teeth lean
 * over the plates next to them; together they make the ring of fifteen teeth that the suns of the other half roll on.
 */
import type { CrossSection, Manifold, ManifoldToplevel, Mat4, Vec2 } from 'manifold-3d';
import { Outline, insideSphere, outsideSphere, planeSurface, radialWall } from '../../maltese/render/surfaces';
import { type Mat3, type Vec3, IDENTITY3, cross, dot, mat3Transpose, mat3Vec, normalize } from '../../puzzle/vec';
import { type BodyData, type FilletOptions, type MeshData, type Surface, bodyData, creaseRemovers, findCreases, meshData } from '../../render/fillet';
import { scoped } from '../../render/manifold';
import { BLOCK, CAP_LEG, GEAR_PLAY, type GearShape, INSIDE, LOOK, MARGIN, MM, PRONGED, STICKER_RADIUS, SUN, TAB_STICKER } from '../config';
import { CORNERS, unit } from '../geometry';

type Keep = <M extends { delete(): void }>(m: M) => M;
type P2 = readonly [number, number];

export interface StickerMesh extends MeshData {
  readonly normal: Vec3;
}
export interface PartGeometry {
  readonly body: BodyData;
  /** The body with sharp edges, for picking. */
  readonly pick: MeshData;
  readonly stickers: readonly StickerMesh[];
}
export const PART_KINDS = ['prongedGear', 'prongedCarrier', 'tall', 'sun', 'centreCarrier'] as const;
export type PartKind = (typeof PART_KINDS)[number];
export type SkewbGeometry = Readonly<Record<PartKind, PartGeometry>>;

/** The parts are drawn where they stand on the solved puzzle at these places. */
export const PROTOTYPE = { pronged: [1, 1, 1], tall: [-1, 1, 1], centre: [0, 0, 1] } as const satisfies Record<string, Vec3>;

const RAD = Math.PI / 180;
const ROUND = 48;
const BALL = 128;
const N: Readonly<Record<'x' | 'y' | 'z', Vec3>> = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

/** Frame with z along `z` and x leaning towards `towards` (columns are the axes). */
export function frameAt(z: Vec3, towards: Vec3): Mat3 {
  const t = dot(towards, z);
  const x = normalize([towards[0] - t * z[0], towards[1] - t * z[1], towards[2] - t * z[2]]);
  const y = cross(z, x);
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}
/** x towards the front face. */
export const PRONGED_FRAME = frameAt(unit(PROTOTYPE.pronged), N.z);

/** Row-major rotation to manifold's column-major 4x4. */
const mat4 = (m: Mat3): Mat4 => [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1];

/** Disc and teeth, with a fillet where they meet. */
export function gearOutline(wasm: ManifoldToplevel, keep: Keep, g: GearShape): CrossSection {
  const { CrossSection } = wasm;
  const [[rn, wn], [rb, wb]] = [g.neck, g.belly];
  const side: P2[] = [[0, wn]];
  const steps = 14;
  for (let i = 0; i <= steps; i++) side.push([rn + ((rb - rn) * i) / steps, wn + (wb - wn) * (0.5 - 0.5 * Math.cos((Math.PI * i) / steps))]);
  for (let i = 1; i <= 2 * steps; i++) {
    const s = Math.sin((Math.PI * i) / (4 * steps));
    side.push([rb + (g.tip - rb) * s, wb * Math.max(1 - s * s, 0) ** g.blunt]);
  }
  const ring: Vec2[] = [...side.map(([x, y]): Vec2 => [x, -y]), ...side.slice(0, -1).reverse().map(([x, y]): Vec2 => [x, y])];
  const tooth = keep(new CrossSection([ring], 'NonZero'));
  const parts = [keep(CrossSection.circle(g.root, 3 * ROUND))];
  for (let k = 0; k < g.teeth; k++) parts.push(keep(tooth.rotate(g.phase + (360 * k) / g.teeth)));
  const all = keep(CrossSection.union(parts));
  // The plastic runs around the sticker in an even band, so its tips are as round as the band is wide.
  const tip = MARGIN.gear - 0.004;
  const filled = keep(keep(all.offset(g.fillet, 'Round', 2, ROUND)).offset(-(g.fillet + tip + GEAR_PLAY), 'Round', 2, ROUND));
  return keep(keep(filled.offset(tip, 'Round', 2, ROUND)).simplify(0.004 * MM));
}

const polys = (cs: CrossSection): P2[][] => cs.toPolygons().map((p) => p.map((v): P2 => [v[0], v[1]]));

/** A solid under construction, with the surfaces the rolling ball needs. */
class Shape {
  readonly surfaces: Surface[] = [];
  readonly prims = new Map<number, readonly number[]>();
  /** Radius of the rim around the stickers on a post, by the post's wall, mm. */
  readonly rims = new Map<Surface, number>();
  constructor(readonly wasm: ManifoldToplevel, readonly keep: Keep) {}

  mark(m: Manifold, s: Surface): Manifold {
    const o = this.keep(m.asOriginal());
    this.prims.set(o.originalID(), [this.surfaces.push(s) - 1]);
    return o;
  }
  /** Cone from the centre over an outline in the plane z = 1 of `frame`, between the heights z0 and z1. */
  cone(frame: Mat3, region: CrossSection, z0: number, z1: number): Manifold {
    const { keep } = this;
    const k = z1 / z0;
    const c = keep(keep(keep(region.scale([z0, z0])).extrude(z1 - z0, 0, 0, [k, k])).translate([0, 0, z0]));
    return this.mark(keep(c.transform(mat4(frame))), radialWall(frame, new Outline(polys(region)), { kind: 'wall', outer: false, group: 0 }));
  }
  /** Round cone from the centre about `axis`; `inside` says which side of it stays in the body. */
  round(axis: Vec3, angle: number, inside: boolean): Manifold {
    const { keep, wasm } = this;
    const f = frameAt(axis, Math.abs(axis[2]) < 0.9 ? N.z : N.x);
    const [h0, h1] = [1e-4, 1.4 * Math.cos(angle)];
    // facets as far outside the true cone at their corners as inside it at their middles
    const t = Math.tan(angle) * (2 / (1 + Math.cos(Math.PI / (2 * BALL))));
    const c = keep(keep(wasm.Manifold.cylinder(h1 - h0, h0 * t, h1 * t, 2 * BALL)).translate([0, 0, h0]));
    // the space over the cone's mouth belongs to it too
    const lid = keep(keep(wasm.Manifold.cylinder(2, h1 * t, h1 * t, 2 * BALL)).translate([0, 0, h1 - 1e-6]));
    const [s, k, sign] = [Math.sin(angle), Math.cos(angle), inside ? 1 : -1];
    const out = (p: Vec3): [number, number, Vec3] => {
      const z = dot(p, axis);
      const r: Vec3 = [p[0] - axis[0] * z, p[1] - axis[1] * z, p[2] - axis[2] * z];
      return [z, Math.hypot(...r) || 1e-12, r];
    };
    return this.mark(keep(keep(c.add(lid)).transform(mat4(f))), {
      kind: 'cone', outer: false, group: 0,
      g: (p) => { const [z, l] = out(p); return sign * (l * k - z * s); },
      n: (p) => { const [, l, r] = out(p); return [0, 1, 2].map((i) => sign * ((r[i] / l) * k - axis[i] * s)) as unknown as Vec3; },
    });
  }
  halfSpace(n: Vec3, d: number, group: number, outer = true): Manifold {
    const { keep } = this;
    const u = normalize(cross(Math.abs(n[0]) < 0.9 ? N.x : N.y, n));
    const w = cross(n, u);
    const box = keep(keep(this.wasm.Manifold.cube([6, 6, 6])).translate([-3, -3, -6]));
    return this.mark(keep(box.transform([...u, 0, ...w, 0, ...n, 0, n[0] * d, n[1] * d, n[2] * d, 1])), planeSurface(n, d, { kind: 'face', outer, group }));
  }
  ball(r: number, inside: boolean): Manifold {
    const o = { kind: 'ball', outer: false, group: 0 };
    return this.mark(this.keep(this.wasm.Manifold.sphere(r, BALL)), inside ? insideSphere(r, o) : outsideSphere(r, o));
  }
  /** Pyramid from the centre through the corner points (a convex ring), its long edges rounded, up to the given faces. */
  post(corners: readonly Vec3[], faces: readonly Vec3[], roundMm: number, rimMm = 0.65 * roundMm): Manifold {
    const { keep, wasm } = this;
    const axis = normalize(corners.reduce((a, b): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]));
    const f = frameAt(axis, Math.abs(axis[2]) < 0.9 ? N.z : N.x);
    const inv = mat3Transpose(f);
    let depth = 0;
    const ring = corners.map((c): Vec2 => {
      const q = mat3Vec(inv, c);
      depth += q[2] / corners.length;
      return [q[0] / q[2], q[1] / q[2]];
    });
    // The radius shrinks towards the centre with the post itself; it is `roundMm` at the surface.
    const r = (roundMm * MM) / depth;
    const outline = keep(keep(keep(new wasm.CrossSection([ring], 'NonZero')).offset(-r, 'Miter', 8)).offset(r, 'Round', 2, ROUND));
    let m = this.cone(f, outline, 0.3, 1.8);
    this.rims.set(this.surfaces[this.surfaces.length - 1], rimMm);
    faces.forEach((n, i) => (m = keep(m.intersect(this.halfSpace(n, 1, i + 1)))));
    return m;
  }
}

export interface Part {
  readonly solid: Manifold;
  readonly shape: Shape;
  readonly stickers: readonly StickerMesh[];
}

/** Frame of a face: x and y in the face, z its normal. */
const FACE_FRAME = { x: frameAt(N.x, N.y), y: frameAt(N.y, N.z), z: IDENTITY3 } as const;

/** A sticker over a region of a face (the plane at distance 1 along the frame's z). */
function flat(wasm: ManifoldToplevel, keep: Keep, region: CrossSection, frame: Mat3): StickerMesh {
  const ps = keep(region.simplify(0.004 * MM)).toPolygons();
  const pts = ps.flat();
  const positions = new Float32Array(pts.length * 3);
  pts.forEach((p, i) => positions.set(mat3Vec(frame, [p[0], p[1], 1 + LOOK.stickerLiftMm * MM]), 3 * i));
  return { positions, indices: Uint32Array.from(wasm.triangulate(ps, 1e-9).flat()), normal: [frame[2], frame[5], frame[8]] };
}
/** The plastic's outline, pulled in by the border and rounded. */
const inset = (keep: Keep, cs: CrossSection, m: number, r: number): CrossSection =>
  keep(keep(cs.offset(-(m + r), 'Miter', 4, 24)).offset(r, 'Round', 2, 32));

/** The curved plate under a piece: its share of the ball that the cones about the pronged corners divide. */
function plate(sh: Shape, at: Vec3): { solid: Manifold; clip: (m: Manifold) => Manifold } {
  const { keep } = sh;
  const [inner, outer] = INSIDE.shell;
  const gap = (INSIDE.gapMm * MM) / 2 / outer;
  const clip = (m0: Manifold): Manifold => {
    let m = m0;
    for (const c of CORNERS) {
      const axis = unit(c.vertex);
      if (!c.pronged || dot(axis, unit(at)) > 0.99) continue;
      const own = dot(axis, unit(at)) > 0;
      const cone = sh.round(axis, INSIDE.layerAngle * RAD + (own ? -gap : gap), own);
      m = keep(own ? m.intersect(cone) : m.subtract(cone));
    }
    return m;
  };
  return { solid: clip(keep(sh.ball(outer, true).subtract(sh.ball(inner, false)))), clip };
}
/** Sets a post on a plate: its foot reaches into the plate over the piece's own ground and stays above the plates of others. */
function onPlate(sh: Shape, base: ReturnType<typeof plate>, solid: Manifold, posts: readonly Manifold[]): Manifold {
  const { keep } = sh;
  const over = sh.ball(INSIDE.over, false);
  const deep = sh.ball(INSIDE.shell[0] + 0.03, false);
  return keep(sh.wasm.Manifold.union([solid, ...posts.flatMap((p) => [keep(p.subtract(over)), base.clip(keep(p.subtract(deep)))])]));
}

function prongedGear(wasm: ManifoldToplevel, keep: Keep): Part {
  const sh = new Shape(wasm, keep);
  const outline = gearOutline(wasm, keep, PRONGED);
  let solid = sh.cone(PRONGED_FRAME, outline, 0.4, 1.9);
  (['x', 'y', 'z'] as const).forEach((k, i) => (solid = keep(solid.intersect(sh.halfSpace(N[k], 1, i + 1)))));
  solid = keep(solid.subtract(sh.ball(INSIDE.prongedFloor, false)));
  const stickers = (['z', 'x', 'y'] as const).map((k) => {
    const f = FACE_FRAME[k];
    const [inv, square] = [mat3Transpose(f), keep(new wasm.CrossSection([[[-1, -1], [1, -1], [1, 1], [-1, 1]]], 'NonZero'))];
    // The outline as seen from the centre on this face; what points away from the face is far outside the square.
    const seen = outline.toPolygons().map((ring) =>
      ring.flatMap((p, i) => {
        const next = ring[(i + 1) % ring.length];
        return [0, 0.5].map((t): Vec2 => {
          const q = mat3Vec(inv, mat3Vec(PRONGED_FRAME, [p[0] + t * (next[0] - p[0]), p[1] + t * (next[1] - p[1]), 1]));
          const z = Math.max(q[2], 0.2);
          return [q[0] / z, q[1] / z];
        });
      }));
    const top = keep(keep(new wasm.CrossSection(seen, 'NonZero')).intersect(square));
    return flat(wasm, keep, inset(keep, top, MARGIN.gear, STICKER_RADIUS.gear), f);
  });
  return { solid, shape: sh, stickers };
}

function polygon(wasm: ManifoldToplevel, keep: Keep, pts: readonly P2[]): CrossSection {
  return keep(new wasm.CrossSection([pts.map((p): Vec2 => [p[0], p[1]])], 'NonZero'));
}

/**
 * The plastic around an edge tab's sticker on the front face, with the edge at the top and the tall corner to the left: the
 * sticker's triangle and its border, blunt at the bottom where the sticker is round. Left, bottom left, bottom right, right.
 */
function tabOutline(wasm: ManifoldToplevel, keep: Keep): readonly P2[] {
  const round = keep(keep(polygon(wasm, keep, TAB_STICKER).offset(-STICKER_RADIUS.tab, 'Miter', 8)).offset(STICKER_RADIUS.tab, 'Round', 2, 32));
  const floor = round.bounds().min[1] - MARGIN.tab;
  const pts = keep(polygon(wasm, keep, TAB_STICKER).offset(MARGIN.tab, 'Miter', 8)).toPolygons()[0].map((p): P2 => [p[0], p[1]]);
  const by = (f: (p: P2) => number) => pts.reduce((a, b) => (f(b) > f(a) ? b : a));
  const [left, right, low] = [by((p) => p[1] - p[0]), by((p) => p[1] + p[0]), by((p) => -p[1])];
  const cut = (a: P2): P2 => [low[0] + ((a[0] - low[0]) * (floor - low[1])) / (a[1] - low[1]), floor];
  return [left, cut(left), cut(right), right];
}

function prongedCarrier(wasm: ManifoldToplevel, keep: Keep): Part {
  const sh = new Shape(wasm, keep);
  const base = plate(sh, PROTOTYPE.pronged);
  const tab = tabOutline(wasm, keep);
  const posts: Manifold[] = [];
  const stickers: StickerMesh[] = [];
  // The three edges at this corner, along x, y and z.
  for (let k = 0; k < 3; k++) {
    const put = (along: number, a: number, b: number): Vec3 => {
      const v = [0, 0, 0];
      v[k] = along;
      v[(k + 1) % 3] = a;
      v[(k + 2) % 3] = b;
      return v as unknown as Vec3;
    };
    const units: Vec3[] = [put(0, 1, 0), put(0, 0, 1)];
    const [left, lowLeft, lowRight, right] = tab;
    posts.push(sh.post([
      put(left[0], 1, 1), put(lowLeft[0], 1, lowLeft[1]), put(lowRight[0], 1, lowRight[1]),
      put(right[0], 1, 1), put(lowRight[0], lowRight[1], 1), put(lowLeft[0], lowLeft[1], 1),
    ], units, LOOK.roundPostMm.tab));
    for (const n of units) {
      const other = n === units[0] ? units[1] : units[0];
      const along = put(1, 0, 0);
      // frame with y towards the edge; x along it, one way or the other
      const f = frameAt(n, cross(other, n));
      const s = dot([f[0], f[3], f[6]], along);
      const ring = polygon(wasm, keep, s > 0 ? TAB_STICKER : TAB_STICKER.map(([x, y]): P2 => [-x, y]));
      const r = STICKER_RADIUS.tab;
      stickers.push(flat(wasm, keep, keep(keep(ring.offset(-r, 'Miter', 8)).offset(r, 'Round', 2, 32)), f));
    }
  }
  return { solid: onPlate(sh, base, base.solid, posts), shape: sh, stickers };
}

function tallCorner(wasm: ManifoldToplevel, keep: Keep): Part {
  const sh = new Shape(wasm, keep);
  const base = plate(sh, PROTOTYPE.tall);
  const c = 1 - CAP_LEG;
  const faces: Vec3[] = [[-1, 0, 0], N.y, N.z];
  const post = sh.post([[-c, 1, 1], [-1, 1, c], [-1, c, 1]], faces, LOOK.roundPostMm.tall);
  const [e, m, r] = [1, MARGIN.cap, STICKER_RADIUS.cap];
  const stickers = faces.map((n) => {
    // x and y towards the two other faces of the corner
    const [a, b] = faces.filter((x) => x !== n);
    const f = frameAt(n, a);
    const s = dot([f[1], f[4], f[7]], b);
    const cap = polygon(wasm, keep, s > 0 ? [[e, e], [c, e], [e, c]] : [[e, -e], [e, -c], [c, -e]]);
    return flat(wasm, keep, keep(keep(cap.offset(-(m + r), 'Miter', 8)).offset(r, 'Round', 2, 32)), f);
  });
  return { solid: onPlate(sh, base, base.solid, [post]), shape: sh, stickers };
}

function sun(wasm: ManifoldToplevel, keep: Keep): Part {
  const sh = new Shape(wasm, keep);
  const outline = gearOutline(wasm, keep, SUN);
  let solid = keep(sh.cone(IDENTITY3, outline, 0.5, 1.2).intersect(sh.halfSpace(N.z, 1, 1)));
  solid = keep(solid.intersect(sh.halfSpace([0, 0, -1], -INSIDE.sunFloor, 2, false)));
  return { solid, shape: sh, stickers: [flat(wasm, keep, inset(keep, outline, MARGIN.gear, STICKER_RADIUS.gear), IDENTITY3)] };
}

function centreCarrier(wasm: ManifoldToplevel, keep: Keep): Part {
  const sh = new Shape(wasm, keep);
  const base = plate(sh, PROTOTYPE.centre);
  const seat = sh.halfSpace(N.z, INSIDE.sunSeat, 40, false);
  const R = Math.SQRT1_2;
  const posts: Manifold[] = [];
  const stickers: StickerMesh[] = [];
  const { at, half, width } = BLOCK;
  for (const s of [1, -1]) {
    // d runs to the tall corner at the top left, or to the one opposite
    const on = (d: number, w: number): P2 => [s * R * (-d + w), s * R * (d + w)];
    const rect = (d0: number, d1: number, w: number): P2[] => [on(d0, w), on(d1, w), on(d1, -w), on(d0, -w)];
    const lift = (p: P2): Vec3 => [p[0], p[1], 1];
    posts.push(sh.post(rect(at - half, at + half, width).map(lift), [N.z], LOOK.roundPostMm.block));
    posts.push(keep(sh.post(rect(0.3, at, INSIDE.arm).map(lift), [N.z], 0.3).intersect(seat)));
    const [m, r] = [MARGIN.block, STICKER_RADIUS.block];
    stickers.push(flat(wasm, keep, keep(keep(polygon(wasm, keep, rect(at - half, at + half, width)).offset(-(m + r), 'Miter', 8)).offset(r, 'Round', 2, 24)), IDENTITY3));
  }
  return { solid: onPlate(sh, base, keep(base.solid.intersect(seat)), posts), shape: sh, stickers };
}

/** The exact bodies, owned by the caller's scope (tests intersect them). */
export function buildParts(wasm: ManifoldToplevel, keepEach: Keep): Record<PartKind, Part> {
  // some operations hand back the object they were given; it may only be released once
  const seen = new Set<unknown>();
  const keep: Keep = (m) => (seen.has(m) ? m : (seen.add(m), keepEach(m)));
  return {
    prongedGear: prongedGear(wasm, keep),
    prongedCarrier: prongedCarrier(wasm, keep),
    tall: tallCorner(wasm, keep),
    sun: sun(wasm, keep),
    centreCarrier: centreCarrier(wasm, keep),
  };
}

export const defaultFillet = (): FilletOptions => ({
  outerRadius: LOOK.roundMm * MM, innerRadius: LOOK.roundInnerMm * MM, step: 0.7 * MM, arcStep: 18 * RAD, maxReach: 0.041, maxTurn: 14 * RAD,
});

export function roundedSolid(p: Part, fillet: FilletOptions | null): Manifold {
  if (!fillet) return p.solid;
  const { surfaces, prims, wasm, keep } = p.shape;
  const removers = findCreases(p.solid.getMesh(), surfaces, prims)
    .filter((c) => surfaces[c.a].outer || surfaces[c.b].outer)
    .flatMap((c) => {
      const rim = p.shape.rims.get(surfaces[c.a]) ?? p.shape.rims.get(surfaces[c.b]);
      return creaseRemovers(wasm, surfaces[c.a], surfaces[c.b], c.points, rim ? { ...fillet, outerRadius: Math.min(fillet.outerRadius, rim * MM) } : fillet).map(keep);
    });
  if (!removers.length) return p.solid;
  const body = keep(wasm.Manifold.difference([p.solid, ...removers]));
  const parts = body.decompose().map(keep);
  return parts.length > 1 ? parts.reduce((a, b) => (b.volume() > a.volume() ? b : a)) : body;
}

export function buildSkewbGeometry(wasm: ManifoldToplevel, fillet: FilletOptions | null = defaultFillet()): SkewbGeometry {
  return scoped((keep) => {
    const parts = buildParts(wasm, keep);
    const geo = (p: Part): PartGeometry => ({
      body: bodyData(roundedSolid(p, fillet).getMesh(), p.shape.surfaces, p.shape.prims),
      pick: meshData(p.solid.getMesh()),
      stickers: p.stickers,
    });
    return Object.fromEntries(PART_KINDS.map((k) => [k, geo(parts[k])])) as Record<PartKind, PartGeometry>;
  });
}
