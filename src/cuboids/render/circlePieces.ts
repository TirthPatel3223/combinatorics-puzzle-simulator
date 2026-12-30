/**
 * Bodies and stickers with a round side, for the cuboids with circles, and the framed stickers of the TomZ Super 4×4×6.
 *
 * A body is a cross-section pushed along an axis with every free edge rounded by a ball: shrink the section by the radius, then
 * let the ball run over it. The section is a rectangle cut by a circle, and shrinking that by d is the same as shrinking the
 * rectangle by d and moving the circle by d, so the outline is exact and no polygon has to be offset.
 */
import { ShapeUtils, Vector2 } from 'three';
import { type PrismPart, sideAxes } from '../circles';
import { stickerCorner } from '../config';
import { AXIS_INDEX, FACE_AXIS, FACE_NORMAL, type FaceId, type Vec3 } from '../geometry';
import type { BodyMeshData, PickMeshData, StickerMeshData } from './pieces';

type P2 = readonly [number, number];
type Rect = readonly [number, number, number, number];

/** A point of an outline with the direction the ball leaves it in. `w` = 0: the side is glued to another part and stays flat. */
interface Sample {
  readonly p: P2;
  readonly n: P2;
  readonly w: 0 | 1;
}

const EPS = 1e-9;

interface Segment {
  readonly points: readonly { readonly p: P2; readonly n: P2 }[];
  readonly w: 0 | 1;
}

/** The sides of a rectangle, kept inside or outside a circle about the origin, counter-clockwise in (u, v). */
function outline(rect: Rect, disc: 'in' | 'out' | undefined, radius: number, weights: readonly [0 | 1, 0 | 1, 0 | 1, 0 | 1], arcStep: number): Segment[] {
  const [u0, u1, v0, v1] = rect;
  if (u1 - u0 < EPS || v1 - v0 < EPS) return [];
  const sides: readonly { a: P2; b: P2; n: P2; w: 0 | 1 }[] = [
    { a: [u0, v0], b: [u1, v0], n: [0, -1], w: weights[2] },
    { a: [u1, v0], b: [u1, v1], n: [1, 0], w: weights[1] },
    { a: [u1, v1], b: [u0, v1], n: [0, 1], w: weights[3] },
    { a: [u0, v1], b: [u0, v0], n: [-1, 0], w: weights[0] },
  ];
  const keep = (p: P2) => (disc === undefined ? true : disc === 'in' ? Math.hypot(p[0], p[1]) <= radius : Math.hypot(p[0], p[1]) >= radius);
  const straight: { a: P2; b: P2; n: P2; w: 0 | 1 }[] = [];
  for (const s of sides) {
    const d: P2 = [s.b[0] - s.a[0], s.b[1] - s.a[1]];
    const at = (t: number): P2 => [s.a[0] + t * d[0], s.a[1] + t * d[1]];
    const cuts = [0, 1];
    if (disc) {
      const A = d[0] ** 2 + d[1] ** 2;
      const B = 2 * (s.a[0] * d[0] + s.a[1] * d[1]);
      const C = s.a[0] ** 2 + s.a[1] ** 2 - radius ** 2;
      const D = B * B - 4 * A * C;
      if (D > 0) for (const q of [-1, 1]) {
        const t = (-B + q * Math.sqrt(D)) / (2 * A);
        if (t > EPS && t < 1 - EPS) cuts.push(t);
      }
    }
    cuts.sort((x, y) => x - y);
    for (let i = 0; i + 1 < cuts.length; i++) {
      if (keep(at((cuts[i] + cuts[i + 1]) / 2))) straight.push({ a: at(cuts[i]), b: at(cuts[i + 1]), n: s.n, w: s.w });
    }
  }
  const out: Segment[] = [];
  straight.forEach((s, i) => {
    out.push({ points: [{ p: s.a, n: s.n }, { p: s.b, n: s.n }], w: s.w });
    const next = straight[(i + 1) % straight.length];
    if (Math.hypot(next.a[0] - s.b[0], next.a[1] - s.b[1]) < 1e-7) return;
    // The outline leaves the rectangle here and follows the circle to where it comes back.
    const turn = disc === 'in' ? 1 : -1;
    const from = Math.atan2(s.b[1], s.b[0]);
    let sweep = (Math.atan2(next.a[1], next.a[0]) - from) * turn;
    while (sweep < 0) sweep += 2 * Math.PI;
    const n = Math.max(2, Math.ceil(sweep / arcStep));
    out.push({
      w: 1,
      points: Array.from({ length: n + 1 }, (_, k) => {
        const a = from + (turn * sweep * k) / n;
        return { p: [radius * Math.cos(a), radius * Math.sin(a)] as P2, n: [turn * Math.cos(a), turn * Math.sin(a)] as P2 };
      }),
    });
  });
  return out;
}

