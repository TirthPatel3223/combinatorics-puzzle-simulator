/** Sticker outlines: the part of a face that belongs to a piece, with the same border taken off on every side. */

import type { CrossSection, ManifoldToplevel } from 'manifold-3d';
import { type EdgeLook, crispCorner, edgeLoss, turnOf } from '../../render/crisp';
import { type Vec3, dot, scale, sub } from '../../puzzle/vec';
import { type Model, type Piece, bodyOf, holeOf } from '../model';
import { patchesOf } from '../parts';
import { type Chart, type Surf, chartOf, gap, normalAt } from '../surface';

export type P2 = [number, number];
const FAR = 8;

export interface Outline {
  readonly chart: Chart;
  readonly loops: readonly P2[][];
}
/** One colour of a sticker. */
export interface Shape extends Outline {
  readonly paint: number;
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
  return null;
}

/** Smaller than this a sticker would not be there. */
const LEAST = 0.0012;

/** The outlines of a face's colours: the sticker, divided along the lines where one ends. */
export function stickerShapes(wasm: ManifoldToplevel, model: Model, piece: Piece, face: number): Shape[] {
  const { chart, loops } = stickerOutline(wasm, model, piece, face);
  const patches = patchesOf(model.spec, face);
  if (patches.length === 1) return [{ chart, loops, paint: patches[0].paint }];
  const owned: CrossSection[] = [];
  const keep = (c: CrossSection) => {
    owned.push(c);
    return c;
  };
  try {
    let left = keep(new wasm.CrossSection(loops as P2[][], 'NonZero'));
    return patches.flatMap(({ part, paint }): Shape[] => {
      let area = left;
      for (const [s, side] of part!.on) {
        const t = trace(chart, s);
        if (t === null) throw new Error('A colour ends on a surface that has no simple trace');
        if (typeof t === 'string') {
          if ((t === 'all') !== side < 0) return [];
          continue;
        }
        const c = keep(new wasm.CrossSection([t], 'NonZero'));
        area = keep(side < 0 ? area.intersect(c) : area.subtract(c));
      }
      left = keep(left.subtract(area));
      const own = area.toPolygons().map((q) => q.map((p): P2 => [p[0], p[1]])).filter((q) => q.length > 2 && size(q) > LEAST / 4);
      return own.length ? [{ chart, loops: own, paint }] : [];
    });
  } finally {
    owned.forEach((c) => c.delete());
  }
}

export function stickerOutline(wasm: ManifoldToplevel, model: Model, piece: Piece, face: number): Outline {
  const { border } = model.spec.look;
  const corner = crispCorner(border, model.spec.look.corner);
  // The smallest triangles have sharper corners, and at last a narrower border.
  for (const [b, c] of [[1, 1], [1, 0.3], [0.7, 0.3]]) {
    const o = outlineAt(wasm, model, piece, face, border * b, corner * c);
    if (o.loops.length) return o;
  }
  return { chart: chartOf(bodyOf(model.spec, piece)[face].s, piece.center), loops: [] };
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
  const { cuts, middle, look } = model.spec;
  const edge: EdgeLook = { ...look, own: border };
  const body = bodyOf(model.spec, piece);
  const own = piece.spots.filter((s) => s.face === face);
  const mean = scale(own.reduce((a, s): Vec3 => [a[0] + s.p[0], a[1] + s.p[1], a[2] + s.p[2]], [0, 0, 0]), 1 / own.length);
  const { s } = body[face];
  const chart = chartOf(s, s.kind === 'ball' ? middle ?? [0, 0, 0] : mean);
  /** Every surface round the sticker, with the side it is on. */
  const round: [Surf, number][] = [
    ...body.flatMap((f, i): [Surf, number][] => (i === face ? [] : [[f.s, -1]])),
    ...cuts.flatMap((c, i): [Surf, number][] => (piece.sides[i] ? [[c.s, piece.sides[i]]] : [])),
  ];
  // The hole ends on the top and bottom only, whose stickers go round it.
  const hole = holeOf(model.spec, piece);
  if (hole && (model.spec.bores || (s.kind === 'plane' && Math.abs(s.n[1]) > 0.999))) round.push([hole, 1]);
  const ends = body.length - 1;
  const owned: CrossSection[] = [];
  const keep = (c: CrossSection) => {
    owned.push(c);
    return c;
  };
  try {
    let area: CrossSection | null = null;
    const traces = s.kind === 'plane' ? round.map(([r, side], i) => trace(chart, moved(r, side, s, edge, i < ends))) : [null];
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
      const span = (k: 0 | 1): P2 => [Math.min(...at.map((q) => q[k])) - 0.4, Math.max(...at.map((q) => q[k])) + 0.4];
      const loops = contour(span(0), span(1), 0.01, (x, y) => {
        const p = chart.from(x, y, 0);
        const n = normalAt(s, p);
        let least = Infinity;
        round.forEach(([r, side], i) => {
          const cos = dot(normalAt(r, p), n);
          least = Math.min(least, (gap(r, p) * side) / Math.sqrt(Math.max(1e-4, 1 - cos ** 2)) - edgeLoss(edge, turnOf(cos, side), i < ends));
        });
        return least - border - corner;
      });
      if (!loops.length) return { chart, loops: [] };
      area = keep(new wasm.CrossSection(loops, 'NonZero'));
    }
    const done = keep(keep(area.offset(corner, 'Round', 2, 48)).simplify(1.5e-4));
    return { chart, loops: done.toPolygons().map((q) => q.map((p): P2 => [p[0], p[1]])).filter((q) => q.length > 2 && size(q) > LEAST) };
  } finally {
    owned.forEach((c) => c.delete());
  }
}

function size(q: readonly P2[]): number {
  let twice = 0;
  q.forEach((a, i) => {
    const b = q[(i + 1) % q.length];
    twice += a[0] * b[1] - b[0] * a[1];
  });
  return Math.abs(twice) / 2;
}

/** The closed curves f = 0 round f > 0 inside a box, by marching squares. */
function contour([x0, x1]: P2, [y0, y1]: P2, h: number, f: (x: number, y: number) => number): P2[][] {
  const [n, m] = [Math.ceil((x1 - x0) / h), Math.ceil((y1 - y0) / h)];
  const v = Array.from({ length: n + 1 }, (_, i) => Float64Array.from({ length: m + 1 }, (_, j) => (i === 0 || j === 0 || i === n || j === m ? -1 : f(x0 + i * h, y0 + j * h) || 1e-12)));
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
