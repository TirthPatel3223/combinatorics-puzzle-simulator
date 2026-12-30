import type { CrossSection, Manifold, ManifoldToplevel, Mat4, Mesh } from 'manifold-3d';
import { type Mat3, type Vec3, add, cross, dot, length, mat3Vec, normalize, scale, sub } from '../../puzzle/vec';
import { type EdgeLook, edgeLoss, turnOf } from '../../render/crisp';
import { type Surface, creaseRemovers, findCreases, projectPair, triangleOrigins, triangleSurface } from '../../render/fillet';
import { scoped } from '../../render/manifold';
import { FACE_NORMALS } from '../directions';
import { type Constraint, type Region, type RoundDef, type RoundKind, columnsDistance, distanceTo, gearFrame, gearOutline, outlineDistance, profileAt, radial } from '../round';

/**
 * Solids of the round-cut pieces (DuoMo, Carnation, Platypus): exact mesh booleans of planes, balls, cones,
 * cylinders and lathed surfaces, with every edge rounded by a rolling ball (src/render/fillet.ts).
 * Everything here is in units of the frame; `buildVisuals` scales it.
 */
type Keep = <M extends { delete(): void }>(m: M) => M;

const BIG = 9;
const SEGMENTS = 144;
/** Edges shorter than this, about a third of a millimetre, stay sharp. */
const CRUMB = 0.015;

const basis = (n: Vec3): [Vec3, Vec3] => {
  const u = normalize(cross(Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], n));
  return [u, cross(n, u)];
};
/** Carries +z to `n` and the origin to `at`. */
function frameTo(n: Vec3, at: Vec3 = [0, 0, 0]): Mat4 {
  const [u, w] = basis(n);
  return [...u, 0, ...w, 0, ...n, 0, ...at, 1] as unknown as Mat4;
}

