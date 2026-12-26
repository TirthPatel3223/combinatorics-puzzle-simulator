import { type Mat3, type Vec3, add, dot, length, mat3Vec, normalize, scale, sub } from '../puzzle/vec';
import { stored } from '../render/modelStore';
import { FACE_NORMALS, TETRA_GROUP } from './directions';
import { type Constraint, type Region, type RoundKind, distanceTo } from './round';

/**
 * Finds the pieces of a puzzle from its cuts. The cuts are regions that go into each other when the puzzle is
 * turned over; every spot inside is told by which of them it lies in, and all spots that agree are one piece.
 */
export interface Arrangement {
  /** The outside of the puzzle: inside all of these. */
  readonly outer: readonly Region[];
  readonly cuts: readonly Region[];
  /** Signed distance to the outside. */
  readonly shell: (p: Vec3) => number;
  /** Hollow, or a ball that never turns, up to this distance from the centre. */
  readonly core: number;
  /** Distance of the furthest corner. */
  readonly reach: number;
  /** Cuts of puzzles that jumble: the pieces remember the axes round them. */
  readonly jumbles?: boolean;
  /** Pieces smaller than this are left out (volume, in units of the frame). */
  readonly least?: number;
  /** Names for kinds of piece, by what they show and the cuts they lie in. */
  readonly name?: (tiles: number, depth: number) => string | undefined;
  /** Rotations to try; those that carry the cuts into each other make pieces of one kind. */
  readonly group?: readonly Mat3[];
  /** Directions of the faces, and which face a spot of the surface lies on and how far from the next one; else told by `outer`. */
  readonly faces?: readonly Vec3[];
  readonly faceOf?: (p: Vec3) => readonly [face: number, margin: number];
  /** Parts of the inside are left out. */
  readonly hollow?: boolean;
  /** Further surfaces every piece is bounded by. */
  readonly also?: readonly Constraint[];
}

const same = (a: Region, b: Region): boolean => JSON.stringify(a, round9) === JSON.stringify(b, round9);
const round9 = (_: string, v: unknown): unknown => (typeof v === 'number' ? Math.round(v * 1e6) + 0 : v);

/** A region carried by a rotation. */
export function moved(q: Region, m: Mat3): Region {
  if (q.type === 'ball') return { ...q, c: mat3Vec(m, q.c) };
  if (q.type === 'columns' || q.type === 'form') return q;
  if (q.type === 'solid') return { ...q, faces: q.faces.map((f) => ({ ...f, n: mat3Vec(m, f.n) })) };
  if (q.type === 'gear') return { ...q, n: mat3Vec(m, q.n), to: mat3Vec(m, q.to) };
  return { ...q, n: mat3Vec(m, q.n) };
}

/** A region and all its copies. */
export function copies(q: Region, group: readonly Mat3[] = TETRA_GROUP): Region[] {
  const out: Region[] = [];
  for (const m of group) {
    const r = moved(q, m);
    if (!out.some((o) => same(o, r))) out.push(r);
  }
  return out;
}

interface Cell {
  readonly key: string;
  readonly bits: readonly boolean[];
  volume: number;
  /** Spots well inside, each with its distance from the nearest cut. */
  readonly spots: Array<{ readonly p: Vec3; readonly room: number }>;
  /** Cuts that come close. */
  readonly near: Set<number>;
  /** How close each cut comes to a spot of the cell. */
  readonly gap: Float64Array;
  /** Per face the best spot on its surface, and how much of it was seen. */
  readonly tiles: Map<number, { p: Vec3; room: number; seen: number }>;
}

/** The point of the surface on the ray through `p`. */
export function onSurface(shell: (p: Vec3) => number, p: Vec3): Vec3 {
  const u = normalize(p);
  let [lo, hi] = [0.2, 3.4];
  for (let i = 0; i < 34; i++) {
    const m = (lo + hi) / 2;
    if (shell(scale(u, m)) < 0) lo = m;
    else hi = m;
  }
  return scale(u, lo);
}

export const arrange = (def: Arrangement): RoundKind[] =>
  stored('kinds', () => findKinds(def)).map(({ bounds, ...kind }): RoundKind => ({
    ...kind,
    parts: [
      ...def.outer.map((region): Constraint => ({ region, inside: true, outer: true })),
      ...bounds.map(([cut, inside]): Constraint => ({ region: def.cuts[cut], inside })),
      ...(def.also ?? []),
      ...(def.core > 0 ? [{ region: { type: 'ball', c: [0, 0, 0], r: def.core } as const, inside: false }] : []),
    ],
  }));

/** A kind of piece with the numbers of the cuts that bound it, and whether it lies inside them. */
type FoundKind = Omit<RoundKind, 'parts'> & { readonly bounds: ReadonlyArray<readonly [cut: number, inside: boolean]> };