/** The outline as one closed row of points, with the ball's directions fanned out at every corner that is free on both sides. */
function samples(segments: readonly Segment[], fan: number): Sample[] {
  const out: Sample[] = [];
  segments.forEach((s, i) => {
    for (const { p, n } of s.points) out.push({ p, n, w: s.w });
    const next = segments[(i + 1) % segments.length];
    if (!s.w || !next.w) return;
    const last = s.points[s.points.length - 1];
    const first = next.points[0];
    const a = Math.atan2(last.n[1], last.n[0]);
    let d = Math.atan2(first.n[1], first.n[0]) - a;
    while (d < -Math.PI) d += 2 * Math.PI;
    while (d > Math.PI) d -= 2 * Math.PI;
    if (d < 1e-6) return;
    const steps = Math.max(1, Math.round((fan * d) / (Math.PI / 2)));
    for (let k = 1; k < steps; k++) out.push({ p: last.p, n: [Math.cos(a + (d * k) / steps), Math.sin(a + (d * k) / steps)], w: 1 });
  });
  return out;
}

/** Turns (u, v, along) of a face into x, y, z, and tells whether that mirrors. */
function frame(face: FaceId) {
  const { axis, sign } = FACE_AXIS[face];
  const ai = AXIS_INDEX[axis];
  const [ui, vi] = sideAxes(face);
  const to3 = (u: number, v: number, h: number): Vec3 => {
    const out: [number, number, number] = [0, 0, 0];
    out[ui] = u;
    out[vi] = v;
    out[ai] = h * sign;
    return out;
  };
  // Y × Z = X and X × Y = Z, but X × Z = −Y.
  const mirrored = (ai === 1 ? -1 : 1) * sign < 0;
  return { to3, mirrored };
}

class Builder {
  readonly positions: number[] = [];
  readonly normals: number[] = [];
  readonly indices: number[] = [];

  constructor(private readonly centre: Vec3) {}

  vertex(p: Vec3, n: Vec3): number {
    this.positions.push(p[0] - this.centre[0], p[1] - this.centre[1], p[2] - this.centre[2]);
    const len = Math.hypot(n[0], n[1], n[2]) || 1;
    this.normals.push(n[0] / len, n[1] / len, n[2] / len);
    return this.positions.length / 3 - 1;
  }

  triangle(a: number, b: number, c: number, flip: boolean): void {
    if (flip) this.indices.push(a, c, b);
    else this.indices.push(a, b, c);
  }

  /** A flat end: the points of a closed row, counter-clockwise in (u, v). */
  flat(points: readonly P2[], h: number, face: FaceId, up: 1 | -1): void {
    const { to3, mirrored } = frame(face);
    const ring: P2[] = [];
    for (const p of points) {
      const q = ring[ring.length - 1];
      if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6) ring.push(p);
    }
    while (ring.length > 1 && Math.hypot(ring[0][0] - ring[ring.length - 1][0], ring[0][1] - ring[ring.length - 1][1]) < 1e-6) ring.pop();
    if (ring.length < 3) return;
    const ids = ring.map((p) => this.vertex(to3(p[0], p[1], h), to3(0, 0, up)));
    for (const [a, b, c] of ShapeUtils.triangulateShape(ring.map((p) => new Vector2(p[0], p[1])), [])) {
      this.triangle(ids[a], ids[b], ids[c], mirrored !== (up < 0));
    }
  }

  mesh(): BodyMeshData {
    return { positions: new Float32Array(this.positions), normals: new Float32Array(this.normals), indices: new Uint32Array(this.indices) };
  }
}

export interface PrismLook {
  /** World size of one doubled cubie unit. */
  readonly unit: number;
  /** Radius of the round cut, world size. */
  readonly rho: number;
  readonly gap: number;
  readonly cornerRadius: number;
  /** Steps of a quarter turn of the rounding. */
  readonly seg: number;
}