/** The primitive of a region, grown by `grow`; its surfaces come in the order of `surfacesOf`. */
function primitive(wasm: ManifoldToplevel, q: Region, grow: number, keep: Keep, axes: readonly Vec3[]): Manifold {
  const { Manifold } = wasm;
  switch (q.type) {
    case 'half':
      return keep(keep(keep(Manifold.cube([2 * BIG, 2 * BIG, BIG], true)).translate([0, 0, -BIG / 2])).transform(frameTo(q.n, scale(q.n, q.d + grow))));
    case 'solid':
      return q.faces.map((f) => solidOf(wasm, { type: 'half', ...f }, grow, keep, axes)).reduce((a, b) => keep(a.intersect(b)));
    case 'form': {
      const R = q.reach;
      return keep(Manifold.levelSet((p) => -q.value(p as unknown as Vec3), { min: [-R, -R, -R], max: [R, R, R] }, 0.075, -grow, 1e-4));
    }
    case 'ball':
      return keep(keep(Manifold.sphere(q.r + grow, q.r > 2.2 ? SEGMENTS : SEGMENTS * 2)).translate([...q.c]));
    case 'cone': {
      const apex = -grow / Math.sin(q.angle);
      return keep(keep(Manifold.cylinder(BIG, 0, BIG * Math.tan(q.angle), SEGMENTS)).transform(frameTo(q.n, scale(q.n, apex))));
    }
    case 'cup':
      return keep(keep(Manifold.cylinder(BIG, q.r + grow, q.r + grow, SEGMENTS)).transform(frameTo(q.n, scale(q.n, q.lo - grow))));
    case 'gear': {
      // A cone over the outline, from the centre to a flat end far outside.
      const [u, w] = gearFrame(q);
      const n = q.teeth * 36;
      const far = 7;
      const at: number[] = [0, 0, 0, ...scale(q.n, far)];
      const tris: number[] = [];
      for (let i = 0; i < n; i++) {
        const a = (2 * Math.PI * i) / n;
        const r = far * Math.tan(gearOutline(q, a));
        at.push(...add(scale(q.n, far), add(scale(u, r * Math.cos(a)), scale(w, r * Math.sin(a)))));
        const j = (i + 1) % n;
        tris.push(0, 2 + j, 2 + i, 1, 2 + i, 2 + j);
      }
      return keep(new Manifold(new wasm.Mesh({ numProp: 3, vertProperties: Float32Array.from(at), triVerts: Uint32Array.from(tris) })));
    }
    case 'tube': {
      const pipe = keep(keep(Manifold.cylinder(BIG, q.r + q.width + grow, q.r + q.width + grow, SEGMENTS)).subtract(keep(keep(Manifold.cylinder(3 * BIG, q.r - grow, q.r - grow, SEGMENTS)).translate([0, 0, -BIG]))));
      return keep(pipe.transform(frameTo(q.n, scale(q.n, q.lo))));
    }
    case 'lathe': {
      // Above the profile, moved down by the distance along its own normal.
      const line: [number, number][] = [];
      const N = q.profile.length === 2 ? 1 : 40;
      for (let i = 0; i <= N; i++) {
        const r = (4 * i) / N;
        const { z, slope } = profileAt(q.profile, r);
        line.push([r, z - grow * Math.hypot(1, slope)]);
      }
      const top = Math.max(4, ...line.map((p) => p[1] + 1)); // beyond every corner
      return keep(keep(Manifold.revolve([[...line, [4, top], [0, top]]], SEGMENTS)).transform(frameTo(q.n)));
    }
    case 'spin': {
      // Both halves of the section, so that growing or shrinking it leaves the axis alone.
      const { CrossSection } = wasm;
      const half = keep(CrossSection.ofPolygons([(q.drawn ?? q.outline).map((p) => [p[0], p[1]] as [number, number])], 'EvenOdd'));
      const whole = keep(half.add(keep(half.mirror([1, 0]))));
      const grown = Math.abs(grow) < 1e-9 ? whole : keep(whole.offset(grow, 'Miter', 4));
      const right = keep(grown.intersect([[[0, -BIG * 2], [BIG * 2, -BIG * 2], [BIG * 2, BIG * 2], [0, BIG * 2]]]));
      return keep(keep(Manifold.revolve(right.toPolygons(), SEGMENTS)).transform(frameTo(q.n)));
    }
    case 'columns': {
      const R = q.h + 0.1;
      const raw = keep(Manifold.levelSet((p) => -columnsDistance(p as unknown as Vec3, axes, q.r, 50, q.blend), { min: [-R, -R, -R], max: [R, R, R] }, 0.075, 0, 1e-4));
      return raw;
    }
  }
}

/** Round solids that several pieces share, cut down to the room a puzzle takes up: most of a big ball never comes near it. */
const shared = new WeakMap<ManifoldToplevel, Map<string, Manifold>>();
function solidOf(wasm: ManifoldToplevel, q: Region, grow: number, keep: Keep, axes: readonly Vec3[]): Manifold {
  if (q.type !== 'ball' && q.type !== 'cone' && q.type !== 'spin' && q.type !== 'lathe') return primitive(wasm, q, grow, keep, axes);
  if (!shared.has(wasm)) shared.set(wasm, new Map());
  const known = shared.get(wasm)!;
  const key = JSON.stringify([q, grow]);
  if (!known.has(key)) {
    known.set(key, scoped((own) => {
      const solid = primitive(wasm, q, grow, own, axes).intersect(own(wasm.Manifold.cube([7, 7, 7], true)));
      solid.numTri(); // worked out now, while the two it is made of still exist
      return solid;
    }));
  }
  return known.get(key)!;
}

interface Skin {
  readonly surface: Surface;
  /** A seam in the hollow of a union: the surface counts only within this region. */
  readonly within: Region | null;
}

const gradient = (g: (p: Vec3) => number, p: Vec3): Vec3 => {
  const e = 1e-4;
  return normalize([
    g([p[0] + e, p[1], p[2]]) - g([p[0] - e, p[1], p[2]]),
    g([p[0], p[1] + e, p[2]]) - g([p[0], p[1] - e, p[2]]),
    g([p[0], p[1], p[2] + e]) - g([p[0], p[1], p[2] - e]),
  ]);
};

