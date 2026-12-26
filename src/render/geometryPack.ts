import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import * as THREE from 'three';
import { type ArrayNote, type Header, KINDS, type KindName, MAGIC, type Packing, type Typed, UNIT } from './geometryFile';

/**
 * Writes the files that geometryFile.ts reads. Used by tools/bake only, never on the site.
 *
 * The cut pieces carry far more triangles than a screen can show. Before a mesh is stored its equal vertices are joined and
 * its triangles thinned out as long as the surface moves by less than TOLERANCE and the shading stays.
 */

/** How far a surface may move, as a share of the puzzle's reach: a tenth of a pixel at the usual size. */
const TOLERANCE = 2.5e-4;
/** What a change of a normal counts for, against a distance as a share of the reach. */
const NORMAL_WEIGHT = 0.05;
/** Steps of the grid from the centre to the farthest point. */
const GRID = 30000;

/**
 * Numbers beside a mesh that say nothing about the places of its vertices or triangles. Those change here, so any other number has
 * to be brought up to date like `stickersFrom` and `bodyVerts`.
 */
const PLACELESS = new Set(['face', 'contours', 'area', 'polygons', 'faults', 'zone', 'volume', 'layer', 'normal', 'n', 'parts', 'screws']);

const isTyped = (v: unknown): v is Typed => ArrayBuffer.isView(v) && !(v instanceof DataView);
const isFloat = (a: Typed) => a instanceof Float32Array || a instanceof Float64Array;
const kindOf = (a: Typed): KindName => (Object.keys(KINDS) as KindName[]).find((k) => a instanceof KINDS[k])!;
const zig = (x: number): number => ((x << 1) ^ (x >> 31)) >>> 0;
const like = (a: Typed, n: number): Typed => new (a.constructor as new (n: number) => Typed)(n);
const isUnit = (a: Typed): boolean => {
  if (a.length % 3 || !a.length) return false;
  for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] ** 2 + a[i + 1] ** 2 + a[i + 2] ** 2 - 1) > 2e-3) return false;
  return true;
};

interface Mesh {
  /** Per vertex, by name; `position` always, `normal` often. */
  readonly channels: Map<string, { readonly data: Typed; readonly width: number }>;
  readonly corners: Uint32Array<ArrayBuffer>;
  /** Index ranges that must stay apart, one after the other. */
  readonly ranges: readonly (readonly [start: number, count: number])[];
}

/** Joins equal vertices, thins the triangles out and puts the vertices in the order of their use. */
function slim(mesh: Mesh, reach: number, simplify: boolean): Mesh {
  const names = [...mesh.channels.keys()];
  const position = mesh.channels.get('position')!.data;
  const count = position.length / 3;
  const step = reach / GRID;
  const known = new Map<string, number>();
  const to = new Uint32Array(count);
  const keep: number[] = [];
  for (let v = 0; v < count; v++) {
    let key = '';
    for (const n of names) {
      const { data, width } = mesh.channels.get(n)!;
      const size = n === 'position' ? 1 / step : n === 'normal' ? UNIT : 1000;
      for (let c = 0; c < width; c++) key += `${Math.round(data[v * width + c] * size)},`;
    }
    let at = known.get(key);
    if (at === undefined) {
      known.set(key, (at = keep.length));
      keep.push(v);
    }
    to[v] = at;
  }
  const gather = (name: string, order: ArrayLike<number>): Typed => {
    const { data, width } = mesh.channels.get(name)!;
    const out = like(data, order.length * width);
    for (let v = 0; v < order.length; v++) for (let c = 0; c < width; c++) out[v * width + c] = data[order[v] * width + c];
    return out;
  };
  const p = Float32Array.from(gather('position', keep));
  const normal = mesh.channels.has('normal') ? Float32Array.from(gather('normal', keep)) : null;
  const parts = mesh.ranges.map(([start, n]) => {
    const tri: number[] = [];
    for (let i = start; i + 2 < start + n; i += 3) {
      const [a, b, c] = [to[mesh.corners[i]], to[mesh.corners[i + 1]], to[mesh.corners[i + 2]]];
      if (a !== b && b !== c && c !== a) tri.push(a, b, c);
    }
    let part: Uint32Array = Uint32Array.from(tri);
    if (!part.length) return part;
    if (simplify) {
      const error = TOLERANCE * reach;
      // A mesh without normals is only there to be clicked.
      part = normal
        ? MeshoptSimplifier.simplifyWithAttributes(part, p, 3, normal, 3, [1, 1, 1].map(() => NORMAL_WEIGHT * reach), null, 0, error, ['ErrorAbsolute'])[0]
        : MeshoptSimplifier.simplify(part, p, 3, 0, 4 * error, ['ErrorAbsolute'])[0];
      part = part.slice();
    }
    // Triangles beside each other come after each other; the vertices are numbered below.
    if (part.length) {
      const own = [...new Set(part)];
      const local = new Map(own.map((v, i) => [v, i]));
      const sorted = part.map((v) => local.get(v)!);
      const [remap] = MeshoptEncoder.reorderMesh(sorted, true, true);
      const back = new Uint32Array(own.length);
      own.forEach((v, i) => { back[remap[i]] = v; });
      part = sorted.map((v) => back[v]);
    }
    return part;
  });
  const fresh = new Map<number, number>();
  const corners = new Uint32Array(parts.reduce((s, x) => s + x.length, 0));
  const ranges: [number, number][] = [];
  let at = 0;
  for (const part of parts) {
    ranges.push([at, part.length]);
    for (const v of part) {
      if (!fresh.has(v)) fresh.set(v, fresh.size);
      corners[at++] = fresh.get(v)!;
    }
  }
  const order = [...fresh.keys()].map((v) => keep[v]);
  return { channels: new Map(names.map((n) => [n, { data: gather(n, order), width: mesh.channels.get(n)!.width }])), corners, ranges };
}

