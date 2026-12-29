/**
 * The bodies and stickers, built once with manifold-3d for one piece of each kind (specs.ts says from what) and shown as moved copies.
 *
 * All gears turn about axes through the middle, so they are cones from the middle over an outline that was traced from photos
 * (outlines.ts); two that do not touch on the surface never touch further in. The Orbit and the Geary are cut by planes.
 */
import type { CrossSection, Manifold, ManifoldToplevel } from 'manifold-3d';
import { CUBE_GROUP } from '../../gear3/geometry';
import { type Mat3, type Vec3, IDENTITY3, dot, mat3Mul, mat3Transpose, mat3Vec, normalize } from '../../puzzle/vec';
import { type BodyData, type FilletOptions, type MeshData, bodyData, creaseRemovers, findCreases, meshData } from '../../render/fillet';
import { scoped } from '../../render/manifold';
import { PIECES } from '../gearcube';
import { CUT as ORBIT_CUT } from '../orbit';
import { OUTLINES, type OutlineId } from '../outlines';
import type { GearworkSpec } from '../specs';
import { BALL, type Keep, type P2, Shape, disc, frameAt, inset, mat4, ring } from './shape';

export interface StickerMesh extends MeshData {
  /** The direction whose colour it has on the solved puzzle, for the part as drawn. */
  readonly normal: Vec3;
  /** Only on the ball: per vertex. */
  readonly normals?: Float32Array;
}
export interface PartGeometry {
  readonly body: BodyData;
  /** The body with sharp edges, for picking. */
  readonly pick: MeshData;
  readonly stickers: readonly StickerMesh[];
}
export type GearworkGeometry = Readonly<Record<string, PartGeometry>>;
export interface Part {
  readonly solid: Manifold;
  readonly shape: Shape;
  readonly stickers: readonly StickerMesh[];
}