/** Signed distances of the surfaces of one constraint, negative towards the piece, moved in by `shrink`. */
function skinsOf(c: Constraint, shrink: number, group: number, axes: readonly Vec3[]): Skin[] {
  const { region: q, inside } = c;
  const s = inside ? 1 : -1;
  const outer = c.outer ?? false;
  const make = (kind: string, d: (p: Vec3) => number, n: (p: Vec3) => Vec3, within: Region | null = null): Skin => ({
    surface: { kind, g: (p) => s * d(p) + shrink, n: (p) => scale(n(p), s), outer, group, union: within !== null },
    within: inside ? null : within,
  });
  switch (q.type) {
    case 'half':
      return [make('half', (p) => dot(q.n, p) - q.d, () => q.n)];
    case 'solid':
      // Seen from inside it is a hollow: each face only counts where the others allow it.
      return q.faces.map((f, i) => make('half', (p) => dot(f.n, p) - f.d, () => f.n, { type: 'solid', faces: q.faces.flatMap((o, j) => (i === j ? [] : [{ n: o.n, d: o.d + 1e-3 }])) }));
    case 'form':
      return [make('form', q.value, (p) => gradient(q.value, p))];
    case 'ball':
      return [make('ball', (p) => length(sub(p, q.c)) - q.r, (p) => normalize(sub(p, q.c)))];
    case 'cone':
      return [make('cone', (p) => distanceTo(q, p), (p) => {
        const out = sub(p, scale(q.n, dot(p, q.n)));
        const l = length(out);
        return l < 1e-9 ? scale(q.n, -1) : sub(scale(out, Math.cos(q.angle) / l), scale(q.n, Math.sin(q.angle)));
      })];
    case 'cup':
      return [
        make('wall', (p) => radial(p, q.n) - q.r, (p) => normalize(sub(p, scale(q.n, dot(p, q.n)))), { type: 'half', n: scale(q.n, -1), d: -q.lo + 1e-3 }),
        make('floor', (p) => q.lo - dot(p, q.n), () => scale(q.n, -1), { ...q, lo: -BIG / 2, r: q.r + 1e-3 }),
      ];
    case 'tube': {
      const out = (p: Vec3) => normalize(sub(p, scale(q.n, dot(p, q.n))));
      return [
        make('pipe', (p) => radial(p, q.n) - q.r - q.width, out),
        make('plug', (p) => q.r - radial(p, q.n), (p) => scale(out(p), -1)),
        make('floor', (p) => q.lo - dot(p, q.n), () => scale(q.n, -1)),
      ];
    }
    case 'spin': {
      const line = q.drawn ?? q.outline;
      const d = (p: Vec3) => outlineDistance(line, radial(p, q.n), dot(p, q.n));
      return [make('spin', d, (p) => gradient(d, p))];
    }
    case 'gear':
    case 'lathe':
      return [make(q.type, (p) => distanceTo(q, p), (p) => gradient((x) => distanceTo(q, x), p))];
    case 'columns': {
      const d = (p: Vec3) => columnsDistance(p, axes, q.r, 50, q.blend);
      return [make('columns', d, (p) => gradient(d, p))];
    }
  }
}

export interface RoundLook {
  /** Half the gap between two pieces. */
  readonly gap: number;
  /** Rounding where a cut meets the outside, where two outside faces meet, and between two cuts. */
  readonly outer: number;
  readonly rim: number;
  readonly inner: number;
  /** Stickers, or none. */
  readonly sticker: { readonly border: number; readonly rim: number; readonly corner: number; readonly lift: number; readonly ring?: number;
    /** Given, the border along the puzzle's own edges is as wide as along the cuts, not `rim`. */
    readonly edges?: EdgeLook } | null;
}

