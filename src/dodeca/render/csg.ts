import type { CrossSection, Manifold, ManifoldToplevel, Mat4 } from 'manifold-3d';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import { crispCorner } from '../../render/crisp';
import { type Surface, creaseRemovers, findCreases, triangleOrigins, triangleSurface } from '../../render/fillet';
import { scoped } from '../../render/manifold';
import { type Solid, faceDistance } from '../cells';
import type { DodecaModel, Kind } from '../model';
import { type Region, distanceTo } from '../region';

/**
 * Solids of the pieces: exact mesh booleans of the outside and the caps, every edge rounded by a rolling ball
 * (src/render/fillet.ts), and the stickers. All in units of the frame.
 */
type Keep = <M extends { delete(): void }>(m: M) => M;
const BIG = 6;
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

/** The line whose turn round the axis bounds a region, moved outwards by `grow`: radius and height from the axis on. */
function lineOf(q: Exclude<Region, { type: 'half' }>, grow: number): [number, number][] {
  switch (q.type) {
    case 'ball': {
      // The lower half of the ball, with a tube on top of it: no puzzle reaches up there.
      const r = q.r + grow;
      const reach = Math.min(1.7, r);
      const end = Math.asin(reach / r);
      const n = Math.max(8, Math.ceil(end / Math.min(0.045, 0.045 / Math.sqrt(r))));
      const line = Array.from({ length: n + 1 }, (_, i): [number, number] => [r * Math.sin((end * i) / n), q.c - r * Math.cos((end * i) / n)]);
      line[0][0] = 0;
      return line;
    }
    case 'cone': {
      const tip = q.t - grow / Math.sin(q.angle);
      return [[0, tip], [BIG * Math.tan(q.angle), tip + BIG]];
    }
    case 'lathe':
      return q.profile.map(([r, z], i): [number, number] => {
        const [a, b] = [q.profile[Math.max(0, i - 1)], q.profile[Math.min(q.profile.length - 1, i + 1)]];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return [i ? r + (grow * (b[1] - a[1])) / l : 0, z - (grow * (b[0] - a[0])) / l];
      });
  }
}

function solidOf(wasm: ManifoldToplevel, q: Region, grow: number, keep: Keep): Manifold {
  const { Manifold } = wasm;
  if (q.type === 'half') return keep(keep(keep(Manifold.cube([2 * BIG, 2 * BIG, BIG], true)).translate([0, 0, BIG / 2])).transform(frameTo(q.n, scale(q.n, q.d - grow))));
  const line = lineOf(q, grow);
  const top = Math.max(BIG, line[line.length - 1][1] + 0.5);
  return keep(keep(Manifold.revolve([[...line, [line[line.length - 1][0], top], [0, top]]], q.type === 'lathe' ? 2.5 * SEGMENTS : SEGMENTS)).transform(frameTo(q.n)));
}

/** Direction in which the distance to a region grows. */
function gradient(q: Region, p: Vec3): Vec3 {
  if (q.type === 'half') return scale(q.n, -1);
  if (q.type === 'ball') return normalize(sub(p, scale(q.n, q.c)));
  const h = dot(p, q.n);
  const out = sub(p, scale(q.n, h));
  const l = length(out);
  if (l < 1e-9) return scale(q.n, -1);
  if (q.type === 'cone') return sub(scale(out, Math.cos(q.angle) / l), scale(q.n, Math.sin(q.angle)));
  const e = 1e-4;
  const at = (r: number) => distanceTo(q, add(scale(q.n, h), scale(out, r / l)));
  const slope = -(at(l + e) - at(l - e)) / (2 * e);
  return normalize(sub(scale(out, -slope / l), scale(q.n, Math.sqrt(Math.max(1e-6, 1 - slope * slope)))));
}

/** A pit: a spot on the outside and the way out. */
export interface Pit {
  readonly at: Vec3;
  readonly n: Vec3;
}

