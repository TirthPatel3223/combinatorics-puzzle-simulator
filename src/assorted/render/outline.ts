/** Sticker outlines: the part of a face that belongs to a piece, with the same border taken off on every side. */

import type { CrossSection, ManifoldToplevel } from 'manifold-3d';
import { type EdgeLook, crispCorner, edgeLoss, turnOf } from '../../render/crisp';
import { type Vec3, add, dot, scale, sub } from '../../puzzle/vec';
import { partsOf } from '../body';
import type { Model, Piece } from '../model';
import { INK } from './csg';
import { type Chart, type Surf, chartOf, gap, grown, normalAt, profileOf } from '../surface';

export type P2 = [number, number];
const FAR = 8;

export interface Outline {
  readonly chart: Chart;
  readonly loops: readonly P2[][];
  /** What its vertices are painted with. */
  readonly tag: number;
  /** How many layers above the other stickers. */
  readonly level: number;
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
  const circle = ([x, y]: readonly [number, number], r: number) => Array.from({ length: 360 }, (_, i): P2 => [x + r * Math.cos((i * Math.PI) / 180), y + r * Math.sin((i * Math.PI) / 180)]);
  if (s.kind === 'cylinder' && Math.abs(dot(s.a, f.n)) > 1 - 1e-9) return circle(chart.to(s.q), s.r);
  if (s.kind === 'ball') {
    const away = dot(s.c, f.n) - f.d;
    return Math.abs(away) < s.r ? circle(chart.to(s.c), Math.sqrt(s.r * s.r - away * away)) : 'none';
  }
  // The ends of a twisted tower are squares.
  if (s.kind === 'twist' && Math.abs(f.n[1]) > 1 - 1e-9 && Math.abs(Math.abs(f.n[1] * f.d - s.up) - 1) < 1e-9) return trace(chart, { kind: 'plane', n: f.n[1] * f.d > s.up ? s.z : s.x, d: 1 + s.by });
  if (s.kind === 'lathe' && s.line.length === 2 && !s.by && s.line[0][0] === 0 && s.line[0][1] === 0) {
    // A straight cone from the centre: across a face square to its axis it leaves a circle.
    const along = dot(s.a, f.n);
    const height = f.d * along;
    const r = (height * s.line[1][0]) / s.line[1][1];
    if (Math.abs(along) > 1 - 1e-9) return r > 0 ? circle([0, 0], r) : height < 0 === s.line[1][1] < 0 ? 'none' : 'none';
    if (Math.abs(along) < 1e-9 && s.line[1][1] < 0 && f.d > 0) {
      // The cone points along the face: a branch of a hyperbola, far enough out to end beyond any face.
      const o = chart.to([0, 0, 0]);
      const tip = chart.to(scale(s.a, -1));
      const [u, w] = [tip[0] - o[0], tip[1] - o[1]];
      const steep = -s.line[1][1] / s.line[1][0];
      const side = Array.from({ length: 241 }, (_, i) => FAR * ((i - 120) / 120) ** 3);
      const at = (h: number, t: number): P2 => [o[0] + u * h - w * t, o[1] + w * h + u * t];
      return [...side.map((t) => at(steep * Math.hypot(f.d, t), t)), at(3 * FAR * Math.max(1, steep), FAR), at(3 * FAR * Math.max(1, steep), -FAR)].reverse();
    }
  }
  return null;
}