/** Triangles of a piece in its first place, each marked as a coloured outside or a cut face. */
export interface RoundSolid {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** One flag per triangle: 1 = outside of the puzzle. */
  readonly outside: Uint8Array;
  readonly pick: Float32Array;
  readonly stickers: ReadonlyArray<{ readonly n: Vec3; readonly positions: Float32Array; readonly normals: Float32Array }>;
  readonly volume: number;
}

/** Vertices and normals of a sticker, flat or on a puffed-up face. */
type StickerSolid = RoundSolid['stickers'][number];

/** `body` gets the closed solid that is drawn; it is only good for the length of the call. */
export function buildRoundSolid(wasm: ManifoldToplevel, def: RoundDef, kind: RoundKind, look: RoundLook, body?: (solid: Manifold) => void): RoundSolid {
  return scoped((keep) => {
    const flat = look.sticker && kind.tiles.length ? stickersOf(wasm, kind, exactBody(wasm, def, kind, kind.sticker?.parts ?? kind.parts, keep), kind.sticker ? { ...look.sticker, border: 0, rim: kind.sticker.rim, edges: undefined } : look.sticker, keep, def) : [];
    const { outlines, ...solid } = roundBody(wasm, def, kind, look, keep, body);
    const puffed = look.sticker ? outlines.flatMap(({ region, loops }) => puffedSticker(wasm, loops, region.c, region.r, look.sticker!, keep)) : [];
    return { ...solid, stickers: [...flat, ...puffed] };
  });
}

function exactBody(wasm: ManifoldToplevel, def: RoundDef, kind: RoundKind, parts: readonly Constraint[], keep: Keep): Manifold {
  let solid: Manifold | null = null;
  for (const c of [...parts].sort((a, b) => Number(b.outer ?? false) - Number(a.outer ?? false) || Number(b.inside) - Number(a.inside))) {
    const m = solidOf(wasm, c.region, 0, keep, def.axes);
    solid = !solid ? m : keep(c.inside ? solid.intersect(m) : solid.subtract(m));
  }
  return lumpsOf(wasm, kind, solid!, keep);
}

/** The lumps of a solid that count, for pieces told by a direction. */
function lumpsOf(wasm: ManifoldToplevel, kind: RoundKind, solid: Manifold, keep: Keep): Manifold {
  if (kind.within === undefined) return solid;
  const cos = Math.cos(kind.within);
  const lumps = solid.decompose().map(keep).filter((l) => {
    const { min, max } = l.boundingBox();
    const mid = normalize([0, 1, 2].map((i) => min[i] + max[i]) as unknown as Vec3);
    return l.volume() > 1e-4 && FACE_NORMALS.some((n) => dot(n, mid) > cos);
  });
  return keep(wasm.Manifold.compose(lumps));
}

/** Outlines are drawn with points at most this far apart, all of them exactly on the two surfaces that meet there. */
const OUTLINE_STEP = 0.05;