function addPrism(b: Builder, part: PrismPart, look: PrismLook): void {
  const { unit, rho, gap, cornerRadius: r, seg } = look;
  const { to3, mirrored } = frame(part.face);
  const free = part.freeSides ?? [true, true, true, true];
  const w = free.map((f) => (f ? 1 : 0)) as [0 | 1, 0 | 1, 0 | 1, 0 | 1];
  const inset = gap / 2 + r;
  const rect: Rect = [
    part.rect[0] * unit + w[0] * inset,
    part.rect[1] * unit - w[1] * inset,
    part.rect[2] * unit + w[2] * inset,
    part.rect[3] * unit - w[3] * inset,
  ];
  const row = samples(outline(rect, part.disc, part.disc === 'in' ? rho - inset : rho + inset, w, 0.09), seg);
  if (row.length < 3) return;

  const lo = part.from * unit + (part.freeFrom ? gap / 2 : 0);
  const hi = part.to * unit - (part.freeTo ? gap / 2 : 0);
  /** How far the ball stands out, at what height, and how much its direction points along the axis. */
  const levels: { out: number; h: number; along: number }[] = [];
  const steps = r > 0 ? seg : 0;
  if (part.freeFrom && steps) for (let k = 0; k <= steps; k++) {
    const a = ((k - steps) / steps) * (Math.PI / 2);
    levels.push({ out: r * Math.cos(a), h: lo + r + r * Math.sin(a), along: Math.sin(a) });
  } else levels.push({ out: r, h: lo, along: 0 });
  if (part.freeTo && steps) for (let k = 0; k <= steps; k++) {
    const a = (k / steps) * (Math.PI / 2);
    levels.push({ out: r * Math.cos(a), h: hi - r + r * Math.sin(a), along: Math.sin(a) });
  } else levels.push({ out: r, h: hi, along: 0 });

  const at = (s: Sample, out: number): P2 => [s.p[0] + s.w * out * s.n[0], s.p[1] + s.w * out * s.n[1]];
  const rows = levels.map(({ out, h, along }) =>
    row.map((s) => {
      const [u, v] = at(s, out);
      const k = s.w ? Math.sqrt(Math.max(0, 1 - along * along)) : 1;
      return b.vertex(to3(u, v, h), to3(s.n[0] * k, s.n[1] * k, s.w ? along : 0));
    }),
  );
  for (let i = 0; i + 1 < rows.length; i++) {
    for (let j = 0; j < row.length; j++) {
      const k = (j + 1) % row.length;
      b.triangle(rows[i][j], rows[i][k], rows[i + 1][k], mirrored);
      b.triangle(rows[i][j], rows[i + 1][k], rows[i + 1][j], mirrored);
    }
  }
  b.flat(row.map((s) => at(s, levels[0].out)), levels[0].h, part.face, -1);
  b.flat(row.map((s) => at(s, levels[levels.length - 1].out)), levels[levels.length - 1].h, part.face, 1);
}

/** One mesh of all parts, about `centre` (world size). */
export function buildPrisms(parts: readonly PrismPart[], look: PrismLook, centre: Vec3): BodyMeshData {
  const b = new Builder(centre);
  for (const p of parts) addPrism(b, p, look);
  return b.mesh();
}

/** The same without gaps and rounding, for clicking. */
export function buildPickPrisms(parts: readonly PrismPart[], look: PrismLook, centre: Vec3): PickMeshData {
  const { positions, indices } = buildPrisms(parts, { ...look, gap: 0, cornerRadius: 0, seg: 1 }, centre);
  return { positions, indices };
}

/** A sticker on the part of a cell inside or outside the circle, the same distance from every side, straight or round. */
export function buildCircleSticker(
  face: FaceId,
  rect: Rect,
  disc: 'in' | 'out',
  /** Distance of the plastic from the middle of the puzzle. */
  height: number,
  look: { readonly unit: number; readonly rho: number; readonly margin: number; readonly radius: number; readonly lift: number; readonly seg: number },
  centre: Vec3,
): StickerMeshData {
  const { unit, rho, margin, radius, lift, seg } = look;
  const inset = margin + radius;
  const r: Rect = [rect[0] * unit + inset, rect[1] * unit - inset, rect[2] * unit + inset, rect[3] * unit - inset];
  const row = samples(outline(r, disc, disc === 'in' ? rho - inset : rho + inset, [1, 1, 1, 1], 0.06), seg);
  const edge = row.map((s): P2 => [s.p[0] + radius * s.n[0], s.p[1] + radius * s.n[1]]);
  const b = new Builder(centre);
  b.flat(edge, height + lift, face, 1);
  skirt(b, face, edge, row.map((s) => s.n), height, lift);
  return { face, ...b.mesh() };
}

function skirt(b: Builder, face: FaceId, edge: readonly P2[], normals: readonly P2[], height: number, lift: number): void {
  const { to3, mirrored } = frame(face);
  const out = lift * 0.35;
  const ids = edge.map((p, i) => {
    const n = to3(normals[i][0], normals[i][1], 0.55);
    return [
      b.vertex(to3(p[0] + out * normals[i][0], p[1] + out * normals[i][1], height - lift * 0.12), n),
      b.vertex(to3(p[0], p[1], height + lift), n),
    ];
  });
  for (let i = 0; i < ids.length; i++) {
    const k = (i + 1) % ids.length;
    b.triangle(ids[i][0], ids[k][0], ids[k][1], mirrored);
    b.triangle(ids[i][0], ids[k][1], ids[i][1], mirrored);
  }
}