function findKinds(def: Arrangement): FoundKind[] {
  const { outer, cuts, shell, core, reach } = def;
  const carries = (qs: readonly Region[], m: Mat3) => qs.every((q) => {
    const r = moved(q, m);
    return qs.some((o) => same(o, r));
  });
  const group = (def.group ?? TETRA_GROUP).filter((m) => carries(cuts, m));
  const step = 0.075;
  const cells = new Map<string, Cell>();
  const ds = new Float64Array(cuts.length);
  const at = (p: Vec3): Cell => {
    let key = '';
    for (let i = 0; i < cuts.length; i++) {
      ds[i] = distanceTo(cuts[i], p);
      key += ds[i] < 0 ? '1' : '0';
    }
    let c = cells.get(key);
    if (!c) cells.set(key, (c = { key, bits: [...key].map((x) => x === '1'), volume: 0, spots: [], near: new Set(), gap: new Float64Array(cuts.length).fill(Infinity), tiles: new Map() }));
    return c;
  };
  const close = 1.8 * step;
  for (let x = -reach; x <= reach; x += step) for (let y = -reach; y <= reach; y += step) for (let z = -reach; z <= reach; z += step) {
    const p: Vec3 = [x + step / 3, y + step / 5, z + step / 7];
    const out = shell(p);
    if (out > 0 || length(p) < core) continue;
    const c = at(p);
    c.volume += step ** 3;
    let room = Infinity;
    ds.forEach((d, i) => {
      room = Math.min(room, Math.abs(d));
      c.gap[i] = Math.min(c.gap[i], Math.abs(d));
      if (Math.abs(d) < close) c.near.add(i);
    });
    c.spots.push({ p, room });
  }
  // What shows: a fine grid of rays round every outer face, looked at a hair below the surface.
  const N = 90;
  const faceOf = def.faceOf ?? ((p: Vec3): readonly [number, number] => {
    const by = outer.map((q) => distanceTo(q, p));
    const top = by.indexOf(Math.max(...by));
    return [top, Math.max(...by) - Math.max(...by.filter((_, i) => i !== top))];
  });
  const normals = def.faces ?? outer.map((q): Vec3 => (q.type === 'half' ? q.n : q.type === 'ball' ? normalize(scale(q.c, -1)) : FACE_NORMALS[0]));
  normals.forEach((n, face) => {
    const other = normals[(face + 1) % normals.length];
    const u = normalize(sub(other, scale(n, dot(other, n))));
    const w: Vec3 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    const height = dot(n, onSurface(shell, n));
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
      const [a, b] = [((2 * i) / N - 1) * 2.9, ((2 * j) / N - 1) * 2.9];
      // Rays spread evenly over the flat face.
      const ray = add(add(scale(n, height), scale(u, a)), scale(w, b));
      if (dot(n, ray) < 0.27 * length(ray)) continue;
      const p = onSurface(shell, ray);
      const [own, margin] = faceOf(p);
      if (own !== face || margin < 0.03) continue;
      const c = at(scale(p, 0.993));
      let room = margin * 0.6;
      ds.forEach((d) => (room = Math.min(room, Math.abs(d))));
      const t = c.tiles.get(face);
      if (!t) c.tiles.set(face, { p, room, seen: 1 });
      else {
        t.seen++;
        if (room > t.room) Object.assign(t, { p, room });
      }
    }
  });

  // How every rotation permutes the cuts.
  const perms = group.map((m) => cuts.map((q) => {
    const r = moved(q, m);
    const to = cuts.findIndex((o) => same(o, r));
    if (to < 0) throw new Error('the cuts are not symmetric');
    return to;
  }));
  const least = def.least ?? 0.004;
  const kinds: FoundKind[] = [];
  const done = new Set<string>();
  const sorted = [...cells.values()].filter((c) => (c.volume > least || [...c.tiles.values()].some((t) => t.seen > 12)) && c.spots.length)
    .sort((a, b) => Number(b.tiles.size > 0) - Number(a.tiles.size > 0) || b.tiles.size - a.tiles.size || b.volume - a.volume);
  for (const cell of sorted) {
    if (done.has(cell.key)) continue;
    const places: Mat3[] = [];
    group.forEach((m, g) => {
      const bits = new Array<string>(cuts.length);
      cell.bits.forEach((b, i) => (bits[perms[g][i]] = b ? '1' : '0'));
      const key = bits.join('');
      if (done.has(key)) return;
      done.add(key);
      places.push(m);
    });
    // A small pointed cell may miss a cut that bounds it. Then another cell fits the list as well: the nearest cut between the two belongs on it.
    for (const o of cells.values()) {
      if (o === cell || !o.spots.length || [...cell.near].some((i) => o.bits[i] !== cell.bits[i])) continue;
      const between = cuts.map((_, i) => i).filter((i) => o.bits[i] !== cell.bits[i]);
      cell.near.add(between.reduce((a, b) => (cell.gap[b] < cell.gap[a] ? b : a)));
    }
    const tiles = [...cell.tiles.values()].filter((t) => t.seen > 12 && t.room > 0.03).map((t) => t.p);
    if (def.hollow && !tiles.length) continue;
    const roomy = cell.spots.filter((s) => s.room > 0.028);
    const good = roomy.length >= 4 ? roomy : [...cell.spots].sort((a, b) => b.room - a.room).slice(0, 4);
    const every = Math.max(1, Math.floor(good.length / 260));
    const depth = cell.bits.filter(Boolean).length;
    kinds.push({
      name: def.name?.(tiles.length, depth) ?? (tiles.length ? `${['', 'centre', 'edge', 'corner'][tiles.length] ?? 'piece'}${kinds.length}` : `inside${kinds.length}`),
      bounds: cuts.flatMap((_, i) => (cell.near.has(i) ? [[i, cell.bits[i]] as const] : [])),
      at: places,
      tiles,
      ...(tiles.length ? {} : { hidden: true }),
      stands: good.filter((_, i) => i % every === 0).map((s) => s.p),
      ...(def.jumbles ? { turns: cuts.flatMap((q, i) => (cell.near.has(i) && 'n' in q ? [q.type === 'half' ? scale(q.n, -1) : q.n] : [])) } : {}),
    });
  }
  // The engine counts on the pieces that show coming first.
  return [...kinds.filter((k) => !k.hidden), ...kinds.filter((k) => k.hidden)];
}
