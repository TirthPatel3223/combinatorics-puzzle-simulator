/**
 * The bodies and stickers, built once with manifold-3d in the frame of their slot and shown as rotated copies.
 *
 * Every axis passes through the centre, so all gears are cones from the centre over an outline (config.ts) and mesh as
 * their outlines do on the sphere of directions, at every depth.
 *
 *  - corner gear, edge gear: the cone, cut by the octahedron and hollowed by a ball (their underside);
 *  - face piece: a curved plate under the gears with a foot and the raised triangle;
 *  - edge carrier: the curved plate an edge gear sits on; it goes round with the layer but does not spin;
 *  - corner carrier: the same, with four pointers that stand up between the gears.
 *
 * The plates split a ball the way a 3x3x3 is split into layers. Edges are rounded by the shared rolling ball.
 */
import type { CrossSection, Manifold, ManifoldToplevel, Mat4, Vec2 } from 'manifold-3d';
import { Outline, insideSphere, outsideSphere, planeSurface, radialWall } from '../../maltese/render/surfaces';
import { type Mat3, type Vec3, cross, dot, mat3Mul, mat3Transpose, mat3Vec, normalize } from '../../puzzle/vec';
import { type BodyData, type FilletOptions, type MeshData, type Surface, bodyData, creaseRemovers, findCreases, meshData } from '../../render/fillet';
import { scoped } from '../../render/manifold';
import { CORNER_GEAR, EDGE_GEAR, FACE_TRIANGLE, type GearShape, INSIDE, LOOK, MM, NOTCH, POINTER, STICKER_MARGIN, STICKER_RADIUS } from '../config';
import { CORNERS, CORNER_AXIS, CORNER_SLOTS, EDGE_SLOTS, FACE_SLOTS, type Slot } from '../geometry';

type Keep = <M extends { delete(): void }>(m: M) => M;
type P = [number, number];

export interface StickerMesh extends MeshData {
  readonly normal: Vec3;
}
export interface PartGeometry {
  readonly body: BodyData;
  /** The body with sharp edges, for picking. */
  readonly pick: MeshData;
  readonly stickers: readonly StickerMesh[];
}
export const PART_KINDS = ['cornerGear', 'edgeGear', 'face', 'edgeCarrier', 'cornerCarrier'] as const;
export type PartKind = (typeof PART_KINDS)[number];
export type GearOctaGeometry = Readonly<Record<PartKind, PartGeometry>>;

/** Distance of a face plane from the centre. */
export const FACE_DIST = 1 / Math.sqrt(3);
const RAD = Math.PI / 180;
const ROUND = 48;
const BALL = 96;

export function defaultFillet(): FilletOptions {
  return { outerRadius: LOOK.roundMm * MM, innerRadius: LOOK.roundInnerMm * MM, step: 0.7 * MM, arcStep: 26 * RAD, maxReach: STICKER_MARGIN - 0.12 * MM, maxTurn: 14 * RAD };
}

/** Disc plus eight elliptical teeth, with a fillet where they meet. */
export function gearOutline(wasm: ManifoldToplevel, keep: Keep, g: GearShape): CrossSection {
  const { CrossSection } = wasm;
  const [c, a] = [(g.tip + g.inner) / 2, (g.tip - g.inner) / 2];
  const tooth = keep(keep(keep(CrossSection.circle(1, ROUND)).scale([a, g.half])).translate([c, 0]));
  const parts = [keep(CrossSection.circle(g.root, 2 * ROUND))];
  for (let k = 0; k < 8; k++) parts.push(keep(tooth.rotate(g.phase + 45 * k)));
  const all = keep(CrossSection.union(parts));
  return keep(keep(keep(all.offset(g.fillet, 'Round', 2, ROUND)).offset(-g.fillet, 'Round', 2, ROUND)).simplify(0.004 * MM));
}

const polys = (cs: CrossSection): P[][] => cs.toPolygons().map((p) => p.map((v) => [v[0], v[1]] as P));

/** Row-major rotation to manifold's column-major 4x4. */
const mat4 = (m: Mat3): Mat4 => [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1];

/** A solid under construction, with the surfaces the rolling ball needs. */
class Shape {
  readonly surfaces: Surface[] = [];
  readonly prims = new Map<number, readonly number[]>();
  constructor(readonly wasm: ManifoldToplevel, readonly keep: Keep) {}