/** The part of a convex polygon where a·u + b·v <= c. */
function clip(poly: readonly P2[], [a, b, c]: readonly [number, number, number]): P2[] {
  const out: P2[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const dp = a * p[0] + b * p[1] - c;
    const dq = a * q[0] + b * q[1] - c;
    if (dp <= 0) out.push(p);
    if (dp < 0 !== dq < 0 && Math.abs(dp - dq) > 1e-12) {
      const t = dp / (dp - dq);
      if (t > 0 && t < 1) out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
    }
  });
  return out;
}

export interface FramedPart {
  /** The side the strip lies on, or null for the middle. */
  readonly side: FaceId | null;
  readonly mesh: StickerMeshData;
}

interface SquareLook {
  readonly margin: number;
  readonly radius: number;
  readonly lift: number;
  readonly seg: number;
}

/** Outline of a sticker that fills a side of a piece, about its middle, and where its sides are. */
function square(face: FaceId, half: Vec3, { margin, radius: most, seg }: SquareLook) {
  const [ui, vi] = sideAxes(face);
  const su = half[ui] - margin;
  const sv = half[vi] - margin;
  const radius = stickerCorner(2 * su, 2 * sv, most);
  const row = samples(outline([-su + radius, su - radius, -sv + radius, sv - radius], undefined, 0, [1, 1, 1, 1], 1), seg);
  return {
    whole: row.map((s): P2 => [s.p[0] + radius * s.n[0], s.p[1] + radius * s.n[1]]),
    /** Outward direction of a side in (u, v), and how far the sticker reaches there. */
    dir: (s: FaceId): readonly [number, number, number] => {
      const n = FACE_NORMAL[s];
      return n[ui] ? [n[ui], 0, su] : [0, n[vi], sv];
    },
  };
}

/** A flat convex piece of a sticker. */
function patch(face: FaceId, poly: readonly P2[], height: number, lift: number): StickerMeshData {
  const b = new Builder([0, 0, 0]);
  b.flat(poly, height + lift, face, 1);
  const mid: P2 = [poly.reduce((s, p) => s + p[0], 0) / poly.length, poly.reduce((s, p) => s + p[1], 0) / poly.length];
  skirt(b, face, poly, poly.map((p) => {
    const d = Math.hypot(p[0] - mid[0], p[1] - mid[1]) || 1;
    return [(p[0] - mid[0]) / d, (p[1] - mid[1]) / d] as const;
  }), height, lift);
  return { face, ...b.mesh() };
}

/** A sticker that fills a side: one mesh, or two that meet on the diagonal from the corner between the two given sides. */
export function buildSideSticker(
  face: FaceId,
  half: Vec3,
  height: number,
  sides: readonly [FaceId] | readonly [FaceId, FaceId],
  look: SquareLook,
): StickerMeshData[] {
  const { whole, dir } = square(face, half, look);
  if (sides.length === 1) return [patch(face, whole, height, look.lift)];
  return sides.map((s, i) => {
    const [a, b, reach] = dir(s);
    const [c, d, other] = dir(sides[1 - i]!);
    // Nearer to this side than to the other one.
    return patch(face, clip(whole, [c - a, d - b, other - reach]), height, look.lift);
  });
}

/** A square sticker with strips of width `strip` along some sides, mitred where two meet. World sizes, about the piece's middle. */
export function buildFramedSticker(
  face: FaceId,
  half: Vec3,
  height: number,
  sides: readonly FaceId[],
  look: SquareLook & { readonly strip: number },
): FramedPart[] {
  const { lift, strip } = look;
  const { whole, dir } = square(face, half, look);
  const make = (side: FaceId | null, poly: readonly P2[]): FramedPart => ({ side, mesh: patch(face, poly, height, lift) });
  let middle: P2[] = whole;
  const parts: FramedPart[] = [];
  for (const s of sides) {
    const [a, b, reach] = dir(s);
    middle = clip(middle, [a, b, reach - strip]);
    let poly = clip(whole, [-a, -b, -(reach - strip)]);
    for (const t of sides) {
      if (t === s) continue;
      // Nearer to this side than to the other one.
      const [c, d, other] = dir(t);
      if (a * c + b * d === 0) poly = clip(poly, [c - a, d - b, other - reach]);
    }
    parts.push(make(s, poly));
  }
  return [make(null, middle), ...parts];
}