export interface SolidLook {
  /** Half the gap between two pieces. */
  readonly gap: number;
  /** Rounding where a cut meets the outside, where two outside faces meet, and between two cuts. */
  readonly outer: number;
  readonly rim: number;
  readonly inner: number;
  /** Holes where the maker left pieces out: the pieces round them are cut back by round shafts. */
  readonly pits?: { readonly at: readonly Pit[]; readonly r: number; readonly deep: number };
  /** Stickers, or none. */
  readonly sticker: { readonly border: number; readonly rim: number; readonly corner: number; readonly lift: number;
    /** Rounding of the puzzle's own edges beside it. */
    readonly edge?: number;
    /** Most of a tile's inner radius that its border may take. */
    readonly small: number } | null;
}
export interface PieceSolid {
  /** Triangles, three corners each, with their normals. */
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** One flag per triangle: 1 = outside of the puzzle. */
  readonly outside: Uint8Array;
  readonly pick: Float32Array;
  readonly stickers: ReadonlyArray<{ readonly zone: number; readonly positions: Float32Array; readonly normals: Float32Array; readonly area: number }>;
  readonly volume: number;
}

/** The hole of a sunken middle piece. */
const holeOf = (model: DodecaModel, kind: Kind, { sunk }: Solid) => {
  if (!sunk || !kind.inside.length) return null;
  const n = kind.inside.map((i) => model.caps[i].n).reduce((a, b) => add(a, b));
  return sunk.windows.find((w) => dot(w.n, n) > 0.9999 * length(n)) ?? null;
};

