/** Flat-faced pieces with rounded edges, and their stickers: exact, and quick enough for the largest puzzles. */

import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import { type Plane, type Solid, areaOf, clipPolygon, cornersOf } from '../convex';
import { LEAST, type Piece, type Tag, partsOf, solidOf, wallsOf } from '../model';
import type { Spec } from '../spec';
import type { ManifoldToplevel } from 'manifold-3d';
import { addStickers, fittedFaces } from '../../render/fitted';
import { crispCorner, edgeLoss, lossAt, turnOf } from '../../render/crisp';
import { colourThrough } from '../../render/through';
import { gap, normalAt } from '../surface';

export interface BuiltPiece {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  /** The colour of a vertex, or -1 for the plastic. */
  readonly paint: Int8Array;
  /** Where the stickers start in the indices. */
  readonly stickersFrom: number;
  /** Faces without a sticker, or with one in several parts. */
  readonly faults: number;
}

/** Half the gap between two pieces. */
export const GAP = 0.003;
export const LIFT = 0.004;
export const SUNK = -0.006;

export class Mesh {
  readonly positions: number[] = [];
  readonly normals: number[] = [];
  readonly paint: number[] = [];
  readonly indices: number[] = [];

  vertex(p: Vec3, n: Vec3, paint: number): number {
    this.positions.push(...p);
    this.normals.push(...n);
    return this.paint.push(paint) - 1;
  }

  /** A convex polygon, counter-clockwise from outside. */
  polygon(pts: readonly Vec3[], n: Vec3, paint: number): number[] {
    const at = pts.map((p) => this.vertex(p, n, paint));
    for (let i = 2; i < at.length; i++) this.indices.push(at[0], at[i - 1], at[i]);
    return at;
  }

  done(stickersFrom: number, faults: number): BuiltPiece {
    return { positions: new Float32Array(this.positions), normals: new Float32Array(this.normals), indices: new Uint32Array(this.indices), paint: new Int8Array(this.paint), stickersFrom, faults };
  }
}

/** Directions from a to b, in steps of at most `step`; the same points whichever end comes first. */
function arc(a: Vec3, b: Vec3, step: number): Vec3[] {
  const angle = Math.atan2(length(cross(a, b)), dot(a, b));
  const n = Math.max(1, Math.ceil(angle / step - 1e-9));
  if (angle < 1e-9) return [a, b];
  return Array.from({ length: n + 1 }, (_, i) => (i === 0 ? a : i === n ? b : normalize(add(scale(a, Math.sin(((n - i) * angle) / n)), scale(b, Math.sin((i * angle) / n))))));
}

const STEP = Math.PI / 8;

/** A piece's flat faces moved in by the radius of its edges; that is smaller for a piece too thin for it. */
function coreOf(spec: Spec, piece: Piece): { core: Solid<Tag>; r: number } {
  let r = spec.look.round;
  let core: Solid<Tag> = [];
  for (; r > 1e-4; r /= 2) {
    core = solidOf(spec, piece.block, GAP + r, r);
    if (core.length > 3) break;
  }
  return { core, r };
}