  mark(m: Manifold, s: Surface): Manifold {
    const o = this.keep(m.asOriginal());
    this.prims.set(o.originalID(), [this.surfaces.push(s) - 1]);
    return o;
  }
  /** Cone from the centre over an outline in the plane z = 1 of `frame`, between the heights z0 and z1. */
  cone(frame: Mat3, region: CrossSection, z0: number, z1: number, group = 0): Manifold {
    const { keep } = this;
    const k = z1 / z0;
    const c = keep(keep(keep(region.scale([z0, z0])).extrude(z1 - z0, 0, 0, [k, k])).translate([0, 0, z0]));
    return this.mark(keep(c.transform(mat4(frame))), radialWall(frame, new Outline(polys(region)), { kind: 'wall', outer: false, group }));
  }
  /** Round cone from the centre about `axis`; `keepInside` says which side of it stays in the body. */
  round(axis: Vec3, angle: number, keepInside: boolean): Manifold {
    const { keep, wasm } = this;
    const f = frameAt(axis, Math.abs(axis[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]);
    const [h0, h1] = [0.02, Math.cos(angle) * 1.3];
    // facets as far outside the true cone at their corners as inside it at their middles
    const t = Math.tan(angle) * (2 / (1 + Math.cos(Math.PI / (2 * BALL))));
    const c = keep(keep(wasm.Manifold.cylinder(h1 - h0, h0 * t, h1 * t, 2 * BALL)).translate([0, 0, h0]));
    const [s, k, sign] = [Math.sin(angle), Math.cos(angle), keepInside ? 1 : -1];
    const out = (p: Vec3): [number, number, Vec3] => {
      const z = dot(p, axis);
      const r: Vec3 = [p[0] - axis[0] * z, p[1] - axis[1] * z, p[2] - axis[2] * z];
      return [z, Math.hypot(...r) || 1e-12, r];
    };
    return this.mark(keep(c.transform(mat4(f))), {
      kind: 'cone', outer: false, group: 0,
      g: (p) => { const [z, l] = out(p); return sign * (l * k - z * s); },
      n: (p) => { const [, l, r] = out(p); return [0, 1, 2].map((i) => sign * ((r[i] / l) * k - axis[i] * s)) as unknown as Vec3; },
    });
  }
  halfSpace(n: Vec3, d: number, group: number, outer = true): Manifold {
    const { keep } = this;
    const u = normalize(cross(Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], n));
    const w = cross(n, u);
    const box = keep(keep(this.wasm.Manifold.cube([6, 6, 6])).translate([-3, -3, -6]));
    return this.mark(keep(box.transform([...u, 0, ...w, 0, ...n, 0, n[0] * d, n[1] * d, n[2] * d, 1])), planeSurface(n, d, { kind: 'face', outer, group }));
  }
  ball(r: number, inside: boolean): Manifold {
    const o = { kind: 'ball', outer: false, group: 0 };
    return this.mark(this.keep(this.wasm.Manifold.sphere(r, BALL)), inside ? insideSphere(r, o) : outsideSphere(r, o));
  }
}

export interface Part {
  readonly solid: Manifold;
  readonly shape: Shape;
  readonly stickers: readonly StickerMesh[];
}

/** Normals of the octahedron's faces that a slot's piece reaches, in the slot's own frame. */
function planesOf(slot: Slot): Vec3[] {
  const inv = mat3Transpose(slot.frame);
  return FACE_SLOTS.filter((f) => dot(f.dir, slot.dir) > 0.4).map((f) => mat3Vec(inv, f.dir));
}
/** Directions of the corners in a slot's own frame. */
const cornersIn = (slot: Slot): Vec3[] => CORNERS.map((c) => mat3Vec(mat3Transpose(slot.frame), CORNER_AXIS[c]));

const I3: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
function frameAt(z: Vec3, xNear: Vec3): Mat3 {
  const t = dot(xNear, z);
  const x = normalize([xNear[0] - t * z[0], xNear[1] - t * z[1], xNear[2] - t * z[2]]);
  const y = cross(z, x);
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}

/** A sticker in the face with frame `f`: the plastic's own outline there, pulled in by one margin on every side. */
function sticker(wasm: ManifoldToplevel, keep: Keep, top: CrossSection, f: Mat3, notch: CrossSection | null = null): StickerMesh {
  let inner = keep(keep(top.offset(-(STICKER_MARGIN + STICKER_RADIUS), 'Round', 2, 24)).offset(STICKER_RADIUS, 'Round', 2, 24));
  if (notch) inner = keep(inner.intersect(notch));
  const clean = keep(inner.simplify(0.004 * MM));
  const ps = clean.toPolygons();
  const flat = ps.flat();
  const lift = FACE_DIST + LOOK.stickerLiftMm * MM;
  const positions = new Float32Array(flat.length * 3);
  flat.forEach((p, i) => positions.set(mat3Vec(f, [p[0], p[1], lift]), 3 * i));
  return { positions, indices: Uint32Array.from(wasm.triangulate(ps, 1e-9).flat()), normal: [f[2], f[5], f[8]] };
}