export function buildSolid(wasm: ManifoldToplevel, model: DodecaModel, kind: Kind, solid: Solid, look: SolidLook): PieceSolid {
  return scoped((keep) => {
    // A round middle that never shows is only there to stop the light.
    if (!kind.faces.length && kind.at.length === 1 && kind.cuts.some((c) => model.caps[c].region.type !== 'half')) {
      const r = Math.min(...kind.cuts.map((c) => Math.abs(distanceTo(model.caps[c].region, [0, 0, 0])))) - look.gap;
      return ballOf(wasm, Math.max(0.05, r), keep);
    }
    const surfaces: Surface[] = [];
    const prims = new Map<number, readonly number[]>();
    const track = (m: Manifold, s: Surface): Manifold => {
      const own = keep(m.asOriginal());
      prims.set(own.originalID(), [surfaces.length]);
      surfaces.push(s);
      return own;
    };
    const inside = new Set(kind.inside);
    const hole = holeOf(model, kind, solid);
    const sunk = hole && solid.sunk;
    const shown = kind.faces.length > 0;
    const caps = [...new Set([...kind.cuts])].sort((a, b) => Number(inside.has(b)) - Number(inside.has(a)));
    let group = 0;
    const outsideOf = (tracked: boolean): Manifold => {
      if (solid.ball) {
        const m = keep(wasm.Manifold.sphere(solid.ball, 224));
        return tracked ? track(m, { kind: 'ball', g: (p) => length(p) - solid.ball!, n: normalize, outer: true, group: group++ }) : m;
      }
      if (sunk) {
        const m = keep(wasm.Manifold.sphere(sunk.top, 288));
        return tracked ? track(m, { kind: 'ball', g: (p) => length(p) - sunk.top, n: normalize, outer: true, group: group++ }) : m;
      }
      let body: Manifold | null = null;
      const faces = kind.faces.length === solid.faces.length || !shown ? solid.faces.map((_, i) => i) : kind.faces;
      for (const f of faces) {
        const { n, d, r } = solid.faces[f];
        const c = r ? scale(n, d - r) : n;
        let m = r ? keep(keep(wasm.Manifold.sphere(r, 288)).translate(c as [number, number, number])) : solidOf(wasm, { type: 'half', n: scale(n, -1), d: -d }, 0, keep);
        if (tracked) m = track(m, { kind: r ? 'ball' : 'face', g: (p) => faceDistance(solid.faces[f], p), n: r ? (p) => normalize(sub(p, c)) : () => n, outer: true, group: group++ });
        body = body ? keep(body.intersect(m)) : m;
      }
      return body!;
    };
    // Cuts that only meet the piece far away are not listed, so a box keeps it from running on behind.
    const [lo, hi] = [0, 1, 2].reduce<[number[], number[]]>(([a, b], i) => {
      const xs = kind.points.map((p) => p[i]);
      return [[...a, Math.min(...xs) - 0.08], [...b, Math.max(...xs) + 0.08]];
    }, [[], []]);
    const box = keep(keep(wasm.Manifold.cube([hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]])).translate(lo as [number, number, number]));
    const cell = (shrink: number, tracked: boolean): Manifold => {
      let body = kind.wedge === undefined ? keep(outsideOf(tracked).intersect(box)) : outsideOf(tracked);
      if (kind.wedge !== undefined) solid.faces.forEach((f, i) => {
        const own = solid.faces[kind.wedge!];
        if (i === kind.wedge || dot(f.n, own.n) < 0.2) return;
        const n = normalize(sub(scale(own.n, 1 / own.d), scale(f.n, 1 / f.d)));
        let m = solidOf(wasm, { type: 'half', n, d: 0 }, 0, keep);
        if (tracked) m = track(m, { kind: 'seam', g: (p) => -dot(n, p), n: () => scale(n, -1), outer: false, group: -1 });
        body = keep(body.intersect(m));
      });
      for (const c of caps) {
        const q = model.caps[c].region;
        const s = inside.has(c) ? 1 : -1;
        let m = solidOf(wasm, q, -s * shrink, keep);
        if (tracked) m = track(m, { kind: q.type, g: (p) => s * distanceTo(q, p) + shrink, n: (p) => scale(gradient(q, p), s), outer: false, group: group++ });
        body = keep(s > 0 ? body.intersect(m) : body.subtract(m));
      }
      for (const p of look.pits?.at ?? []) {
        const { r, deep } = look.pits!;
        if (![0, 1, 2].every((i) => p.at[i] > lo[i] - r && p.at[i] < hi[i] + r)) continue;
        const across = (q: Vec3) => sub(sub(q, p.at), scale(p.n, dot(sub(q, p.at), p.n)));
        let m = keep(keep(wasm.Manifold.cylinder(deep + 0.1, r, r, 40)).transform(frameTo(p.n, sub(p.at, scale(p.n, deep)))));
        if (tracked) m = track(m, { kind: 'pit', g: (q) => r - length(across(q)), n: (q) => normalize(scale(across(q), -1)), outer: false, group: group++ });
        body = keep(body.subtract(m));
      }
      if (solid.hollow) {
        const { r } = solid.hollow;
        const windows = hole ? [hole] : solid.hollow.windows;
        let m = keep(wasm.Manifold.sphere(r, 160));
        if (tracked) m = track(m, { kind: 'hollow', g: (p) => r - length(p), n: (p) => scale(normalize(p), -1), outer: false, group: group++ });
        body = keep(body.subtract(m));
        for (const w of windows) {
          if (!kind.points.some((p) => dot(p, w.n) > 0 && w.walls.every((q) => dot(q.n, p) < q.d + 0.06))) continue;
          let through: Manifold | null = null;
          for (const { n, d } of w.walls) {
            let side = solidOf(wasm, { type: 'half', n: scale(n, -1), d: -d }, 0, keep);
            if (tracked) side = track(side, { kind: 'wall', g: (p) => d - dot(n, p), n: () => scale(n, -1), outer: false, group: group++ });
            through = through ? keep(through.intersect(side)) : side;
          }
          body = keep(body.subtract(keep(through!.intersect(solidOf(wasm, { type: 'half', n: w.n, d: 0 }, 0, keep)))));
        }
      }
      return body;
    };
    const sharp = cell(look.gap, true);
    const onOutside = new Set<number>();
    const removers: Manifold[] = [];
    if (shown) for (const c of findCreases(sharp.getMesh(), surfaces, prims)) {
      const [A, B] = [surfaces[c.a], surfaces[c.b]];
      const width = A.outer && B.outer ? look.rim : A.outer || B.outer ? look.outer : look.inner;
      if (width <= 0 || [A.kind, B.kind].some((k) => k === 'seam' || k === 'hollow') || (A.kind !== 'face' && B.kind !== 'face' && [A.kind, B.kind].includes('pit')) || (A.kind === 'wall' && B.kind === 'wall')) continue;
      const phi = Math.max(...c.points.map((p) => Math.acos(Math.max(-1, Math.min(1, dot(A.n(p), B.n(p)))))));
      // The rounding reaches equally far on both sides of every cut, however slanting it is: else it would run under the stickers
      // on the sharp side.
      const radius = A.outer === B.outer ? width : Math.min(1.5 * width, width / Math.tan(phi / 2));
      const arcStep = (phi * 1.02) / (2 * Math.max(1, Math.ceil(phi / (Math.PI / 7))));
      for (const m of creaseRemovers(wasm, A, B, c.points, { outerRadius: radius, innerRadius: radius, step: 0.05, arcStep, maxReach: 2.2 * Math.max(width, radius), maxTurn: 0.12 })) {
        const r = keep(keep(m).asOriginal());
        if (A.outer || B.outer) onOutside.add(r.originalID());
        removers.push(r);
      }
    }
    const round = removers.length ? keep(wasm.Manifold.difference([sharp, ...removers])) : sharp;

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
        // A remover's own normals point out of it, into the piece.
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
    if (shown) for (const v of coarse.triVerts) pick.push(coarse.vertProperties[v * coarse.numProp], coarse.vertProperties[v * coarse.numProp + 1], coarse.vertProperties[v * coarse.numProp + 2]);
    return {
      positions: Float32Array.from(positions), normals: Float32Array.from(normals), outside: Uint8Array.from(outside), pick: Float32Array.from(pick),
      stickers: look.sticker && shown ? stickersOf(wasm, model, kind, solid, cell(0, false), look.sticker, keep) : [],
      volume: sharp.volume(),
    };
  });
}