export interface PackStats {
  before: number;
  after: number;
}

export async function packGeometry(value: unknown, stats: PackStats = { before: 0, after: 0 }, simplify = true): Promise<Uint8Array<ArrayBuffer>> {
  await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
  const arrays: { data: Typed; w: number; soup?: readonly [number, 1 | 3] }[] = [];
  const kept = new Map<Typed, number>();
  const put = (a: Typed, w = 1, soup?: readonly [number, 1 | 3]): number => {
    const had = soup ? undefined : kept.get(a);
    if (had !== undefined) return had;
    arrays.push({ data: a, w, soup });
    kept.set(a, arrays.length - 1);
    return arrays.length - 1;
  };

  let reach = 0;
  const looked = new Set<object>();
  const measure = (v: unknown): void => {
    if (v === null || typeof v !== 'object' || looked.has(v)) return;
    looked.add(v);
    if (isTyped(v)) {
      if (isFloat(v) && !isUnit(v)) for (const x of v) reach = Math.max(reach, Math.abs(x));
    } else if (v instanceof THREE.BufferGeometry) measure(v.attributes.position.array);
    else if (v instanceof Map || v instanceof Set) for (const x of v) measure(x);
    else for (const x of Object.values(v)) measure(x);
  };
  measure(value);
  reach ||= 1;

  const run = (m: Mesh): ReturnType<typeof slim> => {
    const out = slim(m, reach, simplify);
    stats.before += m.corners.length / 3;
    stats.after += out.corners.length / 3;
    return out;
  };
  const upTo = (n: number) => Uint32Array.from({ length: n }, (_, i) => i);

  const geometries: unknown[] = [];
  const known = new Map<THREE.BufferGeometry, number>();
  const pack = (g: THREE.BufferGeometry): number => {
    const had = known.get(g);
    if (had !== undefined) return had;
    const channels = new Map(Object.entries(g.attributes).map(([name, a]) => {
      if (!(a instanceof THREE.BufferAttribute) || a.normalized) throw new Error('Only plain attributes can be stored');
      return [name, { data: a.array as Typed, width: a.itemSize }];
    }));
    const corners = g.index ? Uint32Array.from(g.index.array) : upTo(g.attributes.position.count);
    const ranges = g.groups.length ? g.groups.map((x) => [x.start, x.count] as const) : [[0, corners.length] as const];
    const m = run({ channels, corners, ranges });
    geometries.push({
      attributes: Object.fromEntries([...m.channels].map(([name, { data, width }]) => [name, [put(data, width), width]])),
      index: put(m.corners),
      groups: g.groups.map((x, i) => [...m.ranges[i], x.materialIndex ?? 0]),
      user: plain(g.userData),
    });
    known.set(g, geometries.length - 1);
    return geometries.length - 1;
  };

  /** The meshes that the engines keep as plain arrays: with corners, or as loose triangles. */
  const meshOf = (o: Record<string, unknown>): Record<string, unknown> | null => {
    const typed = Object.entries(o).filter((e): e is [string, Typed] => isTyped(e[1]));
    const at = typed.find(([k]) => k === 'positions' || k === 'position');
    if (!at || at[1].length % 3 || !at[1].length) return null;
    const count = at[1].length / 3;
    const index = typed.find(([k]) => k === 'indices' || k === 'index');
    const rest = typed.filter((e) => e !== at && e !== index && !(e[0] === 'pick'));
    const nameOf = (k: string) => (k.startsWith('position') ? 'position' : k.startsWith('normal') ? 'normal' : k);
    const others = Object.fromEntries(Object.entries(o).filter(([k, v]) => !typed.some(([n]) => n === k && n !== 'pick') && v !== undefined).map(([k, v]) => [k, k === 'pick' && isTyped(v) ? loose(v) : plain(v)]));
    const placed = ['stickersFrom', 'dullIndices', 'bodyVerts'];
    const isNumbers = (v: unknown): boolean => typeof v === 'number' || (Array.isArray(v) && v.length > 0 && isNumbers(v[0]));
    for (const [k, v] of Object.entries(o)) {
      if (isNumbers(v) && !PLACELESS.has(k) && !(index && (placed.includes(k) || (k === 'stickers' && 'bodyVerts' in o)))) throw new Error(`${k}: does it count vertices? See PLACELESS`);
    }
    if (index && typeof o.bodyVerts === 'number') {
      // Body first, then the stickers, each told by its vertices: they stay apart and are counted anew.
      const own: [number, number][] = [[0, o.bodyVerts], ...(o.stickers as [number, number][])];
      if (own.some(([from], i) => from !== (i ? own[i - 1][1] : 0)) || own.at(-1)![1] !== count) throw new Error('The vertices of the stickers do not follow each other');
      const part = new Uint16Array(count);
      own.forEach(([from, to], i) => part.fill(i, from, to));
      const ranges = own.map((_, i): [number, number] => [index[1].findIndex((v) => part[v] === i), Array.from(index[1]).filter((v) => part[v] === i).length]);
      if (ranges.some(([start, n], i) => n && index[1].subarray(start, start + n).some((v) => part[v] !== i))) throw new Error('The triangles of a sticker do not follow each other');
      const m = run({
        channels: new Map([...[at, ...rest].map(([k, a]) => [nameOf(k), { data: a, width: a.length / count }] as const), ['$part', { data: part, width: 1 }]]),
        corners: Uint32Array.from(index[1]),
        ranges: ranges.map(([start, n]) => [Math.max(0, start), n] as const),
      });
      const now = Array.from(m.channels.get('$part')!.data);
      let from = 0;
      const fresh = own.map((_, i): [number, number] => {
        const to = from + now.filter((p) => p === i).length;
        const out: [number, number] = [from, to];
        from = to;
        return out;
      });
      others.bodyVerts = fresh[0][1];
      others.stickers = fresh.slice(1);
      for (const [k] of [at, ...rest]) {
        const { data, width } = m.channels.get(nameOf(k))!;
        others[k] = { $a: put(data, width) };
      }
      others[index[0]] = { $a: put(like(index[1], m.corners.length).map((_, i) => m.corners[i]) as Typed) };
      return others;
    }
    if (index) {
      if (rest.some(([, a]) => ![1, 2, 3, 4].includes(a.length / count))) throw new Error(`An array that is not one entry per vertex: ${rest.map(([k, a]) => `${k} ${a.length / count}`)}`);
      const split = Object.entries(o).filter((e): e is [string, number] => typeof e[1] === 'number' && (e[0] === 'stickersFrom' || e[0] === 'dullIndices'));
      const cuts = [0, ...split.map(([, n]) => n).sort((a, b) => a - b), index[1].length];
      const m = run({
        channels: new Map([at, ...rest].map(([k, a]) => [nameOf(k), { data: a, width: a.length / count }])),
        corners: Uint32Array.from(index[1]),
        ranges: cuts.slice(1).map((end, i) => [cuts[i], end - cuts[i]] as const),
      });
      for (const [k, n] of split) others[k] = m.ranges[cuts.indexOf(n)]?.[0] ?? m.corners.length;
      for (const [k] of [at, ...rest]) {
        const { data, width } = m.channels.get(nameOf(k))!;
        others[k] = { $a: put(data, width) };
      }
      others[index[0]] = { $a: put(like(index[1], m.corners.length).map((_, i) => m.corners[i]) as Typed) };
      return others;
    }
    // Loose triangles; an array may have one entry per triangle.
    if (count % 3) return null;
    const channels = new Map<string, { data: Typed; width: number }>();
    const perTriangle = new Set<string>();
    for (const [k, a] of [at, ...rest]) {
      if (a.length === count / 3) {
        perTriangle.add(k);
        const wide = like(a, count);
        for (let v = 0; v < count; v++) wide[v] = a[Math.floor(v / 3)];
        channels.set(nameOf(k), { data: wide, width: 1 });
      } else if ([1, 2, 3, 4].includes(a.length / count)) channels.set(nameOf(k), { data: a, width: a.length / count });
      else throw new Error(`Cannot tell what ${k} belongs to`);
    }
    const m = run({ channels, corners: upTo(count), ranges: [[0, count]] });
    const corners = put(m.corners);
    for (const [k] of [at, ...rest]) {
      const { data, width } = m.channels.get(nameOf(k))!;
      others[k] = { $a: put(data, width, [corners, perTriangle.has(k) ? 3 : 1]) };
    }
    return others;
  };
  /** Loose triangles that are only clicked. */
  const loose = (a: Typed): unknown => {
    const m = run({ channels: new Map([['position', { data: a, width: 3 }]]), corners: upTo(a.length / 3), ranges: [[0, a.length / 3]] });
    return { $a: put(m.channels.get('position')!.data, 3, [put(m.corners), 1]) };
  };

  /** An object that holds a mesh, and the number of triangles that its first part ends at (the Gear Ball's matte plastic). */
  const besideMesh = (o: Record<string, unknown>): Record<string, unknown> | null => {
    const holds = Object.values(o).some((x) => x !== null && typeof x === 'object' && 'positions' in x);
    if (!holds) return null;
    const unknown = Object.keys(o).find((k) => typeof o[k] === 'number' && k !== 'dullIndices' && !/volume|component|^(pieceId|color)$/i.test(k));
    if (unknown) throw new Error(`${unknown}: does it count triangles? See besideMesh`);
    if (typeof o.dullIndices !== 'number') return null;
    const { dullIndices, body, ...rest } = o;
    const { dullIndices: now, ...mesh } = meshOf({ ...(body as object), dullIndices })!;
    return { ...(plain(rest) as object), body: mesh, dullIndices: now };
  };

  const done = new Map<object, unknown>();
  function plain(v: unknown): unknown {
    if (v === undefined || v === null || typeof v === 'boolean' || typeof v === 'string') return v ?? null;
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) throw new Error('A number that JSON cannot hold');
      return v;
    }
    if (typeof v !== 'object') throw new Error(`Cannot store a ${typeof v}`);
    if (v instanceof THREE.BufferGeometry) return { $g: pack(v) };
    if (isTyped(v)) return { $a: put(v) };
    const had = done.get(v);
    if (had) return had;
    let out: unknown;
    if (Array.isArray(v)) out = v.map(plain);
    else if (v instanceof Map) out = { $m: [...v].map(([k, x]) => [plain(k), plain(x)]) };
    else if (v instanceof Set) out = { $s: [...v].map(plain) };
    else {
      const proto = Object.getPrototypeOf(v);
      if (proto !== Object.prototype && proto !== null) throw new Error(`Cannot store a ${proto.constructor?.name}`);
      out = meshOf(v as Record<string, unknown>) ?? besideMesh(v as Record<string, unknown>) ?? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, plain(x)]));
    }
    done.set(v, out);
    return out;
  }
  const tree = plain(value);

  const step = reach / GRID;
  const parts: Uint8Array[] = [];
  const notes = arrays.map(({ data: a, w, soup }): ArrayNote => {
    const p: Packing = isFloat(a) ? (isUnit(a) ? 'unit' : 'grid') : a instanceof Uint32Array || a instanceof Uint16Array ? 'corners' : 'raw';
    const width = p === 'unit' ? 3 : w;
    const note = { k: kindOf(a), n: a.length, p, w: width, ...(soup ? { soup } : {}) };
    if (p === 'raw') {
      parts.push(new Uint8Array(a.buffer, a.byteOffset, a.byteLength).slice());
      return note;
    }
    const n = a.length;
    const codes = new Uint32Array(n);
    if (p === 'corners') {
      let top = 0;
      for (let j = 0; j < n; j++) {
        codes[j] = zig(top - a[j]);
        if (a[j] >= top) top = a[j] + 1;
      }
    } else {
      const size = p === 'unit' ? UNIT : 1 / step;
      const count = n / width;
      for (let c = 0; c < width; c++) {
        let last = 0;
        for (let v = 0; v < count; v++) {
          const q = Math.round(a[v * width + c] * size);
          codes[c * count + v] = zig(q - last);
          last = q;
        }
      }
    }
    const wide = codes.some((x) => x > 65535);
    const bytes = new Uint8Array(n + 1 + n * (wide ? 3 : 1));
    bytes[n] = wide ? 1 : 0;
    for (let j = 0; j < n; j++) {
      bytes[j] = codes[j] & 255;
      bytes[n + 1 + j] = (codes[j] >>> 8) & 255;
      if (!wide) continue;
      bytes[2 * n + 1 + j] = (codes[j] >>> 16) & 255;
      bytes[3 * n + 1 + j] = codes[j] >>> 24;
    }
    parts.push(bytes);
    return note;
  });

  const head = new TextEncoder().encode(JSON.stringify({ tree, arrays: notes, geometries, step } satisfies Header));
  const bytes = new Uint8Array(8 + head.length + parts.reduce((s, b) => s + b.length, 0));
  new DataView(bytes.buffer).setUint32(0, MAGIC, true);
  new DataView(bytes.buffer).setUint32(4, head.length, true);
  bytes.set(head, 8);
  let at = 8 + head.length;
  for (const b of parts) {
    bytes.set(b, at);
    at += b.length;
  }
  return bytes;
}