function gear(wasm: ManifoldToplevel, keep: Keep, g: GearShape, notch: GearShape | null, slot: Slot): Part {
  const sh = new Shape(wasm, keep);
  const outline = gearOutline(wasm, keep, g);
  const planes = planesOf(slot);
  let solid = sh.cone(I3, outline, 0.35, 1.1);
  planes.forEach((n, i) => (solid = keep(solid.intersect(sh.halfSpace(n, FACE_DIST, i + 1)))));
  solid = keep(solid.subtract(sh.ball(INSIDE.gearFloor, false)));
  const petals = notch && gearOutline(wasm, keep, notch);
  const stickers = planes.map((n) => {
    const f = frameAt(n, [0, 0, 1]);
    const inv = mat3Transpose(f);
    /** An outline around the gear's axis, seen from the centre, on this face. */
    const onFace = (cs: CrossSection): CrossSection => {
      const pts = cs.toPolygons().map((p) =>
        p.map((v): Vec2 => {
          const q = mat3Vec(inv, [v[0], v[1], 1]);
          return [(q[0] / q[2]) * FACE_DIST, (q[1] / q[2]) * FACE_DIST];
        }),
      );
      return keep(new wasm.CrossSection(pts, 'NonZero'));
    };
    // The part of the outline whose rays meet this face first. All faces lean the same way to the gear's axis, so the
    // borders between them run through it.
    let own = outline;
    for (const m of planes) {
      if (m === n) continue;
      const l = Math.hypot(n[0] - m[0], n[1] - m[1]);
      const [dx, dy] = [(n[0] - m[0]) / l, (n[1] - m[1]) / l];
      const half: Vec2[] = [[dy * 2, -dx * 2], [dy * 2 + dx * 2, -dx * 2 + dy * 2], [-dy * 2 + dx * 2, dx * 2 + dy * 2], [-dy * 2, dx * 2]];
      own = keep(own.intersect(keep(new wasm.CrossSection([half], 'NonZero'))));
    }
    return sticker(wasm, keep, onFace(own), f, petals && onFace(petals));
  });
  return { solid, shape: sh, stickers };
}

/** The curved plate of a slot: inside the layer cones of its own corners, outside all the others. */
function plate(sh: Shape, slot: Slot): Manifold {
  const { keep } = sh;
  let m = keep(sh.ball(INSIDE.floor, true).subtract(sh.ball(INSIDE.floorBottom, false)));
  const gap = (INSIDE.gapMm * MM) / 2 / INSIDE.floor;
  for (const c of cornersIn(slot)) {
    const own = c[2] > 0.4;
    const cone = sh.round(c, INSIDE.layerAngle * RAD + (own ? -gap : gap), own);
    m = keep(own ? m.intersect(cone) : m.subtract(cone));
  }
  return m;
}

const rounded = (cs: CrossSection, r: number, keep: Keep): CrossSection => keep(keep(cs.offset(-r, 'Round', 2, 32)).offset(r, 'Round', 2, 32));
const triangle = (wasm: ManifoldToplevel, keep: Keep, r: number): CrossSection =>
  keep(new wasm.CrossSection([[0, 120, 240].map((a): Vec2 => [r * Math.cos(a * RAD), r * Math.sin(a * RAD)])]));

function facePiece(wasm: ManifoldToplevel, keep: Keep): Part {
  const sh = new Shape(wasm, keep);
  const slot = FACE_SLOTS[0];
  const R = FACE_TRIANGLE * Math.sqrt(2 / 3);
  const top = rounded(triangle(wasm, keep, R), 0.004, keep);
  // straight sides down to the shoulder, then the foot slopes out
  const post = keep(keep(top.extrude(FACE_DIST - 0.42)).translate([0, 0, 0.42]));
  const flat = (r: number, z: number, corner: number) => rounded(triangle(wasm, keep, r), corner, keep).toPolygons()[0].map((p): Vec3 => [p[0], p[1], z]);
  const [foot, zf] = INSIDE.foot;
  const [shoulder, zs] = INSIDE.shoulder;
  let base = keep(wasm.Manifold.hull([...flat(shoulder, zs, 0.012), ...flat(foot, zf, 0.02), ...flat(foot, 0.42, 0.02)] as [number, number, number][]));
  // Keep clear of everything that turns past: the three edge gears of this face and, on either side, the teeth of the layers next to it.
  const clear = Math.atan(EDGE_GEAR.tip) + INSIDE.sweep * RAD;
  const inv = mat3Transpose(slot.frame);
  for (const e of EDGE_SLOTS) {
    if (dot(e.dir, slot.dir) < 0.6) continue;
    const d = mat3Vec(inv, e.dir);
    base = keep(base.subtract(sh.round(d, clear, false)));
  }
  const reach = Math.min(INSIDE.reach, 90 - Math.atan(EDGE_GEAR.tip) / RAD - INSIDE.sweep);
  for (const c of cornersIn(slot)) {
    if (c[2] < 0) continue;
    base = keep(base.intersect(sh.round(c, reach * RAD, true)));
  }
  const solid = keep(wasm.Manifold.union([plate(sh, slot), base, post]));
  return { solid, shape: sh, stickers: [sticker(wasm, keep, triangle(wasm, keep, R), I3)] };
}