/** The inside of a swept surface on a face square to its axis: rings round the axis, each as the radii where it starts and ends. */
export function ringsOf(chart: Chart, s: Extract<Surf, { kind: 'lathe' }>): (readonly [from: number, to: number])[] | null {
  const f = chart.s as Extract<Surf, { kind: 'plane' }>;
  const c = dot(s.a, f.n);
  if (Math.abs(c) < 1 - 1e-6) return null;
  const line = profileOf(s);
  const [q, r] = line.slice(-2);
  line.push([r[0] + 50 * (r[0] - q[0]), r[1] + 50 * (r[1] - q[1])]);
  const h = f.d * c;
  const radii = line.slice(1).flatMap(([x, y], i) => (line[i][1] > h !== y > h ? [line[i][0] + ((h - line[i][1]) / (y - line[i][1])) * (x - line[i][0])] : []));
  const edges = [0, ...radii.sort((a, b) => a - b), 3 * FAR];
  const o = chart.to(scale(f.n, f.d));
  return edges.slice(1).flatMap((to, i) => (to > edges[i] && gap(s, chart.from(o[0] + (edges[i] + Math.min(to, edges[i] + 2)) / 2, o[1], 0)) < 0 ? [[edges[i], to] as const] : []));
}

/** What of a flat face lies beyond a swept surface, from its profile point by point; null if they do not meet in one line from end to end. */
export function beyondOf(chart: Chart, s: Extract<Surf, { kind: 'lathe' }>): P2[] | null {
  const f = chart.s as Extract<Surf, { kind: 'plane' }>;
  const c = dot(s.a, f.n);
  const sin = Math.sqrt(Math.max(0, 1 - c * c));
  if (sin < 1e-3) return null;
  const line = profileOf(s);
  const [q, r] = line.slice(-2);
  const on = (3 * FAR) / Math.hypot(r[0] - q[0], r[1] - q[1]);
  line[line.length - 1] = [r[0] + on * (r[0] - q[0]), r[1] + on * (r[1] - q[1])];
  // A point of the profile, turned round the axis, meets the face twice: `up` along it, on either side of the middle; or not at all.
  const find = (i: number, t: number) => {
    const [a, b] = [line[i], line[i + 1]];
    const [rho, h] = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
    const up = (h - f.d * c) / sin;
    return { up, left: rho * rho - (f.d * sin - up * c) ** 2 };
  };
  const isOn = (o: ReturnType<typeof find>) => o.left >= -1e-12;
  const found: ReturnType<typeof find>[] = [];
  for (let i = 0; i + 1 < line.length; i++) {
    const isLast = i + 2 === line.length;
    const steps = isLast ? 150 : Math.max(2, Math.ceil(Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]) / 0.02));
    let [before, last] = [0, find(i, 0)];
    for (let k = 0; k <= steps; k++) {
      // The last stretch is long: its steps are small where it starts.
      const t = isLast ? (k / steps) ** 3 : k / steps;
      const next = find(i, t);
      if (isOn(next) !== isOn(last)) {
        if (found.length) return null;
        let [off, at] = [before, t];
        for (let j = 0; j < 40; j++) {
          const mid = (off + at) / 2;
          if (isOn(find(i, mid))) at = mid;
          else off = mid;
        }
        found.push(find(i, at));
      }
      if (isOn(next) && (k || !found.length)) found.push(next);
      [before, last] = [t, next];
    }
  }
  if (found.length < 2) return null;
  const o = chart.to(scale(f.n, f.d));
  const tip = chart.to(add(scale(f.n, f.d), scale(sub(s.a, scale(f.n, c)), 1 / sin)));
  const [u, w] = [tip[0] - o[0], tip[1] - o[1]];
  const put = (up: number, y: number): P2 => [o[0] + u * up - w * y, o[1] + w * up + u * y];
  const half = (side: 1 | -1) => found.map(({ up, left }) => put(up, side * Math.sqrt(Math.max(0, left))));
  const end = found[found.length - 1];
  const [wide, high] = [Math.sqrt(Math.max(0, end.left)), Math.max(end.up, 3 * FAR)];
  return [...half(-1).reverse(), ...half(1), put(high, wide), put(high, -wide)];
}

/** Smaller than this a sticker would not be there. */
const LEAST = 0.0012;

