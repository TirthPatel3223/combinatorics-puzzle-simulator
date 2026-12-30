/** Sticker outlines: the part of a face that belongs to a piece, with the same border taken off on every side. */

import type { CrossSection, ManifoldToplevel } from 'manifold-3d';
import { type EdgeLook, crispCorner, edgeLoss, turnOf } from '../../render/crisp';
import { type Vec3, add, dot, length, scale, sub } from '../../puzzle/vec';
import { type Model, type Piece, wallsOf } from '../model';
import { type Chart, type Surf, chartOf, dip, gap, normalAt } from '../surface';

export type P2 = [number, number];
const FAR = 8;

export interface Outline {
  readonly chart: Chart;
  readonly loops: readonly P2[][];
}

/** The inside of a surface on a flat face as a polygon in the face's frame; 'all' or 'none' if it does not cross it; null if it has no simple trace. */
function trace(chart: Chart, s: Surf): P2[] | 'all' | 'none' | null {
  const f = chart.s as Extract<Surf, { kind: 'plane' }>;
  if (s.kind === 'plane') {
    const [ox, oy] = [chart.from(0, 0, 0), chart.from(1, 0, 0)];
    const [x, y] = [dot(s.n, sub(oy, ox)), dot(s.n, sub(chart.from(0, 1, 0), ox))];
    const l = Math.hypot(x, y);
    const off = s.d - dot(s.n, ox);
    if (l < 1e-9) return off > 0 ? 'all' : 'none';
    const [u, w, o] = [x / l, y / l, off / l];
    const at = (a: number, b: number): P2 => [u * a - w * b, w * a + u * b];
    // The line may lie far away: a cut can be all but parallel to a face.
    const from = Math.min(o, 0) - 2 * FAR;
    return [at(from, -FAR), at(o, -FAR), at(o, FAR), at(from, FAR)];
  }
  if (s.kind === 'cylinder' && Math.abs(dot(s.a, f.n)) > 1 - 1e-9) {
    const [x, y] = chart.to(s.q);
    return Array.from({ length: 360 }, (_, i): P2 => [x + s.r * Math.cos((i * Math.PI) / 180), y + s.r * Math.sin((i * Math.PI) / 180)]);
  }
  if (s.kind === 'scoop') {
    const [onU, onW] = [dot(s.u, f.n) > 0.5, dot(s.w, f.n) > 0.5];
    // The strips along other sides end short of this one.
    if (!onU && !onW) return 'all';
    // Under the arc, which leaves the edge at one corner of the side.
    const [over, end] = onU ? [s.w, 1] : [s.u, -1];
    const at = (along: number, up: number): P2 => {
      const [x, y] = chart.to(add(s.at, add(scale(f.n, 1), add(scale(s.a, along), scale(over, up)))));
      return [x, y];
    };
    const arc = Array.from({ length: 241 }, (_, i) => at((end * (i - 120)) / 116, 1 - dip(s.r, (-(onU ? 1 : -1) * end * (i - 120)) / 116)[0]));
    return [...arc, at(end * FAR, 1), at(end * FAR, -FAR), at(-end * FAR, -FAR)];
  }
  return null;
}

/** Smaller than this a sticker would not be there. */
const LEAST = 0.0012;

export function stickerOutline(wasm: ManifoldToplevel, model: Model, piece: Piece, face: number): Outline {
  const { border } = model.spec.look;
  const corner = crispCorner(border, model.spec.look.corner);
  // The smallest triangles have sharper corners, and at last a narrower border.
  for (const [b, c] of [[1, 1], [1, 0.3], [0.7, 0.3]]) {
    const o = outlineAt(wasm, model, piece, face, border * b, corner * c);
    if (o.loops.length) return o;
  }
  return { chart: chartOf(model.spec.bodies[piece.block.body].faces[face].s, piece.center), loops: [] };
}

/** A surface moved into a flat face by what its edge loses to the rounding. */
function moved(r: Surf, side: number, face: Surf, look: EdgeLook, isRidge: boolean): Surf {
  if (face.kind !== 'plane') return r;
  if (r.kind === 'plane') {
    const cos = dot(r.n, face.n);
    return { ...r, d: r.d + side * edgeLoss(look, turnOf(cos, side), isRidge) * Math.sqrt(Math.max(0, 1 - cos * cos)) };
  }
  return r.kind === 'cylinder' && Math.abs(dot(r.a, face.n)) > 1 - 1e-9 ? { ...r, r: r.r + side * edgeLoss(look, Math.PI / 2, isRidge) } : r;
}

