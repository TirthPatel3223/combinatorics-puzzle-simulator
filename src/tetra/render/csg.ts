import type { Manifold, ManifoldToplevel, Mat4 } from 'manifold-3d';
import { type Mat3, type Vec3, add, cross, dot, length, mat3Vec, normalize, scale, sub } from '../../puzzle/vec';
import { type Surface, creaseRemovers, findCreases, triangleOrigins, triangleSurface } from '../../render/fillet';
import { scoped } from '../../render/manifold';
import { FACE_NORMALS } from '../directions';
import { type Constraint, type Region, type RoundDef, type RoundKind, columnsDistance, distanceTo, gearFrame, gearOutline, profileAt, radial } from '../round';

/**
 * Solids of the round-cut pieces (DuoMo, Carnation, Platypus): exact mesh booleans of planes, balls, cones,
 * cylinders and lathed surfaces, with every edge rounded by a rolling ball (src/render/fillet.ts).
 * Everything here is in units of the frame; `buildVisuals` scales it.
 */
type Keep = <M extends { delete(): void }>(m: M) => M;

const BIG = 9;
const SEGMENTS = 144;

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
function solidOf(wasm: ManifoldToplevel, q: Region, grow: number, keep: Keep, axes: readonly Vec3[]): Manifold {
  const { Manifold } = wasm;
  switch (q.type) {
    case 'half':
      return keep(keep(keep(Manifold.cube([2 * BIG, 2 * BIG, BIG], true)).translate([0, 0, -BIG / 2])).transform(frameTo(q.n, scale(q.n, q.d + grow))));
    case 'ball':
      return keep(keep(Manifold.sphere(q.r + grow, SEGMENTS * 2)).translate([...q.c]));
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
      const N = 40;
      for (let i = 0; i <= N; i++) {
        const r = (4 * i) / N;
        const { z, slope } = profileAt(q.profile, r);
        line.push([r, z - grow * Math.hypot(1, slope)]);
      }
      const top = Math.max(...line.map((p) => p[1])) + 1;
      return keep(keep(Manifold.revolve([[...line, [4, top], [0, top]]], SEGMENTS)).transform(frameTo(q.n)));
    }
    case 'columns': {
      const R = q.h + 0.1;
      const raw = keep(Manifold.levelSet((p) => -columnsDistance(p as unknown as Vec3, axes, q.r, 50, q.blend), { min: [-R, -R, -R], max: [R, R, R] }, 0.075, 0, 1e-4));
      return raw;
    }
  }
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
  readonly sticker: { readonly border: number; readonly rim: number; readonly corner: number; readonly lift: number } | null;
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

export function buildRoundSolid(wasm: ManifoldToplevel, def: RoundDef, kind: RoundKind, look: RoundLook): RoundSolid {
  return scoped((keep) => {
    const skins: Skin[] = [];
    const prims = new Map<number, readonly number[]>();
    const body = (shrink: number, track: boolean, parts = kind.parts): Manifold => {
      let solid: Manifold | null = null;
      // Start from the outside, which bounds the piece.
      const order = [...parts].sort((a, b) => Number(b.outer ?? false) - Number(a.outer ?? false) || Number(b.inside) - Number(a.inside));
      order.forEach((c, i) => {
        const inset = c.outer ? 0 : shrink;
        let m = solidOf(wasm, c.region, c.inside ? -inset : inset, keep, def.axes);
        if (track) {
          m = keep(m.asOriginal());
          const own = skinsOf(c, inset, i, def.axes);
          prims.set(m.originalID(), own.map((_, j) => skins.length + j));
          skins.push(...own);
        }
        solid = !solid ? m : keep(c.inside ? solid.intersect(m) : solid.subtract(m));
      });
      if (kind.within === undefined) return solid!;
      const cos = Math.cos(kind.within);
      const lumps = solid!.decompose().map(keep).filter((l) => {
        const { min, max } = l.boundingBox();
        const mid = normalize([0, 1, 2].map((i) => min[i] + max[i]) as unknown as Vec3);
        return l.volume() > 1e-4 && FACE_NORMALS.some((n) => dot(n, mid) > cos);
      });
      return keep(wasm.Manifold.compose(lumps));
    };
    const sharp = body(look.gap, true);
    const surfaces = skins.map((s) => s.surface);
    /** Which removers round an edge of the outside. */
    const onOutside = new Set<number>();
    const removers: Manifold[] = [];
    for (const c of findCreases(sharp.getMesh(), surfaces, prims)) {
      const [A, B] = [surfaces[c.a], surfaces[c.b]];
      const radius = A.outer && B.outer ? look.rim : A.outer || B.outer ? look.outer : look.inner;
      // An even number of strips round the edge, so two colours meet exactly in its middle.
      const phi = Math.max(...c.points.map((p) => Math.acos(Math.max(-1, Math.min(1, dot(A.n(p), B.n(p)))))));
      const arcStep = (phi * 1.02) / (2 * Math.max(1, Math.ceil(phi / (Math.PI / 7))));
      const made = creaseRemovers(wasm, A, B, c.points, { outerRadius: radius, innerRadius: radius, step: 0.05, arcStep, maxReach: 2.2 * radius, maxTurn: 0.12 });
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

    // Triangles with exact normals.
    const mesh = round.getMesh();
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
        ns = ps.map((p) => s.n(p));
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
      stickers: look.sticker && kind.tiles.length ? stickersOf(wasm, kind, body(0, false, kind.sticker?.parts), kind.sticker ? { ...look.sticker, border: 0, rim: kind.sticker.rim } : look.sticker, keep) : [],
      volume: sharp.volume(),
    };
  });
}

