/**
 * Stickers cut to the piece they lie on. The outline of a sticker is not worked out from the puzzle's cuts but taken from the
 * finished plastic: the part of a face that its rounded edges leave over, with one margin taken off all round. So the border is
 * even however slanting a cut is, and a pointed piece has a pointed sticker.
 *
 * On flat faces the outline is exact. A curved face is divided until the outline runs straight through every triangle, and cut
 * along it; that needs no flat map of the face, only how far a point is from it.
 */

import type { CrossSection, ManifoldToplevel } from 'manifold-3d';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../puzzle/vec';

type P2 = [number, number];

export interface FittedFace {
  /** The face lies on this plane; without it, it is curved. */
  readonly plane?: { readonly n: Vec3; readonly d: number };
  /** Signed distance from the face, and its outward normal. */
  gap(p: Vec3): number;
  normal(p: Vec3): Vec3;
  /** How far along a curved face a point is from where the rounding of the nearest edge starts, if that is known better than from the plastic. */
  edge?(p: Vec3): number;
  /** What the sticker's vertices are marked with. */
  readonly paint: number;
  /** Its place in the list of the body's faces. */
  readonly index?: number;
}

/** The faces of a body that have stickers (`paint` from 0 up), each surface once. */
export function fittedFaces<S extends { readonly kind: string }>(faces: readonly { readonly s: S; readonly paint: number }[], gap: (s: S, p: Vec3) => number, normalAt: (s: S, p: Vec3) => Vec3): FittedFace[] {
  const seen = new Set<string>();
  return faces.flatMap(({ s, paint }, index): FittedFace[] => {
    if (paint < 0) return [];
    const id = JSON.stringify(s);
    if (seen.has(id)) return [];
    seen.add(id);
    const it = { gap: (p: Vec3) => gap(s, p), normal: (p: Vec3) => normalAt(s, p), paint, index };
    if (s.kind !== 'plane') return [it];
    const n = normalAt(s, [0, 0, 0]);
    return [{ ...it, plane: { n, d: -gap(s, [0, 0, 0]) } }];
  });
}

export interface FittedLook {
  /** From the groove to the sticker, over an edge at a right angle. */
  readonly border: number;
  readonly corner: number;
  readonly round: number;
}

export interface Body {
  readonly positions: ArrayLike<number>;
  /** Exact ones: on a face its own, on a rounded edge that of the rounding. */
  readonly normals: ArrayLike<number>;
  readonly indices: ArrayLike<number>;
}

/** A piece's mesh while it is put together. */
export interface Growing {
  readonly positions: number[];
  readonly normals: number[];
  readonly paint: number[];
  readonly indices: number[];
}

const LIFT = 0.004;
const SUNK = -0.006;
/** Half the gap between two pieces, which is a part of the border. */
const GAP = 0.003;
/** Smaller, or narrower than twice this beside a border, a sticker would only be a speck. */
const LEAST = 0.0004;
const narrow = (border: number): number => 0.003 + 0.12 * border;
/** The margin of small faces shrinks before they go without. */
const MARGINS = [1, 0.7, 0.45] as const;

/** Adds the stickers of a piece to its mesh, of which `body` is the plastic. Tells how many a face has got, by its place in the list. */
export function addStickers(wasm: ManifoldToplevel, out: Growing, body: Body, faces: readonly FittedFace[], look: FittedLook): Map<number, number> {
  const laid = new Map<number, number>();
  const margin = Math.max(look.border - GAP - look.round, 0.25 * look.border);
  faces.forEach((face, i) => {
    const own = trianglesOn(body, face);
    if (!own.length) return;
    const n = face.plane ? layFlat(wasm, out, own, face, face.plane, margin, look) : connected(own).filter((part) => layCurved(out, part, face, margin, look.corner)).length;
    laid.set(face.index ?? i, n);
  });
  return laid;
}

type Triangle = readonly [Vec3, Vec3, Vec3];