function outlineAt(wasm: ManifoldToplevel, model: Model, piece: Piece, face: number, border: number, corner: number): Outline {
  const { spec } = model;
  const { look } = spec;
  const edge: EdgeLook = { ...look, own: border };
  const body = spec.bodies[piece.block.body].faces;
  const own = piece.spots.filter((s) => s.face === face);
  const mean = scale(own.reduce((a, s): Vec3 => [a[0] + s.p[0], a[1] + s.p[1], a[2] + s.p[2]], [0, 0, 0]), 1 / own.length);
  const { s } = body[face];
  const chart = chartOf(s, s.kind === 'ball' ? spec.middle : mean);
  if (s.kind === 'scoop') return { chart, loops: stripOutline(chart, s, body.map((f) => f.s), wallsOf(spec, piece.block), own.map((o) => o.p), border, corner) };
  /** Every surface round the sticker, with the side it is on. */
  const round: [Surf, number][] = [
    ...body.flatMap((f): [Surf, number][] => (f.s === s ? [] : [[f.s, -1]])),
    ...(body[face].only ?? []).map((o): [Surf, number] => [o, -1]),
    ...wallsOf(spec, piece.block).map((w): [Surf, number] => [{ kind: 'plane', ...w }, -1]),
  ];
  const edges = body.filter((f) => f.s !== s).length;
  const owned: CrossSection[] = [];
  const keep = (c: CrossSection) => {
    owned.push(c);
    return c;
  };
  try {
    let area: CrossSection | null = null;
    const traces = s.kind === 'plane' ? round.map(([r, side], i) => trace(chart, moved(r, side, s, edge, i < edges))) : [null];
    if (!traces.includes(null)) {
      area = keep(new wasm.CrossSection([[[-FAR, -FAR], [FAR, -FAR], [FAR, FAR], [-FAR, FAR]]], 'NonZero'));
      for (let i = 0; i < round.length; i++) {
        const t = traces[i]!;
        const isIn = round[i][1] < 0;
        if (typeof t === 'string') {
          if ((t === 'all') !== isIn) return { chart, loops: [] };
          continue;
        }
        const c = keep(new wasm.CrossSection([t], 'NonZero'));
        area = keep(isIn ? area.intersect(c) : area.subtract(c));
      }
      area = keep(area.offset(-(border + corner), 'Miter', 4, 48));
    } else {
      const at = own.map((o) => chart.to(o.p));
      // The few points known of a long face may all lie at one end of it: its corners tell how far it goes.
      const rims = s.kind === 'plane' || s.kind === 'bend' ? piece.solid.flatMap((f) => ('face' in f.tag && body[f.tag.face].s === s ? f.pts.map((p) => chart.to(p)) : [])) : [];
      const span = (k: 0 | 1): P2 => [Math.min(...at.map((q) => q[k] - 0.4), ...rims.map((q) => q[k] - 0.02)), Math.max(...at.map((q) => q[k] + 0.4), ...rims.map((q) => q[k] + 0.02))];
      const loops = contour(span(0), span(1), 0.01, (x, y) => {
        const p = chart.from(x, y, 0);
        const n = normalAt(s, p);
        let least = Infinity;
        round.forEach(([r, side], i) => {
          const cos = dot(normalAt(r, p), n);
          const away = (gap(r, p) * side) / Math.sqrt(Math.max(1e-4, 1 - cos ** 2)) - edgeLoss(edge, turnOf(cos, side), i < edges);
          least = Math.min(least, away);
        });
        return least - border - corner;
      });
      if (!loops.length) return { chart, loops: [] };
      area = keep(new wasm.CrossSection(loops, 'NonZero'));
    }
    const done = keep(keep(area.offset(corner, 'Round', 2, 48)).simplify(body.some((f) => f.s.kind === 'scoop') ? 3e-5 : 1.5e-4));
    return { chart, loops: done.toPolygons().map((q) => q.map((p): P2 => [p[0], p[1]])).filter((q) => q.length > 2 && size(q) > LEAST) };
  } finally {
    owned.forEach((c) => c.delete());
  }
}