function ballOf(wasm: ManifoldToplevel, r: number, keep: Keep): PieceSolid {
  const ball = keep(wasm.Manifold.sphere(r, 64));
  const m = ball.getMesh();
  const positions = Float32Array.from([...m.triVerts].flatMap((v) => [0, 1, 2].map((i) => m.vertProperties[v * m.numProp + i])));
  return { positions, normals: positions.map((x) => x / r), outside: new Uint8Array(positions.length / 9), pick: new Float32Array(), stickers: [], volume: ball.volume() };
}

type StickerLook = NonNullable<SolidLook['sticker']>;
/** Lays a flat outline on the outside: `lay(x, y, h)` gives the spot `h` above it. */
interface Chart {
  readonly lay: (x: number, y: number, h: number) => Vec3;
  readonly normal: (x: number, y: number) => Vec3;
  readonly curved: boolean;
}

/** Outline with corners rounded, as triangles: a flat top and a short slope down to the plastic. */
function sheetTriangles(wasm: ManifoldToplevel, sheet: CrossSection, look: StickerLook, chart: Chart, keep: Keep): { positions: Float32Array; normals: Float32Array; area: number } | null {
  const soft = rounded(sheet, look.corner, keep);
  const rings = keep(soft.simplify(2e-4)).toPolygons();
  if (!rings.length || soft.area() < 1.3e-3) return null; // no maker sticks on anything smaller than 1.5 mm
  const inset = look.lift * 0.4;
  const cap = keep(keep(wasm.CrossSection.ofPolygons(rings)).offset(-inset, 'Miter', 3));
  const positions: number[] = [];
  const normals: number[] = [];
  if (chart.curved) {
    // Fine enough to follow the ball.
    const slab = keep(keep(wasm.Manifold.extrude(cap, 1)).refineToLength(0.07));
    const m = slab.getMesh();
    const v = (i: number) => [m.vertProperties[i * m.numProp], m.vertProperties[i * m.numProp + 1], m.vertProperties[i * m.numProp + 2]];
    for (let t = 0; t < m.triVerts.length; t += 3) {
      const tri = [0, 1, 2].map((j) => v(m.triVerts[t + j]));
      if (!tri.every((p) => p[2] > 1 - 1e-6)) continue;
      for (const p of tri) {
        positions.push(...chart.lay(p[0], p[1], look.lift));
        normals.push(...chart.normal(p[0], p[1]));
      }
    }
  } else {
    const top = cap.toPolygons();
    const flat = top.flat();
    for (const tri of wasm.triangulate(top, 1e-9)) for (const i of tri) {
      positions.push(...chart.lay(flat[i][0], flat[i][1], look.lift));
      normals.push(...chart.normal(flat[i][0], flat[i][1]));
    }
  }
  for (const ring of rings) ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length];
    const e = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (e < 1e-9) return;
    const out: [number, number] = [(q[1] - p[1]) / e, (p[0] - q[0]) / e];
    const inn = (x: readonly number[]): [number, number] => [x[0] - out[0] * inset, x[1] - out[1] * inset];
    const up = chart.normal(p[0], p[1]);
    const side = sub(chart.lay(p[0] + out[0] * 1e-3, p[1] + out[1] * 1e-3, 0), chart.lay(p[0], p[1], 0));
    const n = normalize(add(scale(normalize(side), 1), scale(up, 0.55)));
    const [a, b, c, d] = [chart.lay(p[0], p[1], 0), chart.lay(q[0], q[1], 0), chart.lay(...inn(q), look.lift), chart.lay(...inn(p), look.lift)];
    positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let j = 0; j < 6; j++) normals.push(...n);
  });
  return { positions: Float32Array.from(positions), normals: Float32Array.from(normals), area: soft.area() };
}