/** The outlines of the part of a body that lies on one surface, as closed loops, the inside on the left seen from outside. */
function outlinesOn(mesh: Mesh, surfaces: readonly Surface[], prims: ReadonlyMap<number, readonly number[]>, own: number): Vec3[][] {
  const P = mesh.numProp;
  const at = (v: number): Vec3 => [mesh.vertProperties[v * P], mesh.vertProperties[v * P + 1], mesh.vertProperties[v * P + 2]];
  const one = Uint32Array.from({ length: mesh.vertProperties.length / P }, (_, i) => i);
  mesh.mergeFromVert?.forEach((v, i) => (one[v] = mesh.mergeToVert[i]));
  const origins = triangleOrigins(mesh);
  const corners = (t: number) => [0, 1, 2].map((j) => one[mesh.triVerts[3 * t + j]]);
  const sides = new Map<string, number>();
  const on = Array.from(origins, (o, t) => {
    const vs = corners(t);
    vs.forEach((v, j) => sides.set(`${v},${vs[(j + 1) % 3]}`, t));
    return triangleSurface(surfaces, prims.get(o)!, ...(vs.map(at) as [Vec3, Vec3, Vec3]));
  });
  const next = new Map<number, { to: number; beyond: number }[]>();
  on.forEach((s, t) => {
    if (s !== own) return;
    const vs = corners(t);
    vs.forEach((v, j) => {
      const w = vs[(j + 1) % 3];
      const beyond = on[sides.get(`${w},${v}`) ?? t];
      if (beyond !== own) next.set(v, [...(next.get(v) ?? []), { to: w, beyond }]);
    });
  });
  const loops: Vec3[][] = [];
  for (const [start] of next) {
    const loop: Vec3[] = [];
    let v = start;
    for (let side = next.get(v)?.pop(); side; side = next.get(v)?.pop()) {
      const [a, b] = [at(v), at(side.to)];
      const n = Math.max(1, Math.ceil(length(sub(b, a)) / OUTLINE_STEP));
      loop.push(a);
      for (let i = 1; i < n; i++) loop.push(projectPair(surfaces[own], surfaces[side.beyond], add(a, scale(sub(b, a), i / n)), 0, 0));
      v = side.to;
      if (v === start) break;
    }
    if (loop.length > 2) loops.push(loop);
  }
  return loops;
}

/**
 * A sticker on a puffed-up face. The outline is laid out flat round its middle, keeping distances from there, drawn in
 * by the same border all round and laid back onto the ball.
 */
function puffedSticker(wasm: ManifoldToplevel, loops: readonly Vec3[][], c: Vec3, r: number, look: NonNullable<RoundLook['sticker']>, keep: Keep): StickerSolid[] {
  if (!loops.length) return [];
  const m = normalize(loops[0].reduce((s, p) => add(s, normalize(sub(p, c))), [0, 0, 0] as Vec3));
  const [u, w] = basis(m);
  const flat = (p: Vec3): [number, number] => {
    const d = normalize(sub(p, c));
    const [x, y] = [dot(d, u), dot(d, w)];
    const l = Math.hypot(x, y);
    const k = l < 1e-9 ? r : (r * Math.atan2(l, dot(d, m))) / l;
    return [x * k, y * k];
  };
  const ray = ([x, y]: readonly number[]): Vec3 => {
    const a = Math.hypot(x, y) / r;
    const k = a < 1e-9 ? 1 / r : Math.sin(a) / (a * r);
    return add(scale(m, Math.cos(a)), add(scale(u, x * k), scale(w, y * k)));
  };
  const face = keep(new wasm.CrossSection(loops.map((l) => l.map(flat)), 'NonZero'));
  let sheet: CrossSection | null = null;
  for (const corner of [look.corner, look.corner / 2, look.corner / 5]) {
    const inner = keep(face.offset(-look.border - corner, 'Miter', 4));
    if (inner.isEmpty()) continue;
    sheet = keep(inner.offset(corner, 'Round', 2, 40)).simplify(2e-4);
    keep(sheet);
    break;
  }
  if (!sheet) return [];
  const slope = Math.min(look.lift * 0.4, 0.02);
  const cap = keep(sheet.offset(-slope, 'Miter', 3));
  const positions: number[] = [];
  const normals: number[] = [];
  const up = (p: readonly number[], h: number): Vec3 => add(c, scale(ray(p), r + h));
  // The flat top in small triangles, so that it follows the ball.
  const top = keep(keep(cap.extrude(0.1)).refineToLength(0.14)).getMesh();
  for (let t = 0; t < top.triVerts.length; t += 3) {
    const vs = [0, 1, 2].map((j) => top.triVerts[t + j] * top.numProp);
    if (vs.some((v) => top.vertProperties[v + 2] < 0.0999)) continue;
    for (const v of vs) {
      const p = [top.vertProperties[v], top.vertProperties[v + 1]];
      positions.push(...up(p, look.lift));
      normals.push(...ray(p));
    }
  }
  slopeDown(sheet.toPolygons(), slope, (p, h) => up(p, h ? look.lift : -0.003), (p, [x, y]) => {
    const [o, a] = [ray(p), ray([p[0] + x * 1e-3, p[1] + y * 1e-3])];
    return normalize(add(normalize(sub(a, o)), scale(o, 0.55)));
  }, positions, normals);
  return [{ n: m, positions: Float32Array.from(positions), normals: Float32Array.from(normals) }];
}