/** The triangles of the plastic that lie on a face: not those of its rounded edges, whose normals turn away. */
function trianglesOn({ positions, normals, indices }: Body, face: FittedFace): Triangle[] {
  // A curved face is made of flat triangles, whose corners may lie a little off it.
  const far = face.plane ? 2e-4 : 3e-3;
  const at = (from: ArrayLike<number>, i: number): Vec3 => [from[3 * i], from[3 * i + 1], from[3 * i + 2]];
  const on = new Map<number, boolean>();
  const isOn = (i: number): boolean => {
    let it = on.get(i);
    if (it === undefined) {
      const p = at(positions, i);
      on.set(i, (it = Math.abs(face.gap(p)) < far && dot(at(normals, i), face.normal(p)) > 0.99999));
    }
    return it;
  };
  const out: Triangle[] = [];
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t], indices[t + 1], indices[t + 2]];
    if (isOn(a) && isOn(b) && isOn(c)) out.push([at(positions, a), at(positions, b), at(positions, c)]);
  }
  return out;
}

// ------------------------------------------------------------------------------------------------------------- flat faces

function layFlat(wasm: ManifoldToplevel, out: Growing, own: readonly Triangle[], face: FittedFace, { n, d }: { readonly n: Vec3; readonly d: number }, margin: number, { border, corner }: FittedLook): number {
  const u = normalize(cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [0, 0, -1], n));
  const w = cross(n, u);
  const owned: CrossSection[] = [];
  let laid = 0;
  const keep = (c: CrossSection) => (owned.push(c), c);
  try {
    // A hair wider first: that closes the seams between the triangles.
    const all = keep(keep(new wasm.CrossSection(own.map((t) => t.map((p): P2 => [dot(p, u), dot(p, w)])), 'NonZero')).offset(2e-5, 'Miter', 4));
    for (const part of all.decompose().map(keep)) {
      for (const by of MARGINS) {
        // A small sticker has smaller corners too.
        const r = corner * by;
        const shape = keep(keep(keep(part.offset(-(by * margin + r + 2e-5), 'Miter', 4)).offset(r, 'Round', 2, 64)).simplify(4e-5));
        if (shape.area() < LEAST || keep(shape.offset(-narrow(border), 'Miter', 4)).isEmpty()) continue;
        plate(wasm, out, shape.toPolygons().map((q) => q.map((p): P2 => [p[0], p[1]])).filter((q) => q.length > 2), (x, y, h) => add(scale(n, d + h), add(scale(u, x), scale(w, y))), n, face.paint);
        laid++;
        break;
      }
    }
  } finally {
    owned.forEach((c) => c.delete());
  }
  return laid;
}

/** A flat top and its rim. The rim is thinner than a pixel; shaded like the top it does not glint. */
function plate(wasm: ManifoldToplevel, out: Growing, loops: P2[][], at: (x: number, y: number, h: number) => Vec3, n: Vec3, paint: number): void {
  const all = loops.flat();
  const base = out.paint.length;
  for (const h of [LIFT, SUNK]) for (const [x, y] of all) (out.positions.push(...at(x, y, h)), out.normals.push(...n), out.paint.push(paint));
  for (const t of wasm.triangulate(loops)) out.indices.push(base + t[0], base + t[1], base + t[2]);
  let start = base;
  for (const loop of loops) {
    loop.forEach((_, i) => {
      const [a, b] = [start + i, start + ((i + 1) % loop.length)];
      out.indices.push(a, a + all.length, b + all.length, a, b + all.length, b);
    });
    start += loop.length;
  }
}

// ----------------------------------------------------------------------------------------------------------- curved faces

const key = (p: Vec3): string => p.map((x) => Math.round(x * 2e4)).join();

/** The parts of a face that hang together. */
function connected(own: readonly Triangle[]): Triangle[][] {
  const at = new Map<string, number>();
  const root: number[] = [];
  const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])));
  const ids = own.map((t) => t.map((p) => {
    const k = key(p);
    let i = at.get(k);
    if (i === undefined) (at.set(k, (i = root.length)), root.push(i));
    return i;
  }));
  for (const [a, b, c] of ids) (root[find(a)] = find(b)), (root[find(b)] = find(c));
  const parts = new Map<number, Triangle[]>();
  own.forEach((t, i) => {
    const r = find(ids[i][0]);
    const list = parts.get(r);
    if (list) list.push(t);
    else parts.set(r, [t]);
  });
  return [...parts.values()];
}