function pointerOutline(wasm: ManifoldToplevel, keep: Keep): CrossSection {
  const half = POINTER.outline;
  const pts: Vec2[] = [...half.map(([u, v]): Vec2 => [u, -v]), ...[...half].reverse().map(([u, v]): Vec2 => [u, v])];
  return rounded(keep(new wasm.CrossSection([pts], 'NonZero')), 0.006, keep);
}

function carrier(wasm: ManifoldToplevel, keep: Keep, slot: Slot, pointers: boolean): Part {
  const sh = new Shape(wasm, keep);
  let solid = plate(sh, slot);
  if (pointers) {
    const outline = pointerOutline(wasm, keep);
    const inv = mat3Transpose(slot.frame);
    const under = sh.ball(INSIDE.floor + 0.5 * MM, false);
    for (const f of FACE_SLOTS) {
      if (dot(f.dir, slot.dir) < 0.4) continue;
      const n = mat3Vec(inv, f.dir);
      const frame = frameAt(n, [0, 0, 1]); // x runs from the face centre towards this corner
      const post = keep(sh.cone(frame, outline, 0.3, 0.7, 1).intersect(sh.halfSpace(n, POINTER.height, 2)));
      // free of the face piece's plate, but one with this carrier's own
      const own = keep(plateCone(sh, slot).intersect(post));
      solid = keep(wasm.Manifold.union([solid, keep(post.subtract(under)), keep(own.subtract(sh.ball(INSIDE.floorBottom + 0.02, false)))]));
    }
  }
  return { solid, shape: sh, stickers: [] };
}

/** The unlimited region of directions that belongs to a slot's plate. */
function plateCone(sh: Shape, slot: Slot): Manifold {
  const { wasm, keep } = sh;
  let m = keep(wasm.Manifold.sphere(1, 24));
  const gap = (INSIDE.gapMm * MM) / 2 / INSIDE.floor;
  for (const c of cornersIn(slot)) {
    if (c[2] > 0.4) continue;
    m = keep(m.subtract(sh.round(c, INSIDE.layerAngle * RAD + gap, false)));
  }
  return m;
}

/** The exact bodies, owned by the caller's scope (tests intersect them). */
export function buildParts(wasm: ManifoldToplevel, keepEach: Keep): Record<PartKind, Part> {
  // some operations hand back the object they were given; it may only be released once
  const seen = new Set<unknown>();
  const keep: Keep = (m) => (seen.has(m) ? m : (seen.add(m), keepEach(m)));
  return {
    cornerGear: gear(wasm, keep, CORNER_GEAR, NOTCH, CORNER_SLOTS[0]),
    edgeGear: gear(wasm, keep, EDGE_GEAR, null, EDGE_SLOTS[0]),
    face: facePiece(wasm, keep),
    edgeCarrier: carrier(wasm, keep, EDGE_SLOTS[0], false),
    cornerCarrier: carrier(wasm, keep, CORNER_SLOTS[0], true),
  };
}

export function roundedSolid(p: Part, fillet: FilletOptions | null): Manifold {
  if (!fillet) return p.solid;
  const { surfaces, prims, wasm, keep } = p.shape;
  const removers = findCreases(p.solid.getMesh(), surfaces, prims)
    .filter((c) => surfaces[c.a].outer || surfaces[c.b].outer)
    .flatMap((c) => creaseRemovers(wasm, surfaces[c.a], surfaces[c.b], c.points, fillet).map(keep));
  if (!removers.length) return p.solid;
  const body = keep(wasm.Manifold.difference([p.solid, ...removers]));
  const parts = body.decompose().map(keep);
  return parts.length > 1 ? parts.reduce((a, b) => (b.volume() > a.volume() ? b : a)) : body;
}

export function buildGearOctaGeometry(wasm: ManifoldToplevel, fillet: FilletOptions | null = defaultFillet()): GearOctaGeometry {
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

/** The rotation of a part standing in slot `s`, turned `k` teeth. */
export const placed = (s: Slot, spin: Mat3): Mat3 => mat3Mul(s.frame, spin);
