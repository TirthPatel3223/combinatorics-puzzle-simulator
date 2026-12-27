import type { Manifold, ManifoldToplevel, Mat4, Mesh, Vec2 } from 'manifold-3d';
import { type Vec3, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import { scoped } from '../../render/manifold';
import { colourThrough, flatFace } from '../../render/through';
import { type FaceId, LOOK, MM, PATTERN } from '../config';
import { FACE_NORMAL, perpBasis } from '../geometry';

/**
 * Solid pieces of the MFJS MeiLong Polaris Cube.
 *
 * Every piece is filled from its outside down to the small ball in the middle. That works because the cut between a star
 * and the corner beside it is the surface which the straight side of the star sweeps when that corner turns: round as seen
 * along the corner's diagonal, so the corner turns in it freely, yet a straight line on the face of the cube.
 *
 * Prototypes: 0 = star centre on F, 1 = corner UFR, 2 = edge triangle of UFR on the U-F edge. Each is split into one part for
 * each of its colours; the colours go all the way through.
 */

export interface MeshData {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
}

export interface PickMeshData {
  readonly positions: Float32Array;
  readonly indices: Uint32Array;
}

export interface ColoredPart extends MeshData {
  /** Face in the prototype frame whose solved colour this part has. */
  readonly localFace: FaceId;
}

export interface ShapeGeometry {
  /** One part for each colour (1 for a centre, 3 for a corner, 2 for an edge triangle). */
  readonly parts: readonly ColoredPart[];
  /** The whole body for picking. */
  readonly pick: PickMeshData;
  /** Volume of the body in cube units. */
  readonly volume: number;
  /** Connected parts of the body (1). */
  readonly components: number;
}

export interface CsgOptions {
  readonly gap: number;
  readonly sweepGap: number;
  readonly boxRound: number;
  readonly cutRound: number;
  readonly starScale: number;
  readonly capScale: number;
  readonly starValleyR: number;
  readonly starTipR: number;
  readonly cornerTipR: number;
  readonly edgeTipR: number;
  readonly coreR: number;
  readonly segments: number;
}

export function defaultCsgOptions(): CsgOptions {
  return {
    gap: LOOK.gapMm * MM,
    sweepGap: LOOK.sweepGapMm * MM,
    boxRound: LOOK.boxRoundMm * MM,
    cutRound: LOOK.cutRoundMm * MM,
    starScale: PATTERN.starScale,
    capScale: PATTERN.capScale,
    starValleyR: PATTERN.starValleyRadiusMm * MM,
    starTipR: PATTERN.starTipRadiusMm * MM,
    cornerTipR: PATTERN.cornerTipRadiusMm * MM,
    edgeTipR: PATTERN.edgeTipRadiusMm * MM,
    coreR: PATTERN.coreR,
    segments: LOOK.sweepSegments,
  };
}

type Keep = <M extends { delete(): void }>(m: M) => M;

function frameTo(axis: Vec3, origin: Vec3): Mat4 {
  const [u, w] = perpBasis(axis);
  return [u[0], u[1], u[2], 0, w[0], w[1], w[2], 0, axis[0], axis[1], axis[2], 0, origin[0], origin[1], origin[2], 1];
}

function halfSpace(wasm: ManifoldToplevel, keep: Keep, normalOutward: Vec3, d: number): Manifold {
  // Keeps points where normalOutward · x <= d (inward = -normalOutward).
  // Build cube [0, 8] along +z then map +z to -normalOutward with origin at d * normalOutward!
  const n = normalize(normalOutward);
  const inward: Vec3 = [-n[0], -n[1], -n[2]];
  const box = keep(keep(wasm.Manifold.cube([8, 8, 8], true)).translate([0, 0, 4]));
  return keep(box.transform(frameTo(inward, scale(n, d))));
}

function roundedBox(wasm: ManifoldToplevel, keep: Keep, r: number): Manifold {
  if (r <= 1e-6) return keep(wasm.Manifold.cube([2, 2, 2], true));
  const ball = keep(wasm.Manifold.sphere(r, 32));
  const pts: Manifold[] = [];
  const d = 1 - r;
  for (let i = 0; i < 8; i++) {
    pts.push(keep(ball.translate([i & 1 ? d : -d, i & 2 ? d : -d, i & 4 ? d : -d])));
  }
  return keep(wasm.Manifold.hull(pts));
}

const SQRT10 = Math.sqrt(10);

/**
 * Exact analytic D4-symmetric 4-pointed star boundary with fixed vertex count (zero Clipper
 * quantization noise or staircase artifacts). Ordered strictly CCW around (0, 0).
 */
function starRing(opts: CsgOptions, inset: number, arcSegs = 20): Vec2[] {
  const sEff = opts.starScale - inset * SQRT10;
  const rTip = Math.max(0.002, opts.starTipR - inset);
  const rVal = Math.max(0.002, opts.starValleyR + inset);
  const cTip = sEff - rTip * SQRT10;
  const cVal = (sEff + rVal * SQRT10) / 4;

  // Quadrant 1 CCW boundary from +u axis to +v axis:
  const q1: Vec2[] = [];
  const aTipStart = 0;
  const aTipEnd = Math.atan2(3, 1); // normal of u + 3v = sEff is (1, 3)
  for (let i = 0; i <= arcSegs; i++) {
    const a = aTipStart + ((aTipEnd - aTipStart) * i) / arcSegs;
    q1.push([cTip + rTip * Math.cos(a), rTip * Math.sin(a)]);
  }
  const aValStart = Math.atan2(-3, -1); // -108.435 deg
  const aValEnd = Math.atan2(-1, -3); // -161.565 deg (CW concave arc through -135 deg)
  for (let i = 0; i <= arcSegs; i++) {
    const a = aValStart + ((aValEnd - aValStart) * i) / arcSegs;
    q1.push([cVal + rVal * Math.cos(a), cVal + rVal * Math.sin(a)]);
  }
  const aTopStart = Math.atan2(1, 3); // normal of 3u + v = sEff is (3, 1)
  const aTopEnd = Math.PI / 2;
  for (let i = 0; i < arcSegs; i++) {
    // omit i === arcSegs so q2's i === 0 seamlessly supplies (0, cTip + rTip)
    const a = aTopStart + ((aTopEnd - aTopStart) * i) / arcSegs;
    q1.push([rTip * Math.cos(a), cTip + rTip * Math.sin(a)]);
  }

  // Rotate q1 cleanly by 0, 90, 180, 270 deg around origin
  const out: Vec2[] = [];
  for (const [x, y] of q1) out.push([x, y]);
  for (const [x, y] of q1) out.push([-y, x]);
  for (const [x, y] of q1) out.push([-x, -y]);
  for (const [x, y] of q1) out.push([y, -x]);
  return out;
}

/**
 * Loft a single smooth, watertight 3D star solid directly from aligned analytic rings
 * `(inset, z)` using `Manifold.ofMesh`.
 */
function loftStarSolid(
  wasm: ManifoldToplevel,
  keep: Keep,
  opts: CsgOptions,
  rings: ReadonlyArray<{ readonly inset: number; readonly z: number }>,
): Manifold {
  const polys = rings.map((r) => starRing(opts, r.inset));
  const ringN = polys[0].length;
  const numRings = rings.length;
  const verts: number[] = [];
  const tris: number[] = [];

  for (let r = 0; r < numRings; r++) {
    const z = rings[r].z;
    for (let i = 0; i < ringN; i++) {
      verts.push(polys[r][i][0], polys[r][i][1], z);
    }
  }
  const botCenterIdx = numRings * ringN;
  verts.push(0, 0, rings[0].z);
  const topCenterIdx = botCenterIdx + 1;
  verts.push(0, 0, rings[numRings - 1].z);

  // Quad strips between consecutive rings (CCW seen from outside)
  for (let r = 0; r < numRings - 1; r++) {
    const a0 = r * ringN;
    const b0 = (r + 1) * ringN;
    for (let i = 0; i < ringN; i++) {
      const ni = (i + 1) % ringN;
      tris.push(a0 + i, a0 + ni, b0 + ni);
      tris.push(a0 + i, b0 + ni, b0 + i);
    }
  }
  // Bottom cap (-z normal) & Top cap (+z normal) from center
  const topBase = (numRings - 1) * ringN;
  for (let i = 0; i < ringN; i++) {
    const ni = (i + 1) % ringN;
    tris.push(botCenterIdx, ni, i);
    tris.push(topCenterIdx, topBase + i, topBase + ni);
  }

  const mesh = new wasm.Mesh({
    numProp: 3,
    vertProperties: new Float32Array(verts),
    triVerts: new Uint32Array(tris),
  });
  mesh.merge();
  return keep(wasm.Manifold.ofMesh(mesh));
}

const DIAGONAL: Vec3 = [1 / Math.sqrt(3), 1 / Math.sqrt(3), 1 / Math.sqrt(3)];
/** The cone about a corner's diagonal that touches the three middle planes: 35.26 deg. */
const CONE_TAN = Math.SQRT1_2;
const CONE_COS = Math.sqrt(2 / 3);
/** Heights along the diagonal at which the profiles are taken. */
const PROFILE_TOP = 1.9;
const PROFILE_STEPS = 380;

/**
 * How far from the diagonal the line 3u + v = s of the face w = 1 is, at height h along the diagonal (where the line, and its
 * mirror image, turn into a hyperboloid). Infinite beyond the notch and the tip of the star.
 */
function sideRadius(s: number, h: number): number {
  const u = (1 + s - Math.sqrt(3) * h) / 2;
  return u < 0 || u > s / 4 ? Infinity : Math.sqrt(u * u + (s - 3 * u) ** 2 + 1 - h * h);
}

/** Half the outline, by height along the corner's diagonal, of what the stars leave free round a corner: [radius, height]. */
export function starProfile(opts: CsgOptions): Vec2[] {
  // A hair outside the star's own outline on the face, so that the outline decides there: its straight sides, and its rounded
  // notch, which reaches a little closer to the diagonal than they do.
  const s = opts.starScale + 0.004;
  const notch = starRing(opts, -0.0013)
    .filter(([u, v]) => u > 0.15 && v > 0.15)
    .map(([u, v]): Vec2 => [Math.sqrt(u * u + v * v + 1 - (u + v + 1) ** 2 / 3), (u + v + 1) / Math.sqrt(3)])
    .sort((a, b) => a[1] - b[1]);
  const notchRadius = (h: number): number => {
    const i = notch.findIndex((p) => p[1] >= h);
    if (i < 1) return i === 0 && notch[0][1] - h < 0.01 ? notch[0][0] : Infinity;
    const [[r0, h0], [r1, h1]] = [notch[i - 1], notch[i]];
    return r0 + ((r1 - r0) * (h - h0)) / Math.max(1e-9, h1 - h0);
  };
  const out: Vec2[] = [];
  for (let i = 0; i <= PROFILE_STEPS; i++) {
    const h = (PROFILE_TOP * i) / PROFILE_STEPS;
    out.push([Math.min(h * CONE_TAN + opts.gap / 2 / CONE_COS, sideRadius(s, h), notchRadius(h)), h]);
  }
  return out;
}

/** The same for the outside of a corner with its three edge triangles: at least `sweepGap` inside `starProfile`. */
export function capProfile(opts: CsgOptions): Vec2[] {
  const star = starProfile(opts);
  return star.map(([, h]) => {
    let r = Math.min(h * CONE_TAN - opts.gap / 2 / CONE_COS, sideRadius(opts.capScale, h));
    for (const [r2, h2] of star) {
      const d = Math.abs(h - h2);
      if (d < opts.sweepGap) r = Math.min(r, r2 - Math.sqrt(opts.sweepGap ** 2 - d * d));
    }
    return [Math.max(0, r), h];
  });
}

/** The same line with as few points as keep it within `tol`. */
function thin(line: readonly Vec2[], tol: number): Vec2[] {
  if (line.length < 3) return [...line];
  const [a, b] = [line[0], line[line.length - 1]];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const off = line.map((p) => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / l);
  const k = off.indexOf(Math.max(...off));
  return off[k] <= tol ? [a, b] : [...thin(line.slice(0, k + 1), tol).slice(0, -1), ...thin(line.slice(k), tol)];
}

/** The body swept by a profile about the diagonal of corner UFR. */
function sweep(wasm: ManifoldToplevel, keep: Keep, opts: CsgOptions, profile: readonly Vec2[]): Manifold {
  const first = profile.findIndex(([r]) => r > 0);
  const ring: Vec2[] = [[0, profile[Math.max(0, first - 1)][1]], ...thin(profile.slice(first), 2e-4), [0, PROFILE_TOP]];
  return keep(keep(wasm.Manifold.revolve([ring], opts.segments)).transform(frameTo(DIAGONAL, [0, 0, 0])));
}

/** Turns (inset, height) of a quarter-round along the edge of a face. */
function roundRings(r: number, from: number): Array<{ readonly inset: number; readonly z: number }> {
  const steps = 6;
  return Array.from({ length: steps + 1 }, (_, k) => {
    const a = from + ((Math.PI / 2 - from) * k) / steps;
    return { inset: r * (1 - Math.cos(a)), z: 1 - r + r * Math.sin(a) };
  });
}

/** The star centre on F. */
export function buildCenterSolid(wasm: ManifoldToplevel, keep: Keep, opts: CsgOptions): Manifold {
  let solid = loftStarSolid(wasm, keep, opts, [{ inset: 0, z: 0 }, ...roundRings(opts.cutRound, 0)]);
  solid = keep(solid.intersect(roundedBox(wasm, keep, opts.boxRound)));
  for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) solid = keep(solid.intersect(halfSpace(wasm, keep, [x, y, -1], -opts.gap / 2)));
  const free = sweep(wasm, keep, opts, starProfile(opts));
  for (const deg of [0, 90, 180, 270]) solid = keep(solid.subtract(keep(free.rotate([0, 0, deg]))));
  return keep(solid.subtract(keep(wasm.Manifold.sphere(opts.coreR + opts.gap / 2, 64))));
}