const RAD = Math.PI / 180;
const LIFT = 0.003;
export const N: Readonly<Record<'x' | 'y' | 'z', Vec3>> = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
/** Frames of the six faces: z outwards. */
const FACES6: readonly Mat3[] = [frameAt(N.x, N.y), frameAt(N.y, N.z), IDENTITY3, frameAt([-1, 0, 0], N.y), frameAt([0, -1, 0], N.z), frameAt([0, 0, -1], N.x)];
const zOf = (f: Mat3): Vec3 => [f[2], f[5], f[8]];
const SQUARE: readonly P2[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const square = (wasm: ManifoldToplevel, keep: Keep, a: number): CrossSection => ring(wasm, keep, SQUARE.map(([x, y]): P2 => [x * a, y * a]));

/** Discs of the Orbit: radius of the plastic, depth, height of the towers above the face, half the gap between pieces. */
export const ORBIT = { disc: 0.245, depth: 0.24, tower: 0.33, towerRadius: 0.214, sticker: 0.202, gap: 0.004, hole: 0.252, cap: 0.4, frame: [0.33, 0.29], frameIn: 0.315, capIn: 0.245, cross: 0.038 } as const;
/** The posts of Timur's cube: distance of the hexagon's sides from the diagonal, and of the end faces from the middle. */
export const POST = { apothem: 0.18, top: 1.17 } as const;
export const GEARY_CUT = 0.337;

/** Taken off the traced outlines so that every tooth passes with a little room, as the moving solids showed. */
const SHAVE: Partial<Record<OutlineId, number>> = { 'speed.corner': 0.005, 'speed.edge': 0.004, 'timur.trapezoid': 0.007, 'timur.kite': 0.007, 'timur.triangle': 0.004 };
const points = (id: OutlineId): P2[] => {
  const a: readonly number[] = OUTLINES[id];
  return Array.from({ length: a.length / 2 }, (_, i): P2 => [a[2 * i] / 1e4, a[2 * i + 1] / 1e4]);
};

class Maker {
  constructor(readonly wasm: ManifoldToplevel, readonly keep: Keep, readonly spec: GearworkSpec) {}

  outline(id: OutlineId): CrossSection {
    const o = ring(this.wasm, this.keep, points(id));
    return SHAVE[id] ? this.keep(o.offset(-SHAVE[id], 'Round', 2, 48)) : o;
  }
  /** A sticker over a region of a face (the plane at `height` along the frame's z). */
  flat(region: CrossSection, frame: Mat3, height = 1): StickerMesh {
    const ps = this.keep(region.simplify(0.0008)).toPolygons();
    const pts = ps.flat();
    const positions = new Float32Array(pts.length * 3);
    pts.forEach((p, i) => positions.set(mat3Vec(frame, [p[0], p[1], height + LIFT]), 3 * i));
    return { positions, indices: Uint32Array.from(this.wasm.triangulate(ps, 1e-9).flat()), normal: zOf(frame) };
  }
  /** Stickers of a piece on every face it reaches, with the black rim of the spec. */
  faceStickers(solid: Manifold, less?: (face: Mat3) => CrossSection | null): StickerMesh[] {
    const { keep, wasm } = this;
    const { rim, edge } = this.spec.look;
    return FACES6.flatMap((f) => {
      let top = keep(keep(solid.transform(mat4(mat3Transpose(f)))).slice(1 - 1e-4));
      const cut = less?.(f);
      if (cut) top = keep(top.subtract(cut));
      // The tips of the Crazy Gear Cube carry a small oval that comes nearer to their walls.
      const wall = top.decompose().map(keep).map((c) => (c.area() < 0.03 ? inset(keep, c, 0.4 * rim, 0.012) : inset(keep, c, rim, 0.012)));
      const s = keep(keep(wasm.CrossSection.union(wall)).intersect(square(wasm, keep, 1 - edge)));
      const round = keep(keep(s.offset(-0.012, 'Round', 2, 32)).offset(0.012, 'Round', 2, 32));
      // slivers along the cube's edges carry no sticker
      const big = round.decompose().filter((c) => keep(c).area() > 1.2e-3).flatMap((c) => c.toPolygons());
      return big.length ? [this.flat(keep(new wasm.CrossSection(big, 'NonZero')), f)] : [];
    });
  }
  /** A gear: cone over an outline, cut by the faces of the cube and hollowed by a ball. */
  gear(outline: CrossSection, cone: Mat3, less?: (face: Mat3) => CrossSection | null): Part {
    const { keep, wasm } = this;
    const sh = new Shape(wasm, keep);
    let solid = sh.cone(cone, outline, 0.2, 2.1);
    FACES6.forEach((f, i) => (solid = keep(solid.intersect(sh.halfSpace(zOf(f), 1, i + 1)))));
    const stickers = this.faceStickers(solid, less);
    return { solid: keep(solid.subtract(sh.ball(this.spec.look.inner, false))), shape: sh, stickers };
  }

  cones(b: Extract<GearworkSpec['body'], { kind: 'cones' }>): Record<string, Part> {
    const { keep } = this;
    const at = { corner: frameAt(normalize([1, 1, 1]), N.z), edge: frameAt(normalize([0, 1, 1]), N.x), centre: IDENTITY3 };
    if (b.core) {
      // Every piece has its own shape: drawn in place. A third of a turn about the diagonal and the half turns across it carry pieces into others.
      const parts: Record<string, Part> = {};
      for (const p of PIECES) {
        const frame = mat3Mul(b.core, mat3Mul(CUBE_GROUP.elements[p.from], at[p.kind]));
        parts[`${p.kind}:${p.name}`] = this.gear(this.outline(b[p.kind]), frame);
      }
      return parts;
    }
    const parts: Record<string, Part> = {
      corner: this.gear(this.outline(b.corner), at.corner),
      edge: this.gear(this.outline(b.edge), at.edge),
      centre: this.gear(this.outline(b.centre), at.centre),
    };
    if (b.bracket) {
      // on both faces of the edge, between the gear and the centre
      const sh = new Shape(this.wasm, keep);
      const tiles = [IDENTITY3, frameAt(N.y, [-1, 0, 0])].map((f) => keep(sh.cone(f, this.outline(b.bracket!), 0.25, 1.2).intersect(sh.halfSpace(zOf(f), 0.97, 1))));
      parts.bracket = { solid: keep(this.wasm.Manifold.union(tiles).subtract(sh.ball(this.spec.look.inner, false))), shape: sh, stickers: [] };
    }
    if (b.middle) parts.middle = this.gear(this.outline(b.middle), frameAt(normalize([1, 0, 1]), N.y));
    if (b.plainStickers) this.helloStickers(parts);
    return parts;
  }
  /** The HelloCube's stickers are smaller and simpler than its plastic. */
  private helloStickers(parts: Record<string, Part>): void {
    const top = frameAt(N.y, N.x); // x right, y to the back
    const right: Mat3 = [0, 0, 1, 0, 1, 0, -1, 0, 0]; // x to the back, y up
    const flip = (id: OutlineId, sx: number, sy: number): CrossSection => inset(this.keep, ring(this.wasm, this.keep, points(id).map(([x, y]): P2 => [sx * x, sy * y])), 0, 0.012);
    const set = (k: string, stickers: StickerMesh[]) => (parts[k] = { ...parts[k], stickers });
    set('corner', [this.flat(flip('hello.cornerSide', 1, 1), IDENTITY3), this.flat(flip('hello.cornerSide', -1, 1), right), this.flat(flip('hello.cornerTop', 1, -1), top)]);
    set('edge', [this.flat(flip('hello.domeSide', 1, 1), IDENTITY3), this.flat(flip('hello.domeSide', 1, -1), top)]);
    set('middle', [this.flat(flip('hello.middle', 1, 1), IDENTITY3), this.flat(flip('hello.middle', -1, 1), right)]);
    // a little gear of eight teeth round a hole
    const teeth = Array.from({ length: 96 }, (_, i): P2 => {
      const a = (i / 96) * 2 * Math.PI;
      const r = 0.107 + 0.018 * Math.tanh(3 * Math.cos(8 * a));
      return [r * Math.cos(a), r * Math.sin(a)];
    });
    set('centre', [this.flat(this.keep(ring(this.wasm, this.keep, teeth).subtract(disc(this.wasm, this.keep, 0.045))), IDENTITY3)]);
  }

  shift(b: Extract<GearworkSpec['body'], { kind: 'shift' }>): Record<string, Part> {
    const at = { large: frameAt(normalize([1, 1, 1]), N.z), small: frameAt(normalize([-1, 1, 1]), N.z) };
    if (!b.ball) return { large: this.gear(this.outline(b.large), at.large), small: this.gear(this.outline(b.small), at.small) };
    const { keep, wasm, spec } = this;
    const make = (k: 'large' | 'small'): Part => {
      const sh = new Shape(wasm, keep);
      const o = this.outline(b[k]);
      const solid = keep(keep(sh.cone(at[k], o, 0.2, 1.1).intersect(sh.ball(1, true, true, 2 * BALL))).subtract(sh.ball(spec.look.inner, false)));
      const top = inset(keep, o, spec.look.rim, 0.012);
      if (k === 'small') return { solid, shape: sh, stickers: [this.curved(top, at[k], [-1, 1, 1])] };
      // three colours that meet on the axis, with a black line between them along the cube's edges
      const w = 0.026;
      const stickers = [0, 120, 240].map((turn) => {
        const far = 3;
        const wedge = ring(wasm, keep, [[2 * w, 0], [far, Math.sqrt(3) * far], [-far, Math.sqrt(3) * far], [-far, -Math.sqrt(3) * far], [far, -Math.sqrt(3) * far]].slice(0, 2).concat([[far, -Math.sqrt(3) * far]]) as unknown as P2[]);
        const part = inset(keep, keep(top.intersect(keep(keep(wedge.translate([w * 0.4, 0])).rotate(turn)))), 0, 0.01);
        const a = turn * RAD;
        const toward = mat3Vec(at[k], [Math.cos(a), Math.sin(a), 0.2]);
        return this.curved(part, at[k], toward);
      });
      return { solid, shape: sh, stickers };
    };
    return { large: make('large'), small: make('small') };
  }
  /** A sticker on the ball: the outer skin of a thin cone. */
  private curved(region: CrossSection, frame: Mat3, normal: Vec3): StickerMesh {
    const { keep, wasm } = this;
    const [r0, r1] = [1 - 0.004, 1 + LIFT];
    const [z0, z1] = [0.3, 1.1];
    const k = z1 / z0;
    const cone = keep(keep(keep(keep(region.simplify(0.0008)).scale([z0, z0])).extrude(z1 - z0, 0, 0, [k, k])).translate([0, 0, z0]));
    const skin = keep(keep(wasm.Manifold.sphere(r1, 2 * BALL)).subtract(keep(wasm.Manifold.sphere(r0, 2 * BALL))));
    const m = meshData(keep(keep(cone.intersect(skin)).transform(mat4(frame))).getMesh());
    // only what faces outwards
    const len = (i: number) => Math.hypot(m.positions[3 * i], m.positions[3 * i + 1], m.positions[3 * i + 2]);
    const mid = (r0 + r1) / 2;
    const tri: number[] = [];
    for (let i = 0; i < m.indices.length; i += 3) if ([0, 1, 2].every((c) => len(m.indices[i + c]) > mid)) tri.push(m.indices[i], m.indices[i + 1], m.indices[i + 2]);
    const to = new Map<number, number>();
    const positions: number[] = [];
    const normals: number[] = [];
    const indices = tri.map((v) => {
      let at = to.get(v);
      if (at === undefined) {
        to.set(v, (at = to.size));
        const p = normalize([m.positions[3 * v], m.positions[3 * v + 1], m.positions[3 * v + 2]]);
        positions.push(p[0] * r1, p[1] * r1, p[2] * r1);
        normals.push(...p);
      }
      return at;
    });
    return { positions: Float32Array.from(positions), indices: Uint32Array.from(indices), normal: normalize(normal), normals: Float32Array.from(normals) };
  }

  timur(): Record<string, Part> {
    const { keep, wasm, spec } = this;
    const { inner } = spec.look;
    const diagonal = normalize([1, 1, 1]);
    const at = { corner: frameAt(diagonal, N.z), edge: frameAt(normalize([0, 1, 1]), N.x) };
    const three = [IDENTITY3, frameAt(N.x, N.y), frameAt(N.y, N.z)];
    const tiles = (ids: readonly OutlineId[], frames: readonly Mat3[]): Part => {
      const sh = new Shape(wasm, keep);
      const solids: Manifold[] = [];
      const stickers: StickerMesh[] = [];
      frames.forEach((f, i) => ids.forEach((id) => {
        const o = this.outline(id);
        solids.push(keep(sh.cone(f, o, 0.4, 1.3).intersect(sh.halfSpace(zOf(f), 1, i + 1))));
        stickers.push(this.flat(inset(keep, o, 0.018, 0.012), f));
      }));
      return { solid: keep(keep(wasm.Manifold.union(solids)).subtract(sh.ball(inner, false))), shape: sh, stickers };
    };
    // The post: a six-sided bar along the diagonal, ending in a corner of a larger cube.
    const { apothem, top } = POST;
    const hex = ring(wasm, keep, [0, 1, 2, 3, 4, 5].map((k): P2 => [(apothem / Math.cos(30 * RAD)) * Math.cos((30 + 60 * k) * RAD), (apothem / Math.cos(30 * RAD)) * Math.sin((30 + 60 * k) * RAD)]));
    /** The post where it passes the plane at `h` of a face, as a hexagon askew. */
    const A = apothem * Math.sqrt(6);
    const through = (h: number, grow = 0): CrossSection => {
      const a = A + grow * Math.sqrt(6);
      return ring(wasm, keep, [0, 1, 2, 3, 4, 5].map((k): P2 => {
        // corners of |u + v|, |2v - u|, |2u - v| <= a
        const [u, v] = ([[2 / 3, 1 / 3], [1 / 3, 2 / 3], [-1 / 3, 1 / 3], [-2 / 3, -1 / 3], [-1 / 3, -2 / 3], [1 / 3, -1 / 3]] as const)[k];
        return [h - u * a, h - v * a];
      }));
    };
    const cog = this.gear(this.outline('timur.corner'), at.corner, (f) => (dot(zOf(f), diagonal) > 0 ? through(1) : null));
    const post = three.reduce((m, f, i) => keep(m.intersect(cog.shape.halfSpace(zOf(f), top, i + 11))), cog.shape.prism(at.corner, hex, 0.9, 3, 10));
    const caps = three.map((f) => {
      const s = keep(through(top).intersect(ring(wasm, keep, [[-9, -9], [top, -9], [top, top], [-9, top]])));
      return this.flat(inset(keep, s, 0.03, 0.012), f, top);
    });
    return {
      corner: tiles(['timur.trapezoid', 'timur.kite'], three),
      gear: { solid: keep(cog.solid.add(post)), shape: cog.shape, stickers: [...cog.stickers, ...caps] },
      edge: tiles(['timur.triangle'], [IDENTITY3, frameAt(N.y, [-1, 0, 0])]),
      cog: this.gear(this.outline('timur.edge'), at.edge),
      centre: { ...this.gear(this.outline('timur.centre'), IDENTITY3), stickers: [this.flat(disc(wasm, keep, 0.05), IDENTITY3)] },
    };
  }

  /** A piece of a 3x3x3 cut at ±cut, less what `bite` takes away. */
  private cubie(kind: 'corner' | 'edge' | 'centre', cut: number, gap: number): { sh: Shape; solid: Manifold; faces: Mat3[] } {
    const { keep, wasm } = this;
    const sh = new Shape(wasm, keep);
    const home = { corner: [1, 1, 1], edge: [0, 1, 1], centre: [0, 0, 1] }[kind];
    let solid: Manifold | null = null;
    const faces: Mat3[] = [];
    ([N.x, N.y, N.z] as const).forEach((n, i) => {
      const back: Vec3 = [-n[0], -n[1], -n[2]];
      const planes = home[i] ? [sh.halfSpace(n, 1, 1 + i), sh.halfSpace(back, -(cut + gap), 4 + i, false)] : [sh.halfSpace(n, cut - gap, 1 + i, false), sh.halfSpace(back, cut - gap, 4 + i, false)];
      for (const p of planes) solid = solid ? keep(solid.intersect(p)) : p;
    });
    if (home[2]) faces.push(IDENTITY3);
    if (home[1]) faces.push(frameAt(N.y, N.z));
    if (home[0]) faces.push(frameAt(N.x, N.y));
    return { sh, solid: solid!, faces };
  }

  geary(): Record<string, Part> {
    const top = frameAt(N.y, [-1, 0, 0]); // x left, y to the front: the edge at the top of its picture
    const out: Record<string, Part> = {};
    for (const kind of ['corner', 'edge', 'centre'] as const) {
      const { sh, solid } = this.cubie(kind, GEARY_CUT, 0.004);
      const o = this.outline(kind === 'centre' ? 'geary.star' : `geary.${kind}`);
      const frames = kind === 'corner' ? [IDENTITY3, frameAt(N.x, N.y), frameAt(N.y, N.z)] : kind === 'edge' ? [IDENTITY3, top] : [IDENTITY3];
      out[kind] = { solid, shape: sh, stickers: frames.map((f) => this.flat(o, f)) };
    }
    return out;
  }

  /** `size`: of the pattern on the faces, against that of the Gear Orbit. */
  orbit(towers: boolean, halves: boolean, size = 1): Record<string, Part> {
    const { keep, wasm, spec } = this;
    const { edge } = spec.look;
    const CUT = ORBIT_CUT * size;
    const [disc0, hole, sticker0, cap0, frameIn, capIn, cross0, rim, ring0, in0] = [ORBIT.disc, ORBIT.hole, ORBIT.sticker, ORBIT.cap, ORBIT.frameIn, ORBIT.capIn, ORBIT.cross, 0.056, 0.298, 0.04].map((x) => x * size);
    const o = { ...ORBIT, disc: disc0, hole, sticker: sticker0, cap: cap0, frameIn, capIn, cross: cross0, frame: ORBIT.frame.map((x) => x * size) };
    const out: Record<string, Part> = {};
    const signs = [1, -1].flatMap((x) => [1, -1].map((y): P2 => [x, y]));
    const discs = (r: number): CrossSection => keep(wasm.CrossSection.union(signs.map(([x, y]) => disc(wasm, keep, r, x * CUT, y * CUT))));
    const box = (x0: number, x1: number, y0: number, y1: number): CrossSection => ring(wasm, keep, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
    for (const kind of ['corner', 'edge', 'centre'] as const) {
      const { sh, solid: whole, faces } = this.cubie(kind, CUT, o.gap);
      let solid = whole;
      for (const f of faces) for (const [x, y] of signs) solid = keep(solid.subtract(sh.hole(f, x * CUT, y * CUT, o.hole, 1 - o.depth)));
      const e = 1 - edge;
      const r = keep(discs(ring0));
      const stickers = faces.flatMap((f) => {
        if (kind === 'centre') {
          const frame = keep(keep(keep(box(-CUT + in0, CUT - in0, -CUT + in0, CUT - in0).subtract(discs(o.frame[1]))).subtract(keep(box(-o.frameIn, o.frameIn, -o.frameIn, o.frameIn).subtract(discs(o.frame[0]))))).simplify(0.0005));
          const cap = keep(box(-o.capIn, o.capIn, -o.capIn, o.capIn).subtract(discs(o.cap)));
          return [this.flat(frame, f), this.flat(inset(keep, cap, 0, 0.01), f)];
        }
        // the frame's x and y both point along the piece's long sides or to the outside
        const inv = mat3Transpose(f);
        const mid = mat3Vec(inv, kind === 'corner' ? [1, 1, 1] : [0, 1, 1]);
        const span = (a: number): [number, number] => (a > 0.5 ? [CUT + rim, e] : a < -0.5 ? [-e, -CUT - rim] : [-CUT + rim, CUT - rim]);
        const [[x0, x1], [y0, y1]] = [span(mid[0]), span(mid[1])];
        return [this.flat(inset(keep, keep(box(x0, x1, y0, y1).subtract(r)), 0, 0.012), f)];
      });
      out[kind] = { solid, shape: sh, stickers };
    }
    // Quarter 0 of the disc at the upper right of the front face: the one at the cube's corner. A half has quarters 0 and 1.
    const piece = (half: boolean, z1: number, radius: number = o.disc, sticker: number = o.sticker): Part => {
      const sh = new Shape(wasm, keep);
      const g = o.gap;
      const wedge = half ? box(CUT - 1, CUT + 1, CUT + g, CUT + 1) : box(CUT + g, CUT + 1, CUT + g, CUT + 1);
      const c = o.cross;
      const top = half ? box(CUT - 1, CUT + 1, CUT + c, CUT + 1) : box(CUT + c, CUT + 1, CUT + c, CUT + 1);
      const region = keep(disc(wasm, keep, radius, CUT, CUT).intersect(wedge));
      const solid = keep(sh.prism(IDENTITY3, region, 1 - o.depth + 0.006, z1 + 0.5).intersect(sh.halfSpace(N.z, z1, 1)));
      return { solid, shape: sh, stickers: [this.flat(inset(keep, keep(disc(wasm, keep, sticker, CUT, CUT).intersect(top)), 0, 0.01), IDENTITY3, z1)] };
    };
    out.quarter = piece(false, 1);
    if (towers) out.tower = piece(true, 1 + o.tower, o.towerRadius, o.towerRadius - 0.018);
    if (halves) out.half = piece(true, 1);
    return out;
  }
}

/** The exact bodies, owned by the caller's scope (tests intersect them). */
export function buildParts(wasm: ManifoldToplevel, keepEach: Keep, spec: GearworkSpec): Record<string, Part> {
  // some operations hand back the object they were given; it may only be released once
  const seen = new Set<unknown>();
  const keep: Keep = (m) => (seen.has(m) ? m : (seen.add(m), keepEach(m)));
  const make = new Maker(wasm, keep, spec);
  const b = spec.body;
  const parts = b.kind === 'cones' ? make.cones(b) : b.kind === 'shift' ? make.shift(b) : b.kind === 'timur' ? make.timur() : b.kind === 'geary' ? make.geary() : make.orbit(b.towers, !!b.halves, b.pattern);
  return parts;
}

export const filletOf = (spec: GearworkSpec): FilletOptions => ({
  outerRadius: spec.look.round, innerRadius: spec.look.round / 3, step: 0.03, arcStep: 22 * RAD, maxReach: 1.7 * spec.look.round, maxTurn: 16 * RAD,
});

export function roundedSolid(p: Part, fillet: FilletOptions | null): Manifold {
  if (!fillet) return p.solid;
  const { surfaces, prims, wasm, keep } = p.shape;
  const removers = findCreases(p.solid.getMesh(), surfaces, prims)
    .filter((c) => surfaces[c.a].outer || surfaces[c.b].outer)
    .flatMap((c) => creaseRemovers(wasm, surfaces[c.a], surfaces[c.b], c.points, fillet).map(keep));
  if (!removers.length) return p.solid;
  const body = keep(wasm.Manifold.difference([p.solid, ...removers]));
  // crumbs left between two rounded edges
  const parts = body.decompose().map(keep);
  const big = parts.filter((x) => x.volume() > 2e-4);
  return big.length === parts.length ? body : keep(wasm.Manifold.union(big));
}

export function buildGeometry(wasm: ManifoldToplevel, spec: GearworkSpec, fillet: FilletOptions | null = filletOf(spec)): GearworkGeometry {
  return scoped((keep) => {
    const parts = buildParts(wasm, keep, spec);
    return Object.fromEntries(Object.entries(parts).map(([k, p]): [string, PartGeometry] => [k, {
      body: bodyData(roundedSolid(p, fillet).getMesh(), p.shape.surfaces, p.shape.prims),
      pick: meshData(p.solid.getMesh()),
      stickers: p.stickers,
    }]));
  });
}