/** How steeply a strip may fall away under its sticker: beside a deep arc the maker leaves the fold bare. */
const STEEP = 1;

/**
 * The sticker at the end of a hollow strip. A strip meets the side it is almost level with at next to no angle, so its rim
 * is taken from the arcs themselves, and every distance is measured in space, from the line round the part: first the
 * border and then the round corners.
 */
function stripOutline(chart: Chart, s: Extract<Surf, { kind: 'scoop' }>, faces: readonly Surf[], walls: readonly { readonly n: Vec3; readonly d: number }[], own: readonly Vec3[], border: number, corner: number): P2[][] {
  const mean = own.reduce((a, p) => a + dot(s.a, sub(p, s.at)), 0);
  // Seen square to the side it is almost level with: how deep below the other side, how deep the arc is there, and the strip itself.
  const [over, end] = mean > 0 ? [s.w, 1] : [s.u, -1];
  const place = (p: Vec3) => {
    const q = sub(p, s.at);
    const along = end * dot(s.a, q);
    return { below: 1 - dot(over, q), arc: dip(s.r, -along)[0], level: dip(s.r, along)[0] };
  };
  // Only what comes near this end can bound it.
  const others = faces.filter((f) => f !== s && !(f.kind === 'plane' && (dot(f.n, s.u) > 0.5 || dot(f.n, s.w) > 0.5)) && own.some((p) => gap(f, p) > -0.35));
  const lines = (p: Vec3): number => {
    const { below, arc } = place(p);
    return Math.min(below, arc - below, ...walls.map((w) => w.d - dot(w.n, p)), ...others.map((f) => -gap(f, p)));
  };
  /** The border along the arc, wider where the strip falls away too steeply: by level / arc * (1 - dent) / (1 - dent * t)^2 at a fraction t of the way to the arc. */
  const beside = (p: Vec3): number => {
    const { below, arc, level } = place(p);
    return softest(arc - below - border, (arc * (1 - Math.sqrt((level * (1 - s.dent)) / (arc * STEEP)))) / s.dent - below);
  };
  const at = own.map((p) => chart.to(p));
  const span = (k: 0 | 1): P2 => [Math.min(...at.map((q) => q[k])) - 0.3, Math.max(...at.map((q) => q[k])) + 0.3];
  const trace = (f: (p: Vec3, x: number, y: number) => number) => contour(span(0), span(1), 0.004, (x, y) => f(chart.from(x, y, 0), x, y), 3);
  const lift = (loops: readonly (readonly P2[])[]) => loops.map((l) => l.map(([x, y]) => chart.from(x, y, 0)));
  const part = trace(lines);
  if (!part.length) return [];
  const [edge, isPart] = [spaceDistance(lift(part)), inside(part)];
  const inner = trace((p, x, y) => (isPart(x, y) ? Math.min(edge(p) - border, beside(p)) : -edge(p) - border) - corner);
  if (!inner.length) return [];
  const [heart, isIn] = [spaceDistance(lift(inner)), inside(inner)];
  return trace((p, x, y) => corner + (isIn(x, y) ? 1 : -1) * heart(p)).filter((q) => size(q) > LEAST);
}
/** The smaller of two distances, one running smoothly into the other. */
const softest = (a: number, b: number): number => (Number.isFinite(b) ? Math.min(a, b) - Math.max(0, 0.06 - Math.abs(a - b)) ** 2 / 0.24 : a);
/** The distance from a point to some closed lines in space. */
function spaceDistance(loops: readonly (readonly Vec3[])[]): (p: Vec3) => number {
  const parts = loops.flatMap((l) => l.map((a, i) => {
    const d = sub(l[(i + 1) % l.length], a);
    return { a, d, dd: Math.max(1e-18, dot(d, d)) };
  }));
  // In runs of a few pieces, each inside a ball: most runs are farther away than the best so far.
  const runs = Array.from({ length: Math.ceil(parts.length / 12) }, (_, i) => {
    const run = parts.slice(12 * i, 12 * i + 12);
    const c = scale(run.reduce((sum: Vec3, q) => add(sum, q.a), [0, 0, 0]), 1 / run.length);
    return { run, c, r: Math.max(...run.flatMap((q) => [length(sub(q.a, c)), length(sub(add(q.a, q.d), c))])) };
  });
  let last = 0;
  return (p) => {
    let least = Infinity;
    let best = last;
    for (let i = -1; i < runs.length; i++) {
      const { run, c, r } = runs[i < 0 ? last : i];
      const [cx, cy, cz] = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
      if (least < Infinity && cx * cx + cy * cy + cz * cz >= (Math.sqrt(least) + r) ** 2) continue;
      for (const { a, d, dd } of run) {
        const [x, y, z] = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
        const t = Math.min(1, Math.max(0, (x * d[0] + y * d[1] + z * d[2]) / dd));
        const far = (x - t * d[0]) ** 2 + (y - t * d[1]) ** 2 + (z - t * d[2]) ** 2;
        if (far < least) {
          least = far;
          if (i >= 0) best = i;
        }
      }
    }
    // The next point asked for mostly lies beside this one.
    last = best;
    return Math.sqrt(least);
  };
}

