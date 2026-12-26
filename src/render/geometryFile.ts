import * as THREE from 'three';

/**
 * Reads the files of ready-made puzzle geometry (baked.ts, written by geometryPack.ts): any tree of plain objects, arrays,
 * typed arrays and BufferGeometry.
 *
 * Numbers of a mesh are whole steps of a grid, each stored as its difference from the one before. The low and the high bytes of
 * those differences lie in streams of their own, which is what gzip packs best.
 */

export const KINDS = { Float32Array, Float64Array, Uint32Array, Int32Array, Uint16Array, Int16Array, Uint8Array, Int8Array, Uint8ClampedArray } as const;
export type KindName = keyof typeof KINDS;
export type Typed = InstanceType<(typeof KINDS)[KindName]>;

/** How an array is packed: steps of the grid, parts of unit vectors, corners of triangles, or byte for byte. */
export type Packing = 'grid' | 'unit' | 'corners' | 'raw';
export interface ArrayNote {
  readonly k: KindName;
  readonly n: number;
  readonly p: Packing;
  /** Numbers per vertex, when they are kept apart. */
  readonly w: number;
  /** The numbers belong to vertices or triangles that this array of corners takes, one after the other: [array, 3 = per triangle]. */
  readonly soup?: readonly [corners: number, per: 1 | 3];
}
export interface Header {
  readonly tree: unknown;
  readonly arrays: readonly ArrayNote[];
  /** Geometries, which several places of the tree may share. */
  readonly geometries: readonly unknown[];
  /** Size of a step of the grid. */
  readonly step: number;
}

export const MAGIC = 0x314f4547; // "GEO1"
/** Steps of a unit vector's parts. */
export const UNIT = 500;
const zag = (x: number): number => (x >>> 1) ^ -(x & 1);

export function unpackGeometry(bytes: Uint8Array<ArrayBuffer>): unknown {
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  if (view.getUint32(0, true) !== MAGIC) throw new Error('Not a geometry file');
  const headLength = view.getUint32(4, true);
  const { tree, arrays: notes, geometries: shared, step } = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + headLength))) as Header;
  let at = 8 + headLength;
  const packed = notes.map(({ k, n, p, w }): Typed => {
    const Kind = KINDS[k];
    if (p === 'raw') {
      const size = n * Kind.BYTES_PER_ELEMENT;
      const out = new Kind(bytes.buffer.slice(bytes.byteOffset + at, bytes.byteOffset + at + size));
      at += size;
      return out;
    }
    const a = at;
    const wide = bytes[a + n] === 1;
    const b = a + n + 1;
    at = b + n * (wide ? 3 : 1);
    const code = wide
      ? (j: number) => bytes[a + j] | (bytes[b + j] << 8) | (bytes[b + n + j] << 16) | (bytes[b + 2 * n + j] << 24)
      : (j: number) => bytes[a + j] | (bytes[b + j] << 8);
    const out = new Kind(n);
    if (p === 'corners') {
      let top = 0;
      for (let j = 0; j < n; j++) {
        const x = top - zag(code(j));
        out[j] = x;
        if (x >= top) top = x + 1;
      }
      return out;
    }
    const size = p === 'unit' ? 1 / UNIT : step;
    const count = n / w;
    for (let c = 0; c < w; c++) {
      let q = 0;
      for (let v = 0, j = c * count, o = c; v < count; v++, j++, o += w) {
        q += zag(code(j));
        out[o] = q * size;
      }
    }
    return out;
  });
  // Loose triangles, three corners each, were stored with the corners they share told apart.
  const arrays = notes.map(({ k, w, soup }, i): Typed => {
    if (!soup) return packed[i];
    const corners = packed[soup[0]];
    const from = packed[i];
    const count = corners.length / soup[1];
    const out = new KINDS[k](count * w);
    for (let v = 0; v < count; v++) {
      const s = corners[v * soup[1]] * w;
      for (let c = 0; c < w; c++) out[v * w + c] = from[s + c];
    }
    return out;
  });

  const geometries: THREE.BufferGeometry[] = [];
  const real = (v: unknown): unknown => {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(real);
    const o = v as Record<string, unknown>;
    if (typeof o.$a === 'number') return arrays[o.$a];
    if (typeof o.$g === 'number') return geometries[o.$g];
    if (o.$m) return new Map((o.$m as [unknown, unknown][]).map(([k, x]) => [real(k), real(x)]));
    if (o.$s) return new Set((o.$s as unknown[]).map(real));
    return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, real(x)]));
  };
  for (const s of shared as { attributes: Record<string, [array: number, size: number]>; index: number | null; groups: [number, number, number][]; user: unknown }[]) {
    const g = new THREE.BufferGeometry();
    for (const [name, [array, size]] of Object.entries(s.attributes)) g.setAttribute(name, new THREE.BufferAttribute(arrays[array], size));
    if (s.index !== null) g.setIndex(new THREE.BufferAttribute(arrays[s.index], 1));
    for (const [start, count, material] of s.groups) g.addGroup(start, count, material);
    g.userData = real(s.user) as Record<string, unknown>;
    geometries.push(g);
  }
  return real(tree);
}