function stickersOf(wasm: ManifoldToplevel, model: DodecaModel, kind: Kind, solid: Solid, exact: Manifold, look: StickerLook, keep: Keep): PieceSolid['stickers'] {
  const hole = holeOf(model, kind, solid);
  if (hole) {
    const { walls } = hole;
    const { bar } = solid.sunk!;
    const shape = keep(exact.intersect(keep(wasm.Manifold.sphere(bar[1], 288))).subtract(keep(wasm.Manifold.sphere(bar[0], 288))));
    // The two balls make the long sides of a bar; its ends stay clear of the corners between the walls.
    return walls.flatMap((w) => flatStickers(wasm, { faces: [{ n: scale(w.n, -1), d: -w.d }, ...walls.filter((o) => o !== w)] }, 0, shape, { ...look, border: 0, rim: 0.042, edge: undefined, small: 1, corner: 0.012 }, keep).map((s) => ({ ...s, zone: kind.faces[0] })));
  }
  if (solid.dots) return dotStickers(wasm, model, kind, solid, look, keep);
  if (solid.ball) {
    // A colour area that is all of one cut leaves the pieces in it whole.
    const own = kind.inside.map((c) => model.spec.zones.findIndex((z) => z.cap && dot(z.n, model.caps[c].n) > 1 - 1e-9 && !model.caps[c].id.includes('~'))).find((z) => z >= 0);
    const bays = model.spec.bays?.(new Set(kind.inside.map((i) => model.caps[i].id))) ?? [];
    const hub = model.spec.look.hub && own === undefined && kind.inside.length === 1 ? model.caps[kind.inside[0]].n : null;
    return ballStickers(wasm, model, [0, 0, 0], solid.ball, own ?? null, [], exact, look, keep, bays, hub);
  }
  const inside = new Set(kind.inside.map((i) => model.caps[i].id));
  const lines = model.spec.lines?.(inside) ?? [];
  return kind.faces.filter((f) => !model.spec.blank?.(inside, f)).flatMap((zone) => {
    const { n, d, r } = solid.faces[zone];
    return r ? ballStickers(wasm, model, scale(n, d - r), r, zone, lines, exact, look, keep) : flatStickers(wasm, solid, zone, exact, look, keep);
  });
}