type Segment = readonly [Vec3, Vec3];

/** The distance from a point to the nearest of some segments, exact up to `far` and never more. */
function distanceTo(lines: readonly Segment[], far: number): (p: Vec3) => number {
  // The segments by the boxes they pass, so that only those nearby are looked at.
  const size = far / 2;
  const boxOf = (x: number) => Math.floor(x / size);
  const keyOf = (x: number, y: number, z: number) => ((x + 2 ** 16) * 2 ** 17 + y + 2 ** 16) * 2 ** 17 + z + 2 ** 16;
  const boxes = new Map<number, number[]>();
  lines.forEach(([a, b], i) => {
    const [lo, hi] = [a.map((x, k) => boxOf(Math.min(x, b[k]))), a.map((x, k) => boxOf(Math.max(x, b[k])))];
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
      const k = keyOf(x, y, z);
      const list = boxes.get(k);
      if (list) list.push(i);
      else boxes.set(k, [i]);
    }
  });
  /** Squared, and in plain numbers: this is where the time goes. */
  const to = (i: number, [px, py, pz]: Vec3): number => {
    const [[ax, ay, az], [bx, by, bz]] = lines[i];
    const [ex, ey, ez, vx, vy, vz] = [bx - ax, by - ay, bz - az, px - ax, py - ay, pz - az];
    const t = Math.min(1, Math.max(0, (vx * ex + vy * ey + vz * ez) / Math.max(1e-18, ex * ex + ey * ey + ez * ez)));
    return (vx - t * ex) ** 2 + (vy - t * ey) ** 2 + (vz - t * ez) ** 2;
  };
  return (p) => {
    const [x0, y0, z0] = [boxOf(p[0]), boxOf(p[1]), boxOf(p[2])];
    let least = far * far;
    // From the box of the point outwards; what lies r boxes away is at least r - 1 of them off.
    for (let r = 0; r <= 2 && (r < 2 || least > size * size); r++) {
      for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) {
        if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) !== r) continue;
        const list = boxes.get(keyOf(x0 + x, y0 + y, z0 + z));
        if (list) for (const i of list) least = Math.min(least, to(i, p));
      }
    }
    return Math.sqrt(least);
  };
}

/** How far apart the points of an evened edge lie, how much of the edge a point is evened over, and from where to where its direction is taken. */
const EVEN = { step: 0.012, over: 0.055, look: 0.06 };
/** The cosine of a turn that is a corner of the face, not a bump. */
const CORNER = Math.cos((38 * Math.PI) / 180);

/**
 * The edge of a curved face without its bumps. The plastic is made of flat triangles that stand off a curved face by different
 * amounts, so the line where the rounding of an edge starts wavers a little. Between the corners every point becomes the mean of
 * its neighbourhood, which leaves a line or a wide bend as it is.
 */