/** The stickers of a piece on a face: one, or one in every cell of its own colour. */
export function stickerOutlines(wasm: ManifoldToplevel, model: Model, piece: Piece, face: number): Outline[] {
  const { ink } = model.spec;
  if (!ink) return [{ ...stickerOutline(wasm, model, piece, face, []), tag: face, level: 0 }];
  return ink
    .filter((c) => c.face === face && piece.spots.some((s) => s.face === face && c.sides.every(([q, side]) => gap(q, s.p) * side > 0)))
    .map((c) => ({ ...(c.traced ? tracedOutline(model, face, c.traced) : hollowed(wasm, stickerOutline(wasm, model, piece, face, c.sides, c.drawn, c.corner, c.crop), c.ring)), tag: c.color === undefined ? face : INK + c.color, level: c.level ?? 0 }));
}

function tracedOutline(model: Model, face: number, points: readonly Vec3[]): Bare {
  const chart = chartOf(model.spec.body[face].s, scale(points.reduce((a, b): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]), 1 / points.length));
  return { chart, loops: [points.map((p): P2 => [...chart.to(p)])] };
}

/** Only the rim of a sticker, `ring` wide; its middle is a loop the other way round. */
function hollowed(wasm: ManifoldToplevel, o: Bare, ring?: number): Bare {
  if (!ring || !o.loops.length) return o;
  const whole = new wasm.CrossSection(o.loops as P2[][], 'NonZero');
  const shrunk = whole.offset(-1.25 * ring, 'Miter', 4, 48);
  const middle = shrunk.offset(0.25 * ring, 'Round', 2, 48);
  const rim = whole.subtract(middle);
  try {
    return { ...o, loops: rim.toPolygons().map((q) => q.map((p): P2 => [p[0], p[1]])) };
  } finally {
    for (const c of [whole, shrunk, middle, rim]) c.delete();
  }
}

type Sides = ReadonlyArray<readonly [s: Surf, side: number]>;
type Bare = Omit<Outline, 'tag' | 'level'>;