/** Round stickers on a ball: one on every colour of a piece. */
function dotStickers(wasm: ManifoldToplevel, model: DodecaModel, kind: Kind, { ball, dots }: Solid, look: StickerLook, keep: Keep): PieceSolid['stickers'] {
  const { zones } = model.spec;
  const own = kind.inside.map((i) => zones.findIndex((z) => dot(z.n, model.caps[i].n) > 0.999));
  const towards = normalize(own.map((z) => zones[z].n).reduce((a, b) => add(a, b)));
  return own.flatMap((zone) => {
    const { n } = zones[zone];
    const angle = own.length === 1 ? 0 : own.length === 2 ? dots!.edge : dots!.corner;
    const at = own.length === 1 ? n : add(scale(n, Math.cos(angle)), scale(normalize(sub(towards, scale(n, dot(towards, n)))), Math.sin(angle)));
    const [u, w] = basis(at);
    const lay = (x: number, y: number, h: number): Vec3 => scale(normalize(add(add(scale(u, x), scale(w, y)), scale(at, ball!))), ball! + h);
    const made = sheetTriangles(wasm, keep(wasm.CrossSection.circle(own.length === 1 ? dots!.middle : dots!.small, 64)), { ...look, corner: 0 }, { lay, normal: (x, y) => normalize(lay(x, y, 0)), curved: true }, keep);
    return made ? [{ zone, ...made }] : [];
  });
}

function flatStickers(wasm: ManifoldToplevel, { faces, hollow }: Solid, only: number, exact: Manifold, look: StickerLook, keep: Keep): PieceSolid['stickers'] {
  return [only].flatMap((zone) => {
    const f = faces[zone];
    const [u, w] = basis(f.n);
    // Lay the face flat: rows u, w, n.
    const flat = keep(exact.transform([u[0], w[0], f.n[0], 0, u[1], w[1], f.n[1], 0, u[2], w[2], f.n[2], 0, 0, 0, 0, 1] as unknown as Mat4));
    const outline = keep(flat.slice(f.d - 1e-4));
    const own = fitted(outline, look, keep);
    let sheet = keep(outline.offset(-own.border, 'Miter', 4));
    const rings = outline.toPolygons();
    if (hollow?.rim !== undefined && rings.length > 1) {
      // Round a window: the border along the cuts, and its own along the window.
      const size = (ring: (typeof rings)[number]) => Math.max(...ring.map((p) => p[0])) - Math.min(...ring.map((p) => p[0]));
      const whole = keep(wasm.CrossSection.ofPolygons([rings.reduce((a, b) => (size(a) > size(b) ? a : b))], 'NonZero'));
      sheet = keep(keep(whole.offset(-look.border, 'Miter', 4)).subtract(keep(keep(whole.subtract(outline)).offset(hollow.rim, 'Miter', 4))));
    }
    // The puzzle's own edges: the border is as wide there as along the cuts, and wider only if the rounding needs the room.
    faces.forEach((g, i) => {
      const c = dot(g.n, f.n);
      if (i === zone || c < -0.99) return;
      const [a, b] = [dot(g.n, u), dot(g.n, w)];
      const l = Math.hypot(a, b);
      const d = (g.d - c * f.d) / l - (own.edge === undefined ? own.rim : Math.max(own.border, own.edge * Math.tan(Math.acos(c) / 2) + 0.12 * own.border));
      if (d > 2) return;
      const [nx, ny] = [a / l, b / l];
      const corner = (s: number, back: number): [number, number] => [nx * (d - back) - ny * s, ny * (d - back) + nx * s];
      sheet = keep(sheet.intersect(keep(wasm.CrossSection.ofPolygons([[corner(BIG, 0), corner(BIG, BIG), corner(-BIG, BIG), corner(-BIG, 0)]]))));
    });
    // Separate areas of one piece on the same face would be separate stickers of one colour, which looks the same.
    const lay = (x: number, y: number, h: number): Vec3 => add(add(scale(u, x), scale(w, y)), scale(f.n, f.d + h));
    const made = sheetTriangles(wasm, sheet, own, { lay, normal: () => f.n, curved: false }, keep);
    return made ? [{ zone, ...made }] : [];
  });
}