function evened(lines: readonly Segment[], onto: (p: Vec3) => Vec3): Segment[] {
  const from = new Map<string, number[]>();
  const ends = new Set<string>();
  lines.forEach(([a, b], i) => {
    const k = key(a);
    from.set(k, [...(from.get(k) ?? []), i]);
    ends.add(key(b));
  });
  const left = new Set(lines.keys());
  /** The segments that follow each other from one on. */
  const chain = (first: number): Vec3[] => {
    const line: Vec3[] = [lines[first][0]];
    for (let i: number | undefined = first; i !== undefined; ) {
      left.delete(i);
      line.push(lines[i][1]);
      i = from.get(key(lines[i][1]))?.find((j) => left.has(j));
    }
    return line;
  };
  const chains: Vec3[][] = [];
  // Open ones from their start, then those that close.
  lines.forEach(([a], i) => {
    if (left.has(i) && !ends.has(key(a))) chains.push(chain(i));
  });
  while (left.size) chains.push(chain(left.values().next().value!));
  return chains.flatMap((line) => {
    const total = line.slice(1).reduce((sum, p, i) => sum + length(sub(p, line[i])), 0);
    const n = Math.max(1, Math.round(total / EVEN.step));
    if (n < 12) return line.slice(1).map((p, i): Segment => [line[i], p]);
    const step = total / n;
    const at: Vec3[] = [line[0]];
    let done = 0;
    for (let i = 1; i < line.length; i++) {
      const long = length(sub(line[i], line[i - 1]));
      while (at.length < n && at.length * step <= done + long) at.push(add(line[i - 1], scale(sub(line[i], line[i - 1]), (at.length * step - done) / Math.max(1e-12, long))));
      done += long;
    }
    at.push(line[line.length - 1]);
    const isLoop = key(at[0]) === key(at[n]);
    const reach = Math.max(2, Math.round(EVEN.look / step));
    const point = (i: number): Vec3 => at[isLoop ? ((i % n) + n) % n : Math.min(n, Math.max(0, i))];
    const straight = at.map((p, i) => {
      if (!isLoop && (i < 2 || i > n - 2)) return 1;
      return dot(normalize(sub(p, point(i - reach))), normalize(sub(point(i + reach), p)));
    });
    /** Where the direction turns most within reach of a corner. */
    const corners = straight.flatMap((c, i) => {
      if (isLoop && i === n) return [];
      if (c > CORNER) return [];
      for (let k = 1; k <= reach; k++) {
        const [a, b] = isLoop ? [(i - k + n) % n, (i + k) % n] : [Math.max(0, i - k), Math.min(n, i + k)];
        if (straight[a] < c || straight[b] < c || (straight[a] === c && a < i)) return [];
      }
      return [i];
    });
    const stops = isLoop ? (corners.length ? [...corners, corners[0] + n] : []) : [...new Set([0, ...corners, n])];
    const mean = (i: number, first: number, last: number, over: number): Vec3 => {
      let sum: Vec3 = [0, 0, 0];
      let all = 0;
      const far = Math.ceil((2.5 * over) / step);
      for (let k = -far; k <= far; k++) {
        const w = Math.exp(-0.5 * ((k * step) / over) ** 2);
        const j = i + k;
        // Beyond an end the line goes on turned half round about it, so that the end stays where it is.
        const p = j < first ? sub(scale(point(first), 2), point(Math.min(last, 2 * first - j))) : j > last ? sub(scale(point(last), 2), point(Math.max(first, 2 * last - j))) : point(j);
        sum = add(sum, scale(p, w));
        all += w;
      }
      return onto(scale(sum, 1 / all));
    };
    const smooth: Vec3[] = [];
    if (!stops.length) for (let i = 0; i <= n; i++) smooth.push(mean(i, -Infinity, Infinity, EVEN.over));
    stops.slice(1).forEach((last, k) => {
      const first = stops[k];
      const over = Math.min(EVEN.over, ((last - first) * step) / 5);
      for (let i = first; i <= last; i++) if (i > first || !k) smooth.push(mean(i, first, last, over));
    });
    return smooth.slice(1).map((p, i): Segment => [smooth[i], p]);
  });
}

/**
 * How far along a face a point is from where the rounded edges start, worked out from the surfaces round it: each with the side of
 * it that the piece is on.
 */
export function edgeOf<S>(face: S, round: readonly (readonly [s: S, side: number])[], gap: (s: S, p: Vec3) => number, normalAt: (s: S, p: Vec3) => Vec3, { round: radius, border }: FittedLook): (p: Vec3) => number {
  return (p) => {
    const n = normalAt(face, p);
    let least = Infinity;
    for (const [s, side] of round) {
      const cos = -side * dot(normalAt(s, p), n);
      const sin = Math.sqrt(Math.max(1e-3, 1 - cos * cos));
      // The tangent of half the angle between the outward normals.
      const half = Math.sqrt((1 - cos) / Math.max(1e-3, 1 + cos));
      least = Math.min(least, (gap(s, p) * side - GAP) / sin - Math.min(radius * half, 0.62 * border));
    }
    return least;
  };
}

/** A mesh with a value at every corner, whose triangles share their corners. */
interface Field {
  readonly at: Vec3[];
  readonly value: number[];
  tris: (readonly [number, number, number])[];
}

const edgeKey = (a: number, b: number): number => (a < b ? a * 2 ** 26 + b : b * 2 ** 26 + a);