/** Whether a point lies inside some closed lines. */
const inside = (loops: readonly (readonly P2[])[]) => (x: number, y: number): boolean => {
  let isIn = false;
  for (const l of loops) for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > y !== l[j][1] > y && x < ((l[j][0] - l[i][0]) * (y - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) isIn = !isIn;
  return isIn;
};

function size(q: readonly P2[]): number {
  let twice = 0;
  q.forEach((a, i) => {
    const b = q[(i + 1) % q.length];
    twice += a[0] * b[1] - b[0] * a[1];
  });
  return Math.abs(twice) / 2;
}

/** The closed curves f = 0 round f > 0 inside a box, by marching squares. If f never changes faster than `steep`, whole blocks without a line are passed over. */
function contour([x0, x1]: P2, [y0, y1]: P2, h: number, f: (x: number, y: number) => number, steep = Infinity): P2[][] {
  const [n, m] = [Math.ceil((x1 - x0) / h), Math.ceil((y1 - y0) / h)];
  const B = 8;
  const blocks = new Map<number, number>();
  /** The value in the middle of the block, if there is no line in it. */
  const whole = (i: number, j: number): number => {
    const [a, b] = [Math.floor(i / B), Math.floor(j / B)];
    let c = blocks.get(a * 1e4 + b);
    if (c === undefined) blocks.set(a * 1e4 + b, (c = f(x0 + (a + 0.5) * B * h, y0 + (b + 0.5) * B * h)));
    return Math.abs(c) > steep * h * B * Math.SQRT1_2 ? c : 0;
  };
  const v = Array.from({ length: n + 1 }, (_, i) => Float64Array.from({ length: m + 1 }, (_, j) => (i === 0 || j === 0 || i === n || j === m ? -1 : (steep < Infinity && whole(i, j)) || f(x0 + i * h, y0 + j * h) || 1e-12)));
  const next = new Map<string, readonly [string, P2]>();
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) {
      const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const;
      const starts: [string, P2][] = [];
      const ends: string[] = [];
      for (let e = 0; e < 4; e++) {
        const [a, b] = [c[e], c[(e + 1) % 4]];
        const [va, vb] = [v[a[0]][a[1]], v[b[0]][b[1]]];
        if (va > 0 === vb > 0) continue;
        const flip = a[0] + a[1] > b[0] + b[1];
        const [p, q, vp, vq] = flip ? [b, a, vb, va] : [a, b, va, vb];
        const t = vp / (vp - vq);
        const id = `${p[0]},${p[1]},${q[0]}`;
        // Leaving the inside along the rim of the cell starts a stretch of outline; entering it ends one.
        if (va > 0) starts.push([id, [x0 + h * (p[0] + t * (q[0] - p[0])), y0 + h * (p[1] + t * (q[1] - p[1]))]]);
        else ends.push(id);
      }
      starts.forEach(([id, p], k) => next.set(id, [ends[k], p]));
    }
  }
  const loops: P2[][] = [];
  while (next.size) {
    const loop: P2[] = [];
    let id: string | undefined = next.keys().next().value;
    while (id !== undefined && next.has(id)) {
      const [to, p]: readonly [string, P2] = next.get(id)!;
      next.delete(id);
      loop.push(p);
      id = to;
    }
    if (loop.length > 8) loops.push(loop);
  }
  return loops;
}