/** The short slope from the edge of a sticker's top down to the plastic. */
function slopeDown(rings: readonly (readonly [number, number])[][], slope: number, up: (p: readonly number[], h: 0 | 1) => Vec3, normal: (p: readonly number[], out: readonly [number, number]) => Vec3, positions: number[], normals: number[]): void {
  for (const ring of rings) {
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length];
      const e = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (e < 1e-9) return;
      const out: [number, number] = [(q[1] - p[1]) / e, (p[0] - q[0]) / e];
      const inn = (x: readonly number[]): [number, number] => [x[0] - out[0] * slope, x[1] - out[1] * slope];
      const n = normal(p, out);
      const [a, b, c, d] = [up(p, 0), up(q, 0), up(inn(q), 1), up(inn(p), 1)];
      positions.push(...a, ...b, ...c, ...a, ...c, ...d);
      for (let j = 0; j < 6; j++) normals.push(...n);
    });
  }
}

/** What a piece shows on a puffed-up face. */
interface PuffedFace {
  readonly region: Extract<Region, { type: 'ball' }>;
  readonly loops: readonly Vec3[][];
}

/** The body with rounded edges. */
function roundBody(wasm: ManifoldToplevel, def: RoundDef, kind: RoundKind, look: RoundLook, keep: Keep, body?: (solid: Manifold) => void): Omit<RoundSolid, 'stickers'> & { readonly outlines: readonly PuffedFace[] } {
  const skins: Skin[] = [];
  const prims = new Map<number, readonly number[]>();
  let solid: Manifold | null = null;
  // Start from the outside, which bounds the piece.
  const order = [...kind.parts].sort((a, b) => Number(b.outer ?? false) - Number(a.outer ?? false) || Number(b.inside) - Number(a.inside));
  order.forEach((c, i) => {
    const inset = c.outer ? 0 : look.gap;
    const m = keep(solidOf(wasm, c.region, c.inside ? -inset : inset, keep, def.axes).asOriginal());
    const own = skinsOf(c, inset, i, def.axes);
    prims.set(m.originalID(), own.map((_, j) => skins.length + j));
    skins.push(...own);
    solid = !solid ? m : keep(c.inside ? solid.intersect(m) : solid.subtract(m));
  });
  const sharp = lumpsOf(wasm, kind, solid!, keep);
  const surfaces = skins.map((s) => s.surface);
  const outlines = !look.sticker ? [] : order.flatMap(({ region, outer }, group): PuffedFace[] => {
    if (!outer || region.type !== 'ball') return [];
    const loops = outlinesOn(sharp.getMesh(), surfaces, prims, surfaces.findIndex((x) => x.group === group));
    return loops.length ? [{ region, loops }] : [];
  });
  /** Which removers round an edge of the outside. */
  const onOutside = new Set<number>();
  const removers: Manifold[] = [];
  for (const c of findCreases(sharp.getMesh(), surfaces, prims)) {
    // Cuts that lie a hair apart leave hundreds of crumbs of an edge, too short to see and each as dear as a whole one.
    if (c.points.slice(1).reduce((sum, p, i) => sum + length(sub(p, c.points[i])), 0) < CRUMB) continue;
    const [A, B] = [surfaces[c.a], surfaces[c.b]];
    const radius = A.outer && B.outer ? look.rim : A.outer || B.outer ? look.outer : look.inner;
    // An even number of strips round the edge, so two colours meet exactly in its middle.
    const phi = Math.max(...c.points.map((p) => Math.acos(Math.max(-1, Math.min(1, dot(A.n(p), B.n(p)))))));
    const arcStep = (phi * 1.02) / (2 * Math.max(1, Math.ceil(phi / (Math.PI / 7))));
    const made = creaseRemovers(wasm, A, B, c.points, { outerRadius: radius, innerRadius: radius, step: 0.05, arcStep, maxReach: 2.2 * radius, maxTurn: 0.2 });
    for (const m of made) {
      let r = keep(m);
      for (const s of [skins[c.a], skins[c.b]]) if (s.within) r = keep(r.intersect(solidOf(wasm, s.within, 0, keep, def.axes)));
      if (r.isEmpty()) continue;
      r = keep(r.asOriginal());
      if (A.outer || B.outer) onOutside.add(r.originalID());
      removers.push(r);
    }
  }
  const round = removers.length ? keep(wasm.Manifold.difference([sharp, ...removers])) : sharp;
  const holes = (def.windows?.get(kind.name) ?? []).map((w) => {
    const [u, v] = basis(w.n);
    const flat = keep(keep(wasm.CrossSection.ofPolygons([w.outline.map((p) => [dot(p, u), dot(p, v)] as [number, number])], 'NonZero')).offset(-w.inset, 'Round', 2, 24));
    return keep(keep(flat.extrude(w.depth + 0.2)).transform([...u, 0, ...v, 0, ...w.n, 0, ...scale(w.n, w.d - w.depth), 1] as unknown as Mat4));
  });
  const whole = holes.length ? keep(wasm.Manifold.difference([round, ...holes])) : round;
  body?.(whole);

  // Triangles with exact normals.
  const mesh = whole.getMesh();
  const origins = triangleOrigins(mesh);
  const P = mesh.numProp;
  const at = (v: number): Vec3 => [mesh.vertProperties[v * P], mesh.vertProperties[v * P + 1], mesh.vertProperties[v * P + 2]];
  const positions: number[] = [];
  const normals: number[] = [];
  const outside: number[] = [];
  for (let t = 0; t < origins.length; t++) {
    const vs = [0, 1, 2].map((j) => mesh.triVerts[3 * t + j]);
    const ps = vs.map(at) as [Vec3, Vec3, Vec3];
    const face = cross(sub(ps[1], ps[0]), sub(ps[2], ps[0]));
    if (length(face) < 1e-13) continue;
    const flat = normalize(face);
    const own = prims.get(origins[t]);
    let ns: Vec3[];
    let out = onOutside.has(origins[t]);
    if (own) {
      const s = surfaces[triangleSurface(surfaces, own, ...ps)];
      out = s.outer;
      // Where an outline has a corner the direction depends on the side one comes from.
      const mid = scale(add(add(ps[0], ps[1]), ps[2]), 1 / 3);
      ns = ps.map((p) => s.n(s.kind === 'spin' ? add(p, scale(sub(mid, p), 0.02)) : p));
    } else {
      ns = vs.map((v) => (P >= 6 ? [mesh.vertProperties[v * P + 3], mesh.vertProperties[v * P + 4], mesh.vertProperties[v * P + 5]] : flat) as Vec3).map((n) => (length(n) > 0.5 ? normalize(n) : flat));
      // The remover's own normals point out of it, into the piece.
      ns = ns.map((n) => (dot(n, flat) < 0 ? scale(n, -1) : n));
    }
    ns = ns.map((n) => (dot(n, flat) > 0.3 ? n : flat));
    ps.forEach((p, j) => {
      positions.push(...p);
      normals.push(...ns[j]);
    });
    outside.push(out ? 1 : 0);
  }
  const coarse = sharp.getMesh();
  const pick: number[] = [];
  for (const v of coarse.triVerts) pick.push(coarse.vertProperties[v * coarse.numProp], coarse.vertProperties[v * coarse.numProp + 1], coarse.vertProperties[v * coarse.numProp + 2]);

  return {
    positions: Float32Array.from(positions),
    normals: Float32Array.from(normals),
    outside: Uint8Array.from(outside),
    pick: Float32Array.from(pick),
    volume: sharp.volume(),
    outlines,
  };
}