/** Halves the edges along which the face bends, or the value near 0 does not run evenly. Triangles on both sides of an edge agree about it. */
function refine(f: Field, onto: (p: Vec3) => Vec3, value: (p: Vec3) => number): void {
  const mids = new Map<number, number>();
  const middle = (a: number, b: number): number => {
    const k = edgeKey(a, b);
    let m = mids.get(k);
    if (m !== undefined) return m;
    m = -1;
    const [p, q] = [f.at[a], f.at[b]];
    const long = length(sub(p, q));
    if (long > 0.004) {
      const chord = scale(add(p, q), 0.5);
      const mid = onto(chord);
      const v = value(mid);
      // The value changes no faster than the place: 0 can only lie on the edge if one of the three points is this near to it.
      const near = Math.min(Math.abs(f.value[a]), Math.abs(f.value[b]), Math.abs(v)) < long / 4;
      if (long > 0.16 || length(sub(mid, chord)) > 6e-4 || (near && Math.abs(v - (f.value[a] + f.value[b]) / 2) > 2.5e-4)) {
        m = f.at.push(mid) - 1;
        f.value.push(v);
      }
    }
    mids.set(k, m);
    return m;
  };
  for (let round = 0; round < 12; round++) {
    let changed = false;
    f.tris = f.tris.flatMap((t) => {
      const m = [0, 1, 2].map((i) => middle(t[i], t[(i + 1) % 3]));
      const n = m.filter((x) => x >= 0).length;
      if (!n) return [t];
      changed = true;
      if (n === 3) return [[t[0], m[0], m[2]], [m[0], t[1], m[1]], [m[2], m[1], t[2]], [m[0], m[1], m[2]]] as const;
      if (n === 1) {
        const i = m.findIndex((x) => x >= 0);
        return [[t[i], m[i], t[(i + 2) % 3]], [m[i], t[(i + 1) % 3], t[(i + 2) % 3]]] as const;
      }
      const i = m.findIndex((x) => x < 0);
      // The edge from i stays whole; both others are halved.
      const [a, b, c, bc, ca] = [t[i], t[(i + 1) % 3], t[(i + 2) % 3], m[(i + 1) % 3], m[(i + 2) % 3]];
      return length(sub(f.at[a], f.at[bc])) < length(sub(f.at[b], f.at[ca])) ? [[a, b, bc], [a, bc, ca], [ca, bc, c]] as const : [[a, b, ca], [b, bc, ca], [ca, bc, c]] as const;
    });
    if (!changed) return;
  }
}

/** The part of the mesh where the value is above 0, and the line along which it was cut. */
function above(f: Field, onto: (p: Vec3) => Vec3): { readonly at: Vec3[]; readonly tris: number[]; readonly rim: [number, number][] } {
  const at: Vec3[] = [];
  const known = new Map<number, number>();
  const corner = (i: number): number => {
    let k = known.get(-i - 1);
    if (k === undefined) known.set(-i - 1, (k = at.push(f.at[i]) - 1));
    return k;
  };
  const between = (a: number, b: number): number => {
    const e = edgeKey(a, b);
    let k = known.get(e + 1);
    if (k === undefined) {
      const [p, q] = a < b ? [a, b] : [b, a];
      const t = f.value[p] / (f.value[p] - f.value[q]);
      known.set(e + 1, (k = at.push(onto(add(scale(f.at[p], 1 - t), scale(f.at[q], t)))) - 1));
    }
    return k;
  };
  const tris: number[] = [];
  const rim: [number, number][] = [];
  for (const t of f.tris) {
    const isIn = t.map((i) => f.value[i] > 0);
    const poly: number[] = [];
    const cut: number[] = [];
    t.forEach((i, k) => {
      const j = t[(k + 1) % 3];
      if (isIn[k]) poly.push(corner(i));
      if (isIn[k] !== isIn[(k + 1) % 3]) {
        const m = between(i, j);
        poly.push(m);
        // Where the outline leaves the inside comes first.
        if (isIn[k]) cut.unshift(m);
        else cut.push(m);
      }
    });
    for (let i = 2; i < poly.length; i++) tris.push(poly[0], poly[i - 1], poly[i]);
    if (cut.length === 2) rim.push([cut[0], cut[1]]);
  }
  return { at, tris, rim };
}