/**
 * On a ball a tile has one outline, `border` in from its cuts, and its colours meet inside it: side by side, or `rim` in
 * from the line between them. Outlines are worked out on a map that keeps angles.
 */
function ballStickers(wasm: ManifoldToplevel, model: DodecaModel, centre: Vec3, R: number, only: number | null, lines: readonly Vec3[], exact: Manifold, look: StickerLook, keep: Keep, bays: readonly Vec3[] = [], hub: Vec3 | null = null): PieceSolid['stickers'] {
  const { zones } = model.spec;
  const mesh = keep(exact.translate(scale(centre, -1) as [number, number, number])).getMesh();
  const P = mesh.numProp;
  const spot = (v: number): Vec3 => [mesh.vertProperties[v * P], mesh.vertProperties[v * P + 1], mesh.vertProperties[v * P + 2]];
  const name = (p: Vec3) => p.map((x) => Math.round(x * 1e5) + 0).join();
  const edges = new Map<string, [Vec3, Vec3]>();
  let mid: Vec3 = [0, 0, 0];
  for (let t = 0; t < mesh.triVerts.length; t += 3) {
    const ps = [0, 1, 2].map((j) => spot(mesh.triVerts[t + j]));
    // Facets of the ball reach at most 0.0002 below it.
    if (ps.some((p) => length(p) < R - 5e-4) || length(scale(add(add(ps[0], ps[1]), ps[2]), 1 / 3)) < R - 2e-3) continue;
    ps.forEach((p, j) => {
      const q = ps[(j + 1) % 3];
      mid = add(mid, scale(add(p, q), length(sub(p, q))));
      const back = `${name(q)}|${name(p)}`;
      if (!edges.delete(back)) edges.set(`${name(p)}|${name(q)}`, [p, q]);
    });
  }
  if (edges.size < 3) return [];
  const c = normalize(mid);
  const [u, w] = basis(c);
  const flat = (p: Vec3): [number, number] => {
    const k = (2 * R) / (R + dot(p, c));
    return [dot(p, u) * k, dot(p, w) * k];
  };
  const next = new Map([...edges.values()].map(([p, q]) => [name(p), q]));
  const rings: [number, number][][] = [];
  while (next.size) {
    const [first] = next.keys();
    const ring: [number, number][] = [];
    let key = first;
    while (next.has(key)) {
      const q = next.get(key)!;
      next.delete(key);
      ring.push(flat(q));
      key = name(q);
    }
    if (ring.length > 2) rings.push(ring);
  }
  const lay = (x: number, y: number, h: number): Vec3 => {
    const s = (x * x + y * y) / (4 * R * R);
    const p = scale(add(add(scale(u, x), scale(w, y)), scale(c, R * (1 - s))), 1 / (1 + s));
    return scale(p, (R + h) / R);
  };
  const outline = keep(wasm.CrossSection.ofPolygons(rings, 'Positive'));
  look = fitted(outline, look, keep);
  const inset = keep(outline.offset(-look.border, 'Miter', 4));
  const whole = hub ? keep(inset.subtract(keep(keep(wasm.CrossSection.circle(model.spec.look.hub!, 48)).translate(flat(scale(hub, R)))))) : inset;
  if (only !== null) {
    let sheet = whole;
    for (const p of bays) {
      const [x, y] = flat(scale(p, R));
      const l = Math.hypot(x, y);
      const [ux, uy] = [x / l, y / l];
      const [from, deep, wide] = model.spec.look.bay!;
      // A parabola, open to the outside.
      const side = (s: number) => Array.from({ length: 25 }, (_, i): [number, number] => {
        const t = (s > 0 ? 24 - i : i) / 24;
        const [a, b] = [from + 1.6 * deep * t * t, s * wide * Math.sqrt(1.6) * t];
        return [a * ux - b * uy, a * uy + b * ux];
      });
      sheet = keep(sheet.subtract(keep(wasm.CrossSection.ofPolygons([[...side(-1), ...side(1).slice(0, -1)]], 'NonZero'))));
    }
    for (const p of lines) {
      const [x, y] = flat(scale(normalize(sub(p, centre)), R));
      const l = Math.hypot(x, y);
      const [nx, ny] = [(-y / l) * 0.007, (x / l) * 0.007];
      sheet = keep(sheet.subtract(keep(wasm.CrossSection.ofPolygons([[[nx, ny], [-nx, -ny], [x - nx, y - ny], [x + nx, y + ny]]], 'NonZero'))));
    }
    // Rounding is for the outline, not for the printed lines.
    sheet = lines.length ? keep(sheet.intersect(rounded(whole, look.corner, keep))) : sheet;
    const made = sheetTriangles(wasm, sheet, lines.length ? { ...look, corner: 0.004 } : look, { lay: (x, y, h) => add(lay(x, y, h), centre), normal: (x, y) => normalize(lay(x, y, 0)), curved: true }, keep);
    return made ? [{ zone: only, ...made }] : [];
  }
  const soft = look.rim > 0 ? whole : rounded(whole, look.corner, keep);
  return zones.flatMap((z, zone) => {
    if (z.cap || dot(z.n, c) < -0.3) return [];
    // The outline of the colour's area, met along great circles from its middle.
    const [a, b] = basis(z.n);
    const area = Array.from({ length: 1440 }, (_, i): [number, number] => {
      const d = add(scale(a, Math.cos((i * Math.PI) / 720)), scale(b, Math.sin((i * Math.PI) / 720)));
      let t = Math.PI;
      zones.forEach((o, j) => {
        const m = sub(z.n, o.n);
        if (j !== zone && !o.cap && dot(d, m) < -1e-9) t = Math.min(t, Math.atan2(dot(z.n, m), -dot(d, m)));
      });
      return flat(scale(add(scale(z.n, Math.cos(t)), scale(d, Math.sin(t))), R));
    });
    let own = keep(wasm.CrossSection.ofPolygons([area], 'NonZero'));
    if (look.rim > 0) own = keep(own.offset(-look.rim, 'Miter', 4));
    const sheet = keep(soft.intersect(own));
    const made = sheetTriangles(wasm, sheet, look.rim > 0 ? look : { ...look, corner: 0 }, { lay, normal: (x, y) => normalize(lay(x, y, 0)), curved: true }, keep);
    return made ? [{ zone, ...made }] : [];
  });
}
/** Small tiles have narrower borders and sharper corners, in step with the largest circle that fits in them. */
function fitted(sheet: CrossSection, look: StickerLook, keep: Keep): StickerLook {
  let [lo, hi] = [0, 4 * look.border];
  for (let i = 0; i < 7; i++) {
    const mid = (lo + hi) / 2;
    if (keep(sheet.offset(-mid, 'Miter', 4)).isEmpty()) hi = mid;
    else lo = mid;
  }
  const border = Math.min(look.border, look.small * lo);
  return { ...look, border, corner: crispCorner(border, look.corner), rim: Math.min(look.rim, look.small * lo) };
}
/** The outline with its corners rounded. */
const rounded = (sheet: CrossSection, corner: number, keep: Keep): CrossSection => (corner > 0 ? keep(keep(sheet.offset(-corner, 'Round', 2, 48)).offset(corner, 'Round', 2, 48)) : sheet);