/** A corner with its three edge triangles, not yet parted. */
function buildCap(wasm: ManifoldToplevel, keep: Keep, opts: CsgOptions): Manifold {
  let solid = keep(roundedBox(wasm, keep, opts.boxRound).intersect(sweep(wasm, keep, opts, capProfile(opts))));
  for (const n of [[-1, 0, 0], [0, -1, 0], [0, 0, -1]] as const) solid = keep(solid.intersect(halfSpace(wasm, keep, n, -opts.gap / 2)));
  return keep(solid.subtract(keep(wasm.Manifold.sphere(opts.coreR + opts.gap / 2, 64))));
}

/** A line a·u + b·v >= c on the face w = 1, with (a, b) of length 1. */
type Side = readonly [a: number, b: number, c: number];
const side = (a: number, b: number, c: number, inset = 0): Side => {
  const l = Math.hypot(a, b);
  return [a / l, b / l, c / l + inset];
};

/** How much a lid opens for each unit of depth: more than any side wall of a piece leans outward. */
const LID_FLARE = 0.55;

/**
 * What rounds the edges of one face of a piece, on w = 1: a convex lid with the outline of the face. The outline has its inner
 * tip, where sides `i` and `j` meet, rounded with radius `tip`. Below the face it opens, and lets go of the walls.
 */