/** Flat stickers on the flat outer faces: the face of the piece with an even border, corners rounded. */
function stickersOf(wasm: ManifoldToplevel, kind: RoundKind, exact: Manifold, base: NonNullable<RoundLook['sticker']>, keep: Keep, def: RoundDef): RoundSolid['stickers'] {
  const faces = kind.parts.flatMap((c) => (c.outer && c.region.type === 'half' ? [c.region] : []));
  return faces.flatMap((f) => {
    const raised = def.raised?.(f.n);
    const look = raised ? { ...base, lift: raised.lift, border: raised.border, rim: raised.border, ring: undefined, edges: undefined } : def.cornerFrame && kind.tiles.length === 3 ? { ...base, ring: def.cornerFrame } : base;
    const [u, w] = basis(f.n);
    // Lay the face flat: rows u, w, n.
    const flat = keep(exact.transform([u[0], w[0], f.n[0], 0, u[1], w[1], f.n[1], 0, u[2], w[2], f.n[2], 0, 0, 0, 0, 1] as unknown as Mat4));
    const section = keep(flat.slice(f.d - 1e-4));
    if (section.area() < 1e-3) return [];
    let sheet = keep(section.offset(-look.border, 'Miter', 4));
    // The puzzle's own edges: `rim` from the lines where the other faces cross this one.
    for (const g of faces) {
      if (g === f) continue;
      const [a, b, c] = [dot(g.n, u), dot(g.n, w), dot(g.n, f.n)];
      const l = Math.hypot(a, b);
      if (l < 1e-6) continue;
      const d = (g.d - c * f.d) / l - (look.edges ? look.border + edgeLoss(look.edges, turnOf(c, -1), true) : look.rim);
      const [nx, ny] = [a / l, b / l];
      const corner = (s: number, back: number): [number, number] => [nx * (d - back) - ny * s, ny * (d - back) + nx * s];
      sheet = keep(sheet.intersect([[corner(BIG, 0), corner(BIG, BIG), corner(-BIG, BIG), corner(-BIG, 0)]]));
    }
    sheet = keep(keep(sheet.offset(-look.corner, 'Round', 2, 48)).offset(look.corner, 'Round', 2, 48));
    if (look.ring) sheet = keep(sheet.subtract(keep(sheet.offset(-look.ring, 'Miter', 4))));
    const rings = sheet.simplify(1e-4).toPolygons();
    if (!rings.length) return [];
    const slope = Math.min(look.lift * 0.4, 0.02);
    const cap = keep(sheet.offset(-slope, 'Miter', 3)).toPolygons();
    const up = (p: readonly number[], h: number): Vec3 => add(add(scale(u, p[0]), scale(w, p[1])), scale(f.n, f.d + h));
    const positions: number[] = [];
    const normals: number[] = [];
    const top = cap.flat();
    for (const tri of wasm.triangulate(cap, 1e-9)) for (const i of tri) {
      positions.push(...up(top[i], look.lift));
      normals.push(...f.n);
    }
    slopeDown(rings, slope, (p, h) => up(p, h * look.lift), (_, out) => normalize(add(add(scale(u, out[0]), scale(w, out[1])), scale(f.n, 0.55))), positions, normals);
    return [{ n: f.n, positions: Float32Array.from(positions), normals: Float32Array.from(normals) }];
  });
}

/** Carries a list of points or directions by `m`, and scales it. */
export function carried(xs: Float32Array, m: Mat3, k: number): Float32Array {
  const out = new Float32Array(xs.length);
  for (let i = 0; i < xs.length; i += 3) out.set(scale(mat3Vec(m, [xs[i], xs[i + 1], xs[i + 2]]), k), i);
  return out;
}