/** The body of a piece: its flat faces moved in by the radius, and a ball rolled round what is left. */
function roundedBody(mesh: Mesh, spec: Spec, piece: Piece, painted: boolean, { core, r }: { core: Solid<Tag>; r: number }): void {
  if (core.length < 4) return;
  const { body } = piece.block;
  const colorOf = (facet: Solid<Tag>[number]): number => ('face' in facet.tag && painted ? spec.bodies[body].faces[facet.tag.face].color : -1);
  const corners = cornersOf(core);
  const at = (p: Vec3) => corners.findIndex((q) => length(sub(p, q)) < 1e-6);
  const edges = new Map<string, number>();
  const rings = core.map((f, i) => {
    const ring = f.pts.map(at).filter((c, k, all) => c !== all[(k + 1) % all.length]);
    ring.forEach((c, k) => edges.set(`${c},${ring[(k + 1) % ring.length]}`, i));
    return ring;
  });
  const colors = core.map(colorOf);
  core.forEach((f, i) => {
    const out = (p: Vec3) => add(p, scale(f.n, r));
    const parts = painted ? partsOf(spec, body, f) : [];
    if (parts.length > 1) for (const { face, pts } of parts) mesh.polygon(pts.map(out), f.n, spec.bodies[body].faces[face].color);
    else mesh.polygon(rings[i].map((c) => out(corners[c])), f.n, colors[i]);
  });
  // Where colours meet, the line between them runs through the triangles of a rounded edge or corner: colourThrough divides those.
  const isPart = core.map((f) => 'face' in f.tag && !!spec.bodies[body].faces[f.tag.face].only);
  const isSeam = (own: readonly number[]) => painted && !own.some((i) => isPart[i]) && new Set(own.map((i) => colors[i]).filter((x) => x >= 0)).size > 1;
  rings.forEach((ring, i) => {
    ring.forEach((a, k) => {
      const b = ring[(k + 1) % ring.length];
      const j = edges.get(`${b},${a}`);
      if (j === undefined || j < i) return;
      const dirs = arc(core[i].n, core[j].n, STEP);
      for (let s = 0; s + 1 < dirs.length; s++) {
        // An edge to a wall has the colour of the face; between two faces the line runs down its middle.
        const mid = 2 * s + 1 - dirs.length + 1;
        const paint = isSeam([i, j]) ? -1 : colors[i] < 0 ? colors[j] : colors[j] < 0 ? colors[i] : mid < 0 ? colors[i] : colors[j];
        const q = ([[a, s], [a, s + 1], [b, s + 1], [b, s]] as const).map(([c, d]) => mesh.vertex(add(corners[c], scale(dirs[d], r)), dirs[d], paint));
        mesh.indices.push(q[0], q[1], q[2], q[0], q[2], q[3]);
      }
    });
  });
  corners.forEach((c, v) => {
    const own = core.flatMap((_, i) => (rings[i].includes(v) ? [i] : []));
    if (own.length < 3) return;
    const mean = normalize(own.reduce((s, i): Vec3 => add(s, core[i].n), [0, 0, 0]));
    const u = normalize(cross(mean, Math.abs(mean[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    const w = cross(mean, u);
    const turn = (i: number) => Math.atan2(dot(core[i].n, w), dot(core[i].n, u));
    own.sort((a, b) => turn(a) - turn(b));
    own.forEach((i, k) => {
      const j = own[(k + 1) % own.length];
      const paint = isSeam(own) ? -1 : Math.max(colors[i], colors[j]) < 0 ? Math.max(...own.map((o) => colors[o])) : colors[i] < 0 ? colors[j] : colors[i];
      const dirs = i < j ? arc(core[i].n, core[j].n, STEP) : arc(core[j].n, core[i].n, STEP).reverse();
      const top = mesh.vertex(add(c, scale(mean, r)), mean, paint);
      const rim = dirs.map((d) => mesh.vertex(add(c, scale(d, r)), d, paint));
      for (let s = 0; s + 1 < rim.length; s++) mesh.indices.push(top, rim[s], rim[s + 1]);
    });
  });
}

/** A convex polygon with every side moved in, and then its corners rounded. */
export function sticker(pts: readonly Vec3[], n: Vec3, border: number, corner: number, more: (a: Vec3, b: Vec3) => number = () => 0): Vec3[] {
  let inner = [...pts];
  pts.forEach((a, i) => {
    const side = sub(pts[(i + 1) % pts.length], a);
    if (length(side) < 1e-6 || inner.length < 3) return;
    const out = normalize(cross(side, n));
    inner = clipPolygon(inner, { n: out, d: dot(out, a) - border - corner - more(a, pts[(i + 1) % pts.length]) });
  });
  if (inner.length < 3) return [];
  return inner.flatMap((p, i) => {
    const before = inner[(i + inner.length - 1) % inner.length];
    const after = inner[(i + 1) % inner.length];
    return arc(normalize(cross(sub(p, before), n)), normalize(cross(sub(after, p), n)), Math.PI / 12).map((d) => add(p, scale(d, corner)));
  });
}

/** A sticker whose corners are cut or rounded each by itself: `radius` tells how much at a corner of the piece, `steps` 1 cuts it straight. */
function shaped(pts: readonly Vec3[], n: Vec3, border: (middle: Vec3) => number, radius: (corner: Vec3) => number, steps: number): Vec3[] {
  let inner = [...pts];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    const out = normalize(cross(sub(b, a), n));
    if (inner.length > 2) inner = clipPolygon(inner, { n: out, d: dot(out, a) - border(scale(add(a, b), 0.5)) });
  });
  if (inner.length < 3) return [];
  return inner.flatMap((p, i) => {
    const back = sub(inner[(i + inner.length - 1) % inner.length], p);
    const on = sub(inner[(i + 1) % inner.length], p);
    const [u, w] = [normalize(back), normalize(on)];
    const near = pts.reduce((a, b) => (length(sub(b, p)) < length(sub(a, p)) ? b : a));
    const half = Math.acos(Math.max(-1, Math.min(1, dot(u, w)))) / 2;
    const t = Math.min(radius(near) / Math.tan(half), length(back) * 0.499, length(on) * 0.499);
    const [a, b] = [add(p, scale(u, t)), add(p, scale(w, t))];
    if (steps === 1) return [a, b];
    const r = t * Math.tan(half);
    const c = add(p, scale(normalize(add(u, w)), r / Math.sin(half)));
    return arc(normalize(sub(a, c)), normalize(sub(b, c)), Math.PI / 2 / steps).map((d) => add(c, scale(d, r)));
  });
}

/** A cut stone: an eight-sided girdle, slanted facets, and a flat top. */
function gem(mesh: Mesh, girdle: readonly Vec3[], n: Vec3, paint: number, lift: number, top: number, high: number): void {
  const c = scale(girdle.reduce((s, p) => add(s, p), [0, 0, 0] as Vec3), 1 / girdle.length);
  lay(mesh, girdle, n, paint, lift);
  const low = girdle.map((p) => add(p, scale(n, lift)));
  // The top is turned by half a step, so that three-cornered facets lie between.
  const up = girdle.map((p, i) => add(add(c, scale(sub(scale(add(p, girdle[(i + 1) % girdle.length]), 0.5), c), top)), scale(n, lift + high)));
  mesh.polygon(up, n, paint);
  low.forEach((p, i) => {
    const j = (i + 1) % low.length;
    const k = (i + low.length - 1) % low.length;
    for (const t of [[p, low[j], up[i]], [p, up[i], up[k]]]) mesh.polygon(t, normalize(cross(sub(t[1], t[0]), sub(t[2], t[0]))), paint);
  });
}

/**
 * The same with a radius for every corner: `inner` where two of the piece's cuts meet, `corner` elsewhere. A round corner
 * takes at most half of the shorter side beside it. `more` widens the border along a side.
 */
export function stickerAtCrossings(pts: readonly Vec3[], n: Vec3, border: number, corner: number, inner: number, walls: readonly Plane[], more: (a: Vec3, b: Vec3) => number = () => 0): Vec3[] {
  const onCut = (p: Vec3, q: Vec3) => walls.some((w) => Math.abs(dot(w.n, p) - w.d) < 1e-6 && Math.abs(dot(w.n, q) - w.d) < 1e-6);
  const sides: { out: Vec3; cut: boolean }[] = [];
  let left = [...pts];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    if (length(sub(b, a)) < 1e-6 || left.length < 3) return;
    const out = normalize(cross(sub(b, a), n));
    sides.push({ out, cut: onCut(a, b) });
    left = clipPolygon(left, { n: out, d: dot(out, a) - border - more(a, b) });
  });
  if (left.length < 3) return [];
  const own = left.map((p, i) => {
    const out = normalize(cross(sub(left[(i + 1) % left.length], p), n));
    return { out, long: length(sub(left[(i + 1) % left.length], p)), cut: sides.some((s) => s.cut && dot(s.out, out) > 1 - 1e-9) };
  });
  return left.flatMap((p, i) => {
    const [a, b] = [own[(i + own.length - 1) % own.length], own[i]];
    const k = Math.sqrt(Math.max(0, (1 - dot(a.out, b.out)) / (1 + dot(a.out, b.out))));
    const r = Math.min(a.cut && b.cut ? inner : corner, (0.49 * Math.min(a.long, b.long)) / Math.max(k, 1e-6));
    const c = sub(p, scale(add(a.out, b.out), r / (1 + dot(a.out, b.out))));
    return arc(a.out, b.out, Math.PI / 24).map((d) => add(c, scale(d, r)));
  });
}