function faceLid(wasm: ManifoldToplevel, keep: Keep, sides: readonly Side[], tip: number, round: number): Manifold {
  const ring = (inset: number, z: number): [number, number, number][] => {
    // Clipping a large square by the sides, once for the sides themselves and once for tangents of the rounded tip.
    const [p, q] = sides;
    const det = p[0] * q[1] - p[1] * q[0];
    const [cp, cq] = [p[2] + tip, q[2] + tip];
    const centre = [(cp * q[1] - cq * p[1]) / det, (p[0] * cq - q[0] * cp) / det];
    const [a0, a1] = [Math.atan2(p[1], p[0]), Math.atan2(q[1], q[0])];
    const turn = ((a1 - a0 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
    const cuts: Side[] = [...sides];
    for (let k = 1; k < 16; k++) {
      const n = [Math.cos(a0 + (turn * k) / 16), Math.sin(a0 + (turn * k) / 16)];
      cuts.push([n[0], n[1], n[0] * centre[0] + n[1] * centre[1] - tip]);
    }
    let poly: number[][] = [[-3, -3], [3, -3], [3, 3], [-3, 3]];
    for (const [a, b, c] of cuts) {
      const d = (v: readonly number[]) => a * v[0] + b * v[1] - c - inset;
      poly = poly.flatMap((v, i) => {
        const w = poly[(i + 1) % poly.length];
        const [x, y] = [d(v), d(w)];
        const t = x / (x - y);
        return [...(x >= 0 ? [v] : []), ...(x > 0 !== y > 0 && x !== y ? [[v[0] + t * (w[0] - v[0]), v[1] + t * (w[1] - v[1])]] : [])];
      });
    }
    return poly.map(([x, y]) => [x, y, z]);
  };
  const pts = [...ring(-LID_FLARE * 1.2, -0.2), ...roundRings(round, Math.atan(LID_FLARE)).flatMap((r) => ring(r.inset, r.z))];
  return keep(wasm.Manifold.hull(pts));
}

/** Turns a tool made for F, with (u, v) = (x, y), so that it is on another face of corner UFR; keeps the corner's diagonal. */
const cycle = (keep: Keep, m: Manifold, times: number): Manifold => (times === 0 ? m : keep(m.transform(times === 1 ? [0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1] : [0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1])));

const NORM = Math.sqrt(27);

/** The corner at UFR. */
export function buildCornerSolid(wasm: ManifoldToplevel, keep: Keep, opts: CsgOptions): Manifold {
  let solid = buildCap(wasm, keep, opts);
  const g = opts.gap / 2;
  for (const n of [[-5, 1, 1], [1, -5, 1], [1, 1, -5]] as const) solid = keep(solid.intersect(halfSpace(wasm, keep, n, -g)));
  const lid = faceLid(wasm, keep, [side(5, -1, 1 + g * NORM), side(-1, 5, 1 + g * NORM)], opts.cornerTipR, opts.cutRound);
  for (const k of [0, 1, 2]) solid = keep(solid.intersect(cycle(keep, lid, k)));
  return solid;
}

/** The edge triangle of UFR on the U-F edge. */
export function buildEdgeSolid(wasm: ManifoldToplevel, keep: Keep, opts: CsgOptions): Manifold {
  let solid = buildCap(wasm, keep, opts);
  const g = opts.gap / 2;
  solid = keep(solid.intersect(halfSpace(wasm, keep, [5, -1, -1], -g)));
  const lid = faceLid(wasm, keep, [side(3, 1, opts.capScale), side(-5, 1, -1 + g * NORM), side(1, 0, g)], opts.edgeTipR, opts.cutRound);
  solid = keep(solid.intersect(lid));
  // The other face is the mirror image in y = z.
  return keep(solid.intersect(keep(lid.transform([1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1]))));
}

/** Normals of the solid (sharp where faces meet at more than 38 deg), then one part for each colour. */
function toParts(mesh: Mesh, faces: readonly FaceId[]): ColoredPart[] {
  const { numProp, vertProperties: vp, triVerts: tv } = mesh;
  const nTri = tv.length / 3;
  const at = (v: number): Vec3 => [vp[v * numProp], vp[v * numProp + 1], vp[v * numProp + 2]];
  const triN: Vec3[] = [];
  const around = new Map<number, [tri: number, angle: number][]>();
  for (let t = 0; t < nTri; t++) {
    const p = [at(tv[3 * t]), at(tv[3 * t + 1]), at(tv[3 * t + 2])];
    const n = cross(sub(p[1], p[0]), sub(p[2], p[0]));
    triN.push(length(n) > 1e-14 ? normalize(n) : [0, 0, 0]);
    for (let k = 0; k < 3; k++) {
      const [a, b] = [sub(p[(k + 1) % 3], p[k]), sub(p[(k + 2) % 3], p[k])];
      const l = length(a) * length(b);
      const angle = l > 0 ? Math.acos(Math.min(1, Math.max(-1, dot(a, b) / l))) : 0;
      const v = tv[3 * t + k];
      if (!around.has(v)) around.set(v, []);
      around.get(v)!.push([t, angle]);
    }
  }
  const crease = Math.cos((38 * Math.PI) / 180);
  const positions: number[] = [];
  const normals: number[] = [];
  for (let t = 0; t < nTri; t++) {
    for (let k = 0; k < 3; k++) {
      const v = tv[3 * t + k];
      let n: Vec3 = [0, 0, 0];
      for (const [o, angle] of around.get(v)!) {
        const m = triN[o];
        if (dot(m, triN[t]) >= crease) n = [n[0] + m[0] * angle, n[1] + m[1] * angle, n[2] + m[2] * angle];
      }
      positions.push(...at(v));
      normals.push(...(length(n) > 1e-9 ? normalize(n) : triN[t]));
    }
  }
  const painted = colourThrough(
    { positions, normals, indices: Array.from({ length: 3 * nTri }, (_, i) => i), paint: new Array(3 * nTri).fill(-1) },
    faces.map((f, i) => flatFace(FACE_NORMAL[f], 1, i)),
  );
  return faces.map((localFace, c) => {
    const ids = new Map<number, number>();
    const [p, n, indices]: number[][] = [[], [], []];
    for (const i of painted.indices) {
      if (painted.paint[i] !== c) continue;
      let id = ids.get(i);
      if (id === undefined) {
        ids.set(i, (id = ids.size));
        p.push(...painted.positions.slice(3 * i, 3 * i + 3));
        n.push(...painted.normals.slice(3 * i, 3 * i + 3));
      }
      indices.push(id);
    }
    return { localFace, positions: new Float32Array(p), normals: new Float32Array(n), indices: new Uint32Array(indices) };
  });
}

function toPickMesh(mesh: Mesh): PickMeshData {
  const vp = mesh.vertProperties;
  const nVert = vp.length / mesh.numProp;
  const positions = new Float32Array(nVert * 3);
  for (let i = 0; i < nVert; i++) {
    positions[3 * i] = vp[i * mesh.numProp];
    positions[3 * i + 1] = vp[i * mesh.numProp + 1];
    positions[3 * i + 2] = vp[i * mesh.numProp + 2];
  }
  return { positions, indices: new Uint32Array(mesh.triVerts) };
}

/** The three shapes: 0 = star centre, 1 = corner, 2 = edge triangle. */
export function buildAllShapeGeometries(wasm: ManifoldToplevel, opts: CsgOptions): [ShapeGeometry, ShapeGeometry, ShapeGeometry] {
  const shape = (build: typeof buildCenterSolid, faces: readonly FaceId[]): ShapeGeometry =>
    scoped((keep) => {
      const body = build(wasm, keep, opts);
      const mesh = body.getMesh();
      return { parts: toParts(mesh, faces), pick: toPickMesh(mesh), volume: body.volume(), components: body.decompose().map(keep).length };
    });
  return [shape(buildCenterSolid, ['F']), shape(buildCornerSolid, ['U', 'F', 'R']), shape(buildEdgeSolid, ['U', 'F'])];
}

export async function loadManifold(wasmUrl?: string): Promise<ManifoldToplevel> {
  const { default: Module } = await import('manifold-3d');
  const wasm = await Module(wasmUrl ? { locateFile: () => wasmUrl } : undefined);
  wasm.setup();
  return wasm;
}
