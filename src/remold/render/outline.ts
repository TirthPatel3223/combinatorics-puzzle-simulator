/** Sticker outlines: the part of a face that belongs to a piece, with the same border taken off on every side. */

import type { CrossSection, ManifoldToplevel } from 'manifold-3d';
import { dot, sub } from '../../puzzle/vec';
import { type EdgeLook, crispCorner, edgeLoss, turnOf } from '../../render/crisp';
import type { Model, Piece } from '../model';
import { type Chart, type Surf, along, chartOf, gap, normalAt } from '../surface';

export type P2 = [number, number];
const FAR = 8;

export interface Outline {
  readonly chart: Chart;
  /** Closed curves; holes run the other way round. */
  readonly loops: readonly P2[][];
  /** How many separate parts the sticker has. */
  readonly parts: number;
}

/** The inside of a surface on a flat face as a polygon in the face's frame; 'all' or 'none' if it does not cross it; null if it has no simple trace. */
function trace(chart: Chart, s: Surf): P2[] | 'all' | 'none' | null {
  const f = chart.s as Extract<Surf, { kind: 'plane' }>;
  if (s.kind === 'plane') {
    const ox = chart.from(0, 0, 0);
    const [x, y] = [dot(s.n, sub(chart.from(1, 0, 0), ox)), dot(s.n, sub(chart.from(0, 1, 0), ox))];
    const l = Math.hypot(x, y);
    const off = s.d - dot(s.n, ox);
    if (Math.abs(off) >= FAR * l) return off > 0 ? 'all' : 'none';
    const [u, w, o] = [x / l, y / l, off / l];
    const at = (a: number, b: number): P2 => [u * a - w * b, w * a + u * b];
    return [at(o - 2 * FAR, -FAR), at(o, -FAR), at(o, FAR), at(o - 2 * FAR, FAR)];
  }
  if (s.kind === 'cylinder' && Math.abs(dot(s.a, f.n)) > 1 - 1e-9) {
    const [x, y] = chart.to(s.q);
    return Array.from({ length: 360 }, (_, i): P2 => [x + s.r * Math.cos((i * Math.PI) / 180), y + s.r * Math.sin((i * Math.PI) / 180)]);
  }
  return null;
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

export function stickerOutline(wasm: ManifoldToplevel, model: Model, piece: Piece, site: Piece['sites'][number]): Outline {
  const { spec, faces } = model;
  const { body, notches = [] } = spec;
  const { border, trim, room, rim = 0 } = spec.look;
  const corner = crispCorner(border, spec.look.corner);
  const look: EdgeLook = { border, round: spec.look.round, ridge: spec.look.ridge, level: true, ridgeReach: rim ? (border + rim) * 0.7 : undefined };
  const { face, at: mean } = site;
  const { s } = faces[face];
  const chart = chartOf(s, mean);
  const own = spec.parts?.(piece.sides);
  /** Every surface round the sticker, with the side it is on. */
  const round: (readonly [Surf, number])[] = [
    ...body.flatMap((f, i): [Surf, number][] => (i === face || f.s === s || (own && !own.includes(i)) ? [] : [[f.s, -1]])),
    ...(faces[face].only ?? []),
    ...piece.cuts.map((c): [Surf, number] => [c.s, c.side]),
  ];
  /** How many of them are edges of the body, which come first. */
  const edges = round.length - piece.cuts.length;
  let first = body.length;
  const others: (readonly Surf[])[] = [];
  for (const notch of notches) {
    if (face >= first && face < first + notch.length) notch.forEach((f, i) => first + i !== face && round.push([f.s, 1]));
    else others.push(notch.map((f) => f.s));
    first += notch.length;
  }
  const owned: CrossSection[] = [];
  const keep = (c: CrossSection) => {
    owned.push(c);
    return c;
  };
  try {
    let area: CrossSection | null = null;
    const traces = s.kind === 'plane' && !others.length && !trim ? round.map(([r], i) => trace(chart, moved(r, round[i][1], s, look, i < edges))) : [null];
    if (!traces.includes(null)) {
      area = keep(new wasm.CrossSection([[[-FAR, -FAR], [FAR, -FAR], [FAR, FAR], [-FAR, FAR]]], 'NonZero'));
      for (let i = 0; i < round.length; i++) {
        const t = traces[i]!;
        const isIn = round[i][1] < 0;
        if (typeof t === 'string') {
          if ((t === 'all') !== isIn) return { chart, loops: [], parts: 0 };
          continue;
        }
        const c = keep(new wasm.CrossSection([t], 'NonZero'));
        area = keep(isIn ? area.intersect(c) : area.subtract(c));
      }
      area = keep(area.offset(-(border + corner), 'Miter', 4, 48));
    } else {
      const at = piece.spots.filter((o) => o.face === face).map((o) => chart.to(o.p)).concat([chart.to(mean)], s.kind === 'plane' ? piece.hull.filter((p) => gap(s, p) > -0.02).map((p) => chart.to(p)) : []);
      const span = (k: 0 | 1): P2 => [Math.min(...at.map((q) => q[k])) - 0.25, Math.max(...at.map((q) => q[k])) + 0.25];
      const loops = contour(span(0), span(1), 0.008, (x, y) => {
        const p = chart.from(x, y, 0);
        const n = normalAt(s, p);
        let least = Infinity;
        if (room) least = room(p, site);
        else round.forEach(([r, side], i) => (least = Math.min(least, along(r, p, n) * side - edgeLoss(look, turnOf(dot(normalAt(r, p), n), side), i < edges))));
        // Outside a notch is outside any one of its faces.
        for (const notch of others) least = Math.min(least, Math.max(...notch.map((r) => -along(r, p, n))));
        if (trim) least = Math.min(least, trim(p, site, least));
        return least - border - corner;
      });
      if (!loops.length) return { chart, loops: [], parts: 0 };
      area = keep(new wasm.CrossSection(loops, 'NonZero'));
    }
    const full = keep(keep(area.offset(corner, 'Round', 2, 48)).simplify(chart.s.kind === 'plane' ? 4e-5 : 2e-4));
    const { outline } = spec.look;
    const done = outline ? keep(full.subtract(keep(full.offset(-outline, 'Round', 2, 48)))) : full;
    const loops = done.toPolygons().map((q) => q.map((p): P2 => [p[0], p[1]])).filter((q) => q.length > 2);
    return { chart, loops, parts: loops.filter((l) => area2(l) > 0).length };
  } finally {
    owned.forEach((c) => c.delete());
  }
}

const area2 = (loop: readonly P2[]): number => loop.reduce((a, [x, y], i) => a + x * loop[(i + 1) % loop.length][1] - y * loop[(i + 1) % loop.length][0], 0);

/**
 * The closed curves f = 0 round f > 0 inside a box, by marching squares. f is a distance, more or less, so blocks of
 * cells whose middle is far from the curve are filled without looking closer.
 */
function contour([x0, x1]: P2, [y0, y1]: P2, h: number, f: (x: number, y: number) => number): P2[][] {
  const [n, m] = [Math.ceil((x1 - x0) / h), Math.ceil((y1 - y0) / h)];
  const v = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(-1));
  const B = 8;
  for (let bi = 0; bi <= n; bi += B) {
    for (let bj = 0; bj <= m; bj += B) {
      const mid = f(x0 + (bi + B / 2) * h, y0 + (bj + B / 2) * h);
      const far = Math.abs(mid) > 2 * B * h;
      for (let i = Math.max(1, bi); i < Math.min(n, bi + B); i++) {
        for (let j = Math.max(1, bj); j < Math.min(m, bj + B); j++) v[i][j] = far ? mid : f(x0 + i * h, y0 + j * h) || 1e-12;
      }
    }
  }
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