/** The same with a radius of its own for each corner of the polygon. */
function unevenSticker(pts: readonly Vec3[], n: Vec3, border: number, radius: (corner: Vec3) => number, more: (a: Vec3, b: Vec3) => number): Vec3[] {
  let inner = [...pts];
  pts.forEach((a, i) => {
    const side = sub(pts[(i + 1) % pts.length], a);
    if (length(side) < 1e-6 || inner.length < 3) return;
    const out = normalize(cross(side, n));
    inner = clipPolygon(inner, { n: out, d: dot(out, a) - border - more(a, pts[(i + 1) % pts.length]) });
  });
  if (inner.length < 3) return [];
  return inner.flatMap((p, i) => {
    const [a, b] = [sub(p, inner[(i + inner.length - 1) % inner.length]), sub(inner[(i + 1) % inner.length], p)];
    const [from, to] = [normalize(cross(a, n)), normalize(cross(b, n))];
    // How far along the sides the round corner starts; never past their middles.
    const half = Math.tan(Math.atan2(length(cross(from, to)), dot(from, to)) / 2);
    if (half < 1e-6) return [p];
    const near = pts.reduce((x, y) => (length(sub(y, p)) < length(sub(x, p)) ? y : x));
    const r = Math.min(radius(near), (0.49 * Math.min(length(a), length(b))) / half);
    const mid = sub(p, scale(add(from, to), r / (1 + dot(from, to))));
    return arc(from, to, Math.PI / 24).map((d) => add(mid, scale(d, r)));
  });
}