function stickerOutline(wasm: ManifoldToplevel, model: Model, piece: Piece, face: number, cell: Sides, drawn = cell, own?: number, crop: Sides = []): Bare {
  const { border, corner: usual } = model.spec.look;
  const corner = own ?? crispCorner(border, usual);
  // The smallest triangles have sharper corners, and at last a narrower border.
  for (const [b, c] of [[1, 1], [1, 0.3], [0.7, 0.3]]) {
    const o = outlineAt(wasm, model, piece, face, border * b, corner * c, cell, drawn, crop);
    if (o.loops.length) return o;
  }
  return { chart: chartOf(model.spec.body[face].s, piece.center), loops: [] };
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

function outlineAt(wasm: ManifoldToplevel, model: Model, piece: Piece, face: number, border: number, corner: number, cell: Sides, drawn: Sides, crop: Sides): Bare {
  const { body, cuts, look } = model.spec;
  const edge: EdgeLook = { ...look, own: border };
  const own = piece.spots.filter((s) => s.face === face && cell.every(([q, side]) => gap(q, s.p) * side > 0));
  const mean = scale(own.reduce((a, s): Vec3 => [a[0] + s.p[0], a[1] + s.p[1], a[2] + s.p[2]], [0, 0, 0]), 1 / own.length);
  const { s } = body[face];
  const chart = chartOf(s, s.kind === 'ball' && dot(s.c, s.c) > 1e-6 ? [0, 0, 0] : mean);
  const cutSurfaces = new Set<Surf>(look.brim === undefined ? [...(model.spec.holes ?? []), ...cuts.map((c) => c.s)] : cuts.map((c) => c.s));
  /** Every surface round the sticker, with the side it is on. */
  const sides = body.flatMap((f, i): [Surf, number][] => (i === face || !!f.inner !== piece.inner || (f.part ?? 0) !== (body[face].part ?? 0) ? [] : [[f.s, -1]]));
  const ends = sides.length;
  const round: [Surf, number][] = [
    ...sides,
    ...(model.spec.holes ?? []).map((h): [Surf, number] => [look.brim === undefined ? h : grown(h, look.brim - border), 1]),
    // The stickers of what is in a shell run on under it.
    ...cuts.flatMap((c, i): [Surf, number][] => (piece.sides[i] && !c.behind && !(piece.inner && c.s === model.spec.shell) ? [[c.s === model.spec.shell && look.brim !== undefined ? grown(c.s, look.brim - border) : c.s, piece.sides[i]]] : [])),
    ...drawn.map(([q, side]): [Surf, number] => [q, side]),
    ...(body[face].trim ?? []).map(([q, side]): [Surf, number] => [q, side]),
  ];
  /** Edges of the body come first, then the holes and the cuts; the lines between cells are no edges. */
  const kindOf = (i: number): 'ridge' | 'cut' | null => (i < ends ? 'ridge' : round[i][0] !== undefined && cutSurfaces.has(round[i][0]) ? 'cut' : null);
  /** The parts of the body whose own faces carry this one on. */
  const carried = partsOf(body, piece.inner).filter((p) => p.some((i) => body[i].same === face));
  /** The other parts of the body: a sticker ends where the face goes into them. */
  const others = partsOf(body, piece.inner).filter((p) => !p.includes(face) && !carried.includes(p) && !p.every((i) => body[i].loose)).map((p) => p.map((i) => body[i].s));
  const owned: CrossSection[] = [];
  const keep = (c: CrossSection) => {
    owned.push(c);
    return c;
  };
  try {
    let area: CrossSection | null = null;
    const theirs = s.kind === 'plane' ? others.map((p) => p.map((r) => trace(chart, r))) : [];
    const onAxis: Vec3 = s.kind === 'plane' ? scale(s.n, s.d) : [0, 0, 0];
    const isFlat = s.kind === 'plane' && !carried.length && !look.flat && !model.spec.shell;
    const box = () => keep(new wasm.CrossSection([[[-FAR, -FAR], [FAR, -FAR], [FAR, FAR], [-FAR, FAR]]], 'NonZero'));
    /** The inside of a surface that no plain polygon tells, moved by what the edge loses: a swept one, or some of several. */
    const regionOf = (r: Surf, side: number, kind: ReturnType<typeof kindOf>): CrossSection | 'all' | 'none' | null => {
      if (r.kind === 'join') {
        let all = r.all ? box() : keep(box().subtract(box()));
        for (const [q, own] of r.parts) {
          const part = regionOf(q, side < 0 ? own : -own, kind);
          if (!part) return null;
          const held = part === 'all' ? box() : part === 'none' ? keep(box().subtract(box())) : part;
          const kept = own < 0 ? held : keep(box().subtract(held));
          all = keep(r.all ? all.intersect(kept) : all.add(kept));
        }
        return all;
      }
      const plain = trace(chart, kind ? moved(r, side, s, edge, kind === 'ridge') : r);
      if (plain) return typeof plain === 'string' ? plain : keep(new wasm.CrossSection([plain], 'NonZero'));
      const loss = kind ? -side * edgeLoss(edge, Math.PI / 2, kind === 'ridge') : 0;
      const rings = r.kind === 'lathe' ? ringsOf(chart, r) : null;
      if (rings) {
        const [x, y] = chart.to(onAxis);
        const disc = (radius: number) => keep(new wasm.CrossSection([Array.from({ length: 360 }, (_, i): P2 => [x + radius * Math.cos((i * Math.PI) / 180), y + radius * Math.sin((i * Math.PI) / 180)])], 'NonZero'));
        if (!rings.length) return 'none';
        if (rings[0][0] === 0 && rings[0][1] >= 3 * FAR) return 'all';
        return rings.reduce((all, [from, to]) => {
          const whole = to >= 3 * FAR ? box() : disc(to - loss);
          return keep(all.add(from + loss > 0 && from > 0 ? keep(whole.subtract(disc(from + loss))) : whole));
        }, keep(box().subtract(box())));
      }
      const beyond = r.kind === 'lathe' ? beyondOf(chart, r) : null;
      if (!beyond) return null;
      const own = keep(new wasm.CrossSection([beyond], 'NonZero'));
      // The same all along, though the surface leans more or less: the sticker follows the curve itself.
      return keep(box().subtract(kind ? keep(own.offset(loss, 'Round', 2, 96)) : own));
    };
    const regions = round.map(([r, side], i) => (isFlat && (r.kind === 'join' || (r.kind === 'lathe' && !trace(chart, r))) ? regionOf(r, side, kindOf(i)) : null));
    const traces = isFlat ? [...round.map(([r, side], i) => regions[i] ? 'all' : trace(chart, kindOf(i) ? moved(r, side, s, edge, kindOf(i) === 'ridge') : r)), ...(theirs.some((p) => p.includes(null)) ? [null] : [])] : [null];
    if (!traces.includes(null)) {
      area = box();
      for (let i = 0; i < round.length; i++) {
        const t = traces[i]!;
        const isIn = round[i][1] < 0;
        if (regions[i]) continue;
        if (typeof t === 'string') {
          if ((t === 'all') !== isIn) return { chart, loops: [] };
          continue;
        }
        const c = keep(new wasm.CrossSection([t], 'NonZero'));
        area = keep(isIn ? area.intersect(c) : area.subtract(c));
      }
      for (const p of theirs) {
        if (p.includes('none')) continue;
        let block = box();
        for (const t of p) if (t && typeof t !== 'string') block = keep(block.intersect(keep(new wasm.CrossSection([t], 'NonZero'))));
        area = keep(area.subtract(block));
      }
      area = keep(area.offset(-(border + corner), 'Miter', 4, 48));
      // The same distance from every point of a bend.
      for (const [i, r] of regions.entries()) {
        if (!r) continue;
        const isIn = round[i][1] < 0;
        if (typeof r === 'string') {
          if ((r === 'all') !== isIn) return { chart, loops: [] };
          continue;
        }
        const c = keep(r.offset((isIn ? -1 : 1) * (border + corner), 'Round', 2, 96));
        area = keep(isIn ? area.intersect(c) : area.subtract(c));
      }
    } else {
      const at = own.map((o) => chart.to(o.p));
      const span = (k: 0 | 1, reach: number): P2 => [Math.min(...at.map((q) => q[k])) - reach, Math.max(...at.map((q) => q[k])) + reach];
      // Under a shell the cuts run on close below a face: only their traces on the face count, and the border is taken off afterwards.
      const isTraced = (!!model.spec.shell || !!carried.length || !!look.flat) && s.kind === 'plane';
      /** Other parts carry the face on, or stand beside it inside a shell. */
      const isUnited = carried.length > 0 || (isTraced && (!!look.flat || (!!piece.inner && others.length > 0)));
      /** How far inside the face as a whole, over every part that carries it, and clear of the others. */
      const [walls, cutsRound] = [round.slice(0, ends), round.slice(ends)];
      const parts = [walls.map(([r]) => r), ...carried.map((p) => p.filter((i) => body[i].same !== face).map((i) => body[i].s))];
      const overAll = (p: Vec3) => Math.min(
        Math.max(...parts.map((part) => Math.min(...part.map((r) => -gap(r, p))))),
        ...cutsRound.map(([r, side]) => gap(r, p) * side),
        ...others.map((part) => Math.max(...part.map((r) => gap(r, p)))),
      );
      const inside = (x: number, y: number): number => {
        const p = chart.from(x, y, 0);
        if (isUnited) return overAll(p);
        const gaps = round.map(([r, side]) => gap(r, p) * side);
        const deepest = Math.min(...gaps);
        if (isTraced) return deepest;
        // Well outside only the sign matters.
        if (deepest < -0.05) return deepest;
        const n = normalAt(s, p);
        let least = Infinity;
        round.forEach(([r, side], i) => {
          // Along the face it is never nearer than straight through space.
          if (gaps[i] - border > least) return;
          const cos = dot(normalAt(r, p), n);
          const kind = kindOf(i);
          least = Math.min(least, gaps[i] / Math.sqrt(Math.max(1e-4, 1 - cos ** 2)) - (kind ? edgeLoss(edge, turnOf(cos, side), kind === 'ridge') : 0));
        });
        for (const part of others) least = Math.min(least, Math.max(...part.map((r) => gap(r, p))));
        return least - border - corner;
      };
      /** Whether the sticker goes on beyond a box this much larger than what is known of it. */
      const isCut = (by: number) => Array.from({ length: 101 }, (_, i) => i / 100).some((t) => {
        const [wide, high] = [span(0, by), span(1, by)];
        const [x, y] = [wide[0] + t * (wide[1] - wide[0]), high[0] + t * (high[1] - high[0])];
        return inside(x, high[0]) > 0 || inside(x, high[1]) > 0 || inside(wide[0], y) > 0 || inside(wide[1], y) > 0;
      });
      let reach = model.spec.shell && !isCut(0.12) ? 0.12 : 0.4;
      // A long sharp corner reaches farther.
      while (!(piece.inner && model.spec.shell) && reach < 2 && isCut(reach)) reach += 0.4;
      // True distances tell of a whole patch at once that no outline crosses it.
      const isTrue = [...round.map(([r]) => r), ...others.flat()].every((r) => ['plane', 'ball', 'cylinder', 'lathe'].includes(r.kind));
      const clear = (x: number, y: number, far: number): number => {
        if (!isTrue) return 0;
        const p = chart.from(x, y, 0);
        const d = isUnited ? overAll(p) : Math.min(...round.map(([r, side]) => gap(r, p) * side));
        return d < -far - (isUnited ? 0 : 0.05) ? -1 : (isUnited || !others.length) && d > far + border + corner ? 1 : 0;
      };
      const loops = contour(span(0, reach), span(1, reach), isTraced ? 0.006 : 0.01, inside, s.kind === 'plane' ? clear : undefined);
      if (!loops.length) return { chart, loops: [] };
      area = keep(new wasm.CrossSection(loops, 'NonZero'));
      if (isTraced) area = keep(area.offset(-(border + corner), 'Miter', 4, 48));
    }
    let done = keep(keep(area.offset(corner, 'Round', 2, 48)).simplify(look.stops ? 3e-5 : 1.5e-4));
    for (const [q, side] of crop) {
      const t = trace(chart, q);
      if (!t || typeof t === 'string') throw new Error('A sticker is cropped by a line across it');
      const c = keep(new wasm.CrossSection([t], 'NonZero'));
      done = keep(side < 0 ? done.intersect(c) : done.subtract(c));
    }
    return { chart, loops: done.toPolygons().map((q) => q.map((p): P2 => [p[0], p[1]])).filter((q) => q.length > 2 && size(q) > (body[face].least ?? LEAST)) };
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

/** The closed curves f = 0 round f > 0 inside a box, by marching squares. `clear` tells the sign of f all round a point, 0 if it may change. */
function contour([x0, x1]: P2, [y0, y1]: P2, h: number, f: (x: number, y: number) => number, clear?: (x: number, y: number, far: number) => number): P2[][] {
  const [n, m] = [Math.ceil((x1 - x0) / h), Math.ceil((y1 - y0) / h)];
  /** Patches of nodes that lie on one side, as do the nodes next to them. */
  const known = new Map<number, number>();
  const signAt = (i: number, j: number): number => {
    if (!clear) return 0;
    const [a, b] = [i >> 3, j >> 3];
    const key = a * 65536 + b;
    if (!known.has(key)) known.set(key, clear(x0 + (8 * a + 3.5) * h, y0 + (8 * b + 3.5) * h, 7 * h));
    return known.get(key)!;
  };
  const v = Array.from({ length: n + 1 }, (_, i) => Float64Array.from({ length: m + 1 }, (_, j) => (i === 0 || j === 0 || i === n || j === m ? -1 : signAt(i, j) || f(x0 + i * h, y0 + j * h) || 1e-12)));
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