/** Whether there was room for a sticker. */
function layCurved(out: Growing, own: readonly Triangle[], face: FittedFace, margin: number, corner: number): boolean {
  const onto = (p: Vec3): Vec3 => sub(p, scale(face.normal(p), face.gap(p)));
  const mesh = { at: [] as Vec3[], tris: [] as [number, number, number][] };
  const ids = new Map<string, number>();
  for (const t of own) {
    const [a, b, c] = t.map((p) => {
      const k = key(p);
      let i = ids.get(k);
      if (i === undefined) ids.set(k, (i = mesh.at.push(onto(p)) - 1));
      return i;
    });
    if (a !== b && b !== c && c !== a) mesh.tris.push([a, b, c]);
  }
  const count = new Map<number, [number, number, number]>();
  for (const t of mesh.tris) t.forEach((a, i) => {
    const b = t[(i + 1) % 3];
    const e = count.get(edgeKey(a, b));
    if (e) e[2]++;
    else count.set(edgeKey(a, b), [a, b, 1]);
  });
  // Where the mesh has a corner in the middle of an edge, the face goes on beyond it all the same.
  const isWithin = (p: Vec3) => mesh.tris.some((t) => {
    const [a, b, c] = t.map((i) => mesh.at[i]);
    const n = cross(sub(b, a), sub(c, a));
    const nn = dot(n, n);
    if (nn < 1e-18 || Math.abs(dot(n, sub(p, a))) > 0.002 * Math.sqrt(nn)) return false;
    return ([[a, b], [b, c], [c, a]] as const).every(([q, r]) => dot(cross(sub(r, q), sub(p, q)), n) > 0);
  });
  const edge = face.edge ?? distanceTo(evened([...count.values()].filter(([a, b, times]) => {
    if (times !== 1) return false;
    const [p, q] = [mesh.at[a], mesh.at[b]];
    const mid = scale(add(p, q), 0.5);
    return !isWithin(add(mid, scale(normalize(cross(sub(q, p), face.normal(mid))), 6e-4)));
  }).map(([a, b]): Segment => [mesh.at[a], mesh.at[b]]), onto), 2 * (margin + corner));
  for (const by of MARGINS) {
    const r = corner * by;
    // First where the middle of a disc as large as the corners may be, then all that the disc reaches from there.
    const heart = (p: Vec3) => edge(p) - by * margin - r;
    const field: Field = { at: [...mesh.at], value: mesh.at.map(heart), tris: mesh.tris };
    refine(field, onto, heart);
    const inner = above(field, onto);
    if (!inner.tris.length || areaOf(inner) < LEAST / 2) continue;
    const reach = distanceTo(inner.rim.map(([a, b]): Segment => [inner.at[a], inner.at[b]]), 4 * r);
    const whole = (p: Vec3) => (heart(p) > 0 ? r + reach(p) : r - reach(p));
    if (inner.rim.length) {
      field.value.splice(0, field.value.length, ...field.at.map(whole));
      refine(field, onto, whole);
    }
    const { at, tris, rim } = above(field, onto);
    const base = out.paint.length;
    const put = (p: Vec3, h: number) => {
      const n = face.normal(p);
      out.positions.push(...add(p, scale(n, h)));
      out.normals.push(...n);
      return out.paint.push(face.paint) - 1;
    };
    at.forEach((p) => put(p, LIFT));
    for (const i of tris) out.indices.push(base + i);
    const low = new Map<number, number>();
    const under = (i: number) => low.get(i) ?? (low.set(i, put(at[i], SUNK)), low.get(i)!);
    // Seen from outside the sticker lies to the left of its rim, which runs from the first point of a cut to the second.
    for (const [a, b] of rim) out.indices.push(base + a, under(a), under(b), base + a, under(b), base + b);
    return true;
  }
  return false;
}

const areaOf = ({ at, tris }: { readonly at: readonly Vec3[]; readonly tris: readonly number[] }): number => {
  let sum = 0;
  for (let i = 0; i < tris.length; i += 3) sum += length(cross(sub(at[tris[i + 1]], at[tris[i]]), sub(at[tris[i + 2]], at[tris[i]]))) / 2;
  return sum;
};