/** Lays a sticker with a flat top on a face. */
export function lay(mesh: Mesh, outline: readonly Vec3[], n: Vec3, paint: number, lift: number): void {
  const high = lift > 2 * LIFT;
  // The rim of a thin sticker is shaded like its top, so that its edge does not glint; a tile has real sides.
  mesh.polygon(outline.map((p) => add(p, scale(n, lift))), n, paint);
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length];
    if (length(sub(a, b)) < 1e-7) return;
    const m = high ? normalize(cross(sub(b, a), n)) : n;
    const [p, q, r, s] = [add(a, scale(n, SUNK)), add(b, scale(n, SUNK)), add(b, scale(n, lift)), add(a, scale(n, lift))];
    mesh.polygon([p, q, r, s], m, paint);
  });
}

export function buildFlat(spec: Spec, piece: Piece, wasm?: ManifoldToplevel): BuiltPiece {
  const mesh = new Mesh();
  const { body } = piece.block;
  const skin = spec.bodies[body].skin ?? spec.look.skin;
  const flats = coreOf(spec, piece);
  roundedBody(mesh, spec, piece, skin === 'paint', flats);
  if (skin === 'paint') {
    const { faces } = spec.bodies[body];
    const own = (piece.faces.length ? piece.faces : faces.map((_, i) => i)).map((i) => ({ color: faces[i].color, depth: (p: Vec3) => gap(faces[i].s, p) }));
    const { positions, normals, indices, paint } = colourThrough(mesh, own);
    return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array(indices), paint: new Int8Array(paint), stickersFrom: indices.length, faults: 0 };
  }
  const from = mesh.indices.length;
  if (spec.look.silver) {
    if (!wasm) throw new Error('Fitted stickers need the mesh kernel');
    const laid = addStickers(wasm, mesh, { positions: mesh.positions, normals: mesh.normals, indices: mesh.indices.slice() }, fittedFaces(spec.bodies[body].faces.map(({ s, color }) => ({ s, paint: color })), gap, normalAt), spec.look);
    return mesh.done(from, piece.faces.length - [...laid.values()].reduce((a, b) => a + b, 0));
  }
  const { border, inner: wanted, lift = LIFT, gem: stone, bowl, rim = border } = spec.look;
  const corner = crispCorner(border, spec.look.corner);
  const inner = wanted && crispCorner(border, wanted);
  const inside = (p: Vec3, face: number) => spec.bodies[body].faces.every((f, i) => i === face || gap(f.s, p) < -0.01);
  const walls = wallsOf(spec, piece.block);
  /** What an edge of the piece loses to its rounding, more or less than one at a right angle. */
  const moreAt = (facet: Solid<Tag>[number], own = border) => (a: Vec3, b: Vec3): number => {
    const other = piece.solid.find((f) => f !== facet && Math.abs(dot(f.n, a) - dot(f.n, f.pts[0])) < 1e-6 && Math.abs(dot(f.n, b) - dot(f.n, f.pts[0])) < 1e-6);
    if (!other) return 0;
    const flat = flats.core.find((f) => dot(f.n, facet.n) > 1 - 1e-9);
    if (flat && !flats.core.some((f) => dot(f.n, other.n) > 1 - 1e-9)) {
      // The face beside this edge is so narrow that the rounding takes all of it: the piece ends at the next one.
      const out = normalize(cross(sub(b, a), facet.n));
      const end = Math.max(...flat.pts.map((p) => dot(out, p)));
      const atEnd = flat.pts.filter((p) => dot(out, p) > end - 1e-6);
      const turns = flats.core.filter((f) => f !== flat && atEnd.every((p) => Math.abs(dot(f.n, p) - dot(f.n, f.pts[0])) < 1e-6)).map((f) => turnOf(dot(f.n, facet.n), -1));
      return lossAt(dot(out, a) - end, flats.r, Math.max(0, ...turns), { border, own, round: spec.look.round });
    }
    return edgeLoss({ ...spec.look, own, reach: Infinity }, turnOf(dot(other.n, facet.n), -1));
  };
  const crossed = typeof spec.look.crossing === 'number' ? crispCorner(border, spec.look.crossing) : undefined;
  // Where two cuts cross, away from the rim of the face.
  const crossing = (p: Vec3) => walls.filter((w) => Math.abs(dot(w.n, p) - w.d) < 1e-6).length > 1;
  const { faces: all } = spec.bodies[body];
  // One sticker in several colours: cut out whole, then divided.
  const split = (facet: Solid<Tag>[number]) => {
    if (!('face' in facet.tag) || !all[facet.tag.face].split) return false;
    const whole = unevenSticker(facet.pts, facet.n, border, (p) => (crossing(p) ? (crossed ?? corner) : corner), moreAt(facet));
    for (const { face } of partsOf(spec, body, facet)) {
      const part = all[face].only!.reduce<Vec3[]>((pts, o) => (pts.length && o.kind === 'plane' ? clipPolygon(pts, o) : pts), whole);
      if (part.length > 2 && areaOf(part) > 1e-6) lay(mesh, part, facet.n, all[face].color, lift);
      // The border may cover the whole tip of a colour.
      if (whole.length) seen.add(face);
    }
    return true;
  };
  const seen = new Set<number>();
  for (const facet of piece.solid) {
    if (split(facet)) continue;
    for (const { face, pts } of partsOf(spec, body, facet)) {
      if (!piece.faces.includes(face)) continue;
      const { color } = spec.bodies[body].faces[face];
      if (stone) {
        gem(mesh, shaped(pts, facet.n, () => border, () => stone.cut, 1), facet.n, color, lift, stone.top, stone.high);
        seen.add(face);
        continue;
      }
      if (bowl) {
        const wide = piece.faces.length === 1 ? bowl.center : piece.faces.length === 2 ? bowl.edge : corner;
        lay(mesh, shaped(pts, facet.n, (p) => (inside(p, face) ? border : rim), (p) => (inside(p, face) ? wide : corner), 9), facet.n, color, lift);
        seen.add(face);
        continue;
      }
      // The smallest triangles have sharper corners, and at last a narrower border.
      for (const [b, c] of [[1, 1], [1, 0.3], [0.7, 0.3], [0.45, 0.2], ...(spec.look.slivers ? [[0.15, 0.1]] : [])]) {
        const more = moreAt(facet, border * b);
        const outline = inner ? stickerAtCrossings(pts, facet.n, border * b, corner * c, inner * c, walls, more) : crossed ? unevenSticker(pts, facet.n, border * b, (p) => (crossing(p) ? crossed : corner) * c, more) : sticker(pts, facet.n, border * b, corner * c, more);
        if (outline.length < 3 || areaOf(outline) < (b < 0.3 ? LEAST / 2 : LEAST)) continue;
        lay(mesh, outline, facet.n, color, lift);
        seen.add(face);
        break;
      }
    }
  }
  return mesh.done(from, piece.faces.length - seen.size);
}