/** Flat stickers on the flat outer faces: the face of the piece with an even border, corners rounded. */
function stickersOf(wasm: ManifoldToplevel, kind: RoundKind, exact: Manifold, look: NonNullable<RoundLook['sticker']>, keep: Keep): RoundSolid['stickers'] {
  const faces = kind.parts.flatMap((c) => (c.outer && c.region.type === 'half' ? [c.region] : []));
  return faces.flatMap((f) => {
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
      const d = (g.d - c * f.d) / l - look.rim;
      const [nx, ny] = [a / l, b / l];
      const corner = (s: number, back: number): [number, number] => [nx * (d - back) - ny * s, ny * (d - back) + nx * s];
      sheet = keep(sheet.intersect([[corner(BIG, 0), corner(BIG, BIG), corner(-BIG, BIG), corner(-BIG, 0)]]));
    }
    sheet = keep(keep(sheet.offset(-look.corner, 'Round', 2, 48)).offset(look.corner, 'Round', 2, 48));
    const rings = sheet.simplify(1e-4).toPolygons();
    if (!rings.length) return [];
    const cap = keep(sheet.offset(-look.lift * 0.4, 'Miter', 3)).toPolygons();
    const up = (p: readonly number[], h: number): Vec3 => add(add(scale(u, p[0]), scale(w, p[1])), scale(f.n, f.d + h));
    const positions: number[] = [];
    const normals: number[] = [];
    const top = cap.flat();
    for (const tri of wasm.triangulate(cap, 1e-9)) for (const i of tri) {
      positions.push(...up(top[i], look.lift));
      normals.push(...f.n);
    }
    // A short slope from the flat top down to the plastic.
    for (const ring of rings) {
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length];
        const e = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (e < 1e-9) return;
        const out: [number, number] = [(q[1] - p[1]) / e, (p[0] - q[0]) / e];
        const inn = (x: readonly number[]): [number, number] => [x[0] - out[0] * look.lift * 0.4, x[1] - out[1] * look.lift * 0.4];
        const n = normalize(add(add(scale(u, out[0]), scale(w, out[1])), scale(f.n, 0.55)));
        const [a, b, c, d] = [up(p, 0), up(q, 0), up(inn(q), look.lift), up(inn(p), look.lift)];
        positions.push(...a, ...b, ...c, ...a, ...c, ...d);
        for (let j = 0; j < 6; j++) normals.push(...n);
      });
    }
    return [{ n: f.n, positions: Float32Array.from(positions), normals: Float32Array.from(normals) }];
  });
}

/** Carries a list of points or directions by `m`, and scales it. */
export function carried(xs: Float32Array, m: Mat3, k: number): Float32Array {
  const out = new Float32Array(xs.length);
  for (let i = 0; i < xs.length; i += 3) out.set(scale(mat3Vec(m, [xs[i], xs[i + 1], xs[i + 2]]), k), i);
  return out;
}
